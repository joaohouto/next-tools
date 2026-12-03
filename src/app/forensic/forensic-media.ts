import type { MediaMeta, Id3Tags, GpsData } from "./forensic-types";

// ─── HTMLMediaElement duration ─────────────────────────────────────────────────

function getMediaDuration(file: File): Promise<{ duration: number; width?: number; height?: number }> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const isVideo = file.type.startsWith("video/") || /\.(mp4|mov|avi|mkv|webm)$/i.test(file.name);
    const el = document.createElement(isVideo ? "video" : "audio") as HTMLVideoElement;
    el.preload = "metadata";
    const cleanup = () => {
      URL.revokeObjectURL(url);
      el.remove();
    };
    el.onloadedmetadata = () => {
      const result = {
        duration: el.duration,
        width: isVideo ? el.videoWidth || undefined : undefined,
        height: isVideo ? el.videoHeight || undefined : undefined,
      };
      cleanup();
      resolve(result);
    };
    el.onerror = () => {
      cleanup();
      resolve({ duration: 0 });
    };
    el.src = url;
    document.body.appendChild(el);
  });
}

// ─── ID3v2 parser ─────────────────────────────────────────────────────────────

function synchsafeToInt(bytes: Uint8Array, off: number): number {
  return (
    ((bytes[off] & 0x7f) << 21) |
    ((bytes[off + 1] & 0x7f) << 14) |
    ((bytes[off + 2] & 0x7f) << 7) |
    (bytes[off + 3] & 0x7f)
  );
}

function readFrameSize(bytes: Uint8Array, off: number, version: number): number {
  if (version >= 4) return synchsafeToInt(bytes, off);
  return (bytes[off] << 24) | (bytes[off + 1] << 16) | (bytes[off + 2] << 8) | bytes[off + 3];
}

function parseTextFrame(data: Uint8Array): string {
  if (data.length === 0) return "";
  const enc = data[0];
  const content = data.slice(1);
  if (enc === 0) return new TextDecoder("latin1").decode(content).replace(/\0/g, "");
  if (enc === 1 || enc === 2) return new TextDecoder("utf-16").decode(content).replace(/\0/g, "");
  return new TextDecoder("utf-8").decode(content).replace(/\0/g, "");
}

function parseId3(buf: Uint8Array): Id3Tags {
  if (buf[0] !== 0x49 || buf[1] !== 0x44 || buf[2] !== 0x33) return {};
  const version = buf[3];
  const size = synchsafeToInt(buf, 6);
  const tags: Id3Tags = {};
  let pos = 10;
  let coverUrl: string | undefined;

  while (pos < 10 + size && pos + 10 <= buf.length) {
    const frameId = new TextDecoder().decode(buf.slice(pos, pos + 4));
    if (frameId === "\0\0\0\0") break;
    const frameSize = readFrameSize(buf, pos + 4, version);
    if (frameSize <= 0 || pos + 10 + frameSize > buf.length) break;
    const frameData = buf.slice(pos + 10, pos + 10 + frameSize);

    if (frameId === "TIT2") tags.title = parseTextFrame(frameData);
    else if (frameId === "TPE1") tags.artist = parseTextFrame(frameData);
    else if (frameId === "TALB") tags.album = parseTextFrame(frameData);
    else if (frameId === "TYER" || frameId === "TDRC") tags.year = parseTextFrame(frameData);
    else if (frameId === "APIC" && !coverUrl) {
      let i = 1;
      while (i < frameData.length && frameData[i] !== 0) i++;
      i++; // skip null
      i++; // skip picture type
      while (i < frameData.length && frameData[i] !== 0) i++;
      i++; // skip null after desc
      const imgData = frameData.slice(i);
      const blob = new Blob([imgData], { type: "image/jpeg" });
      coverUrl = URL.createObjectURL(blob);
    }

    pos += 10 + frameSize;
  }

  if (coverUrl) tags.coverUrl = coverUrl;
  return tags;
}

// ─── Vorbis Comment (FLAC) ────────────────────────────────────────────────────

function parseVorbisComment(buf: Uint8Array): Record<string, string> {
  const result: Record<string, string> = {};
  if (buf.length < 4) return result;
  const view = new DataView(buf.buffer, buf.byteOffset);
  let off = 0;
  const vendorLen = view.getUint32(off, true); off += 4;
  off += vendorLen;
  if (off + 4 > buf.length) return result;
  const count = view.getUint32(off, true); off += 4;
  for (let i = 0; i < count && off + 4 <= buf.length; i++) {
    const len = view.getUint32(off, true); off += 4;
    if (off + len > buf.length) break;
    const comment = new TextDecoder().decode(buf.slice(off, off + len));
    const eqIdx = comment.indexOf("=");
    if (eqIdx > 0) result[comment.slice(0, eqIdx).toLowerCase()] = comment.slice(eqIdx + 1);
    off += len;
  }
  return result;
}

function parseFLACVorbisBlock(buf: Uint8Array): Record<string, string> {
  if (buf[0] !== 0x66 || buf[1] !== 0x4c || buf[2] !== 0x61 || buf[3] !== 0x43) return {};
  let pos = 4;
  while (pos + 4 <= buf.length) {
    const header = buf[pos];
    const last = (header & 0x80) !== 0;
    const type = header & 0x7f;
    const size = (buf[pos + 1] << 16) | (buf[pos + 2] << 8) | buf[pos + 3];
    pos += 4;
    if (type === 4) {
      return parseVorbisComment(buf.slice(pos, pos + size));
    }
    pos += size;
    if (last) break;
  }
  return {};
}

// ─── MP4 / MOV / M4A Atom Parser ──────────────────────────────────────────────
// Extracts mvhd creation date, udta/meta/ilst tags (encoder, title, artist)
// and ISO 6709 GPS coordinates from ©xyz (common on iPhone/Android videos).

const MP4_EPOCH_OFFSET_MS = Date.UTC(1904, 0, 1);

function readU32BE(buf: Uint8Array, off: number): number {
  return ((buf[off] << 24) | (buf[off + 1] << 16) | (buf[off + 2] << 8) | buf[off + 3]) >>> 0;
}

function ascii4(buf: Uint8Array, off: number): string {
  return String.fromCharCode(buf[off], buf[off + 1], buf[off + 2], buf[off + 3]);
}

function parseIso6709(str: string): GpsData | undefined {
  // Format: +37.3318-122.0312+035.0/ or -23.5505-046.6333/
  const m = str.match(/([+-]\d+(?:\.\d+)?)([+-]\d+(?:\.\d+)?)([+-]\d+(?:\.\d+)?)?/);
  if (!m) return undefined;
  const latitude = parseFloat(m[1]);
  const longitude = parseFloat(m[2]);
  if (isNaN(latitude) || isNaN(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return undefined;
  const altitude = m[3] ? parseFloat(m[3]) : undefined;
  return { latitude, longitude, altitude: altitude !== undefined && !isNaN(altitude) ? altitude : undefined };
}

function parseMp4Atoms(buf: Uint8Array): Partial<MediaMeta> {
  const out: Partial<MediaMeta> = { container: "MP4/MOV" };
  const tags: Record<string, string> = {};

  function walk(start: number, end: number, depth: number) {
    if (depth > 8) return;
    let pos = start;
    while (pos + 8 <= end) {
      let size = readU32BE(buf, pos);
      const type = ascii4(buf, pos + 4);
      let headerSize = 8;
      if (size === 1 && pos + 16 <= end) {
        // 64-bit extended size (use lower 32 bits if within JS buffer)
        const hi = readU32BE(buf, pos + 8);
        const lo = readU32BE(buf, pos + 12);
        size = hi * 2 ** 32 + lo;
        headerSize = 16;
      } else if (size === 0) {
        size = end - pos;
      }
      if (size < headerSize || pos + size > end) break;

      const bodyStart = pos + headerSize;
      const bodyEnd = pos + size;

      if (type === "mvhd" && bodyStart + 16 <= bodyEnd) {
        const version = buf[bodyStart];
        let creationSecs = 0;
        if (version === 0 && bodyStart + 8 <= bodyEnd) {
          creationSecs = readU32BE(buf, bodyStart + 4);
        } else if (version === 1 && bodyStart + 12 <= bodyEnd) {
          creationSecs = readU32BE(buf, bodyStart + 4) * 2 ** 32 + readU32BE(buf, bodyStart + 8);
        }
        // Ignore 0 (unset) or absurd values
        if (creationSecs > 1_000_000_000 && creationSecs < 4_500_000_000) {
          const d = new Date(MP4_EPOCH_OFFSET_MS + creationSecs * 1000);
          if (!isNaN(d.getTime())) out.creationDate = d.toISOString();
        }
      } else if (type === "moov" || type === "udta" || type === "ilst" || type === "trak") {
        walk(bodyStart, bodyEnd, depth + 1);
      } else if (type === "meta") {
        // QuickTime meta can have 4-byte version/flags or directly child atoms
        const nextType = bodyStart + 8 <= bodyEnd ? ascii4(buf, bodyStart + 4) : "";
        const skip = nextType === "hdlr" || nextType === "keys" || nextType === "ilst" ? 0 : 4;
        walk(bodyStart + skip, bodyEnd, depth + 1);
      } else if (type === "\xa9xyz") {
        // QuickTime GPS atom: 2-byte length + 2-byte lang + ISO6709 string
        if (bodyStart + 4 < bodyEnd) {
          const text = new TextDecoder("utf-8").decode(buf.subarray(bodyStart + 4, bodyEnd)).replace(/\0/g, "").trim();
          const gps = parseIso6709(text);
          if (gps) out.gps = gps;
        }
      } else if (type === "\xa9too" || type === "\xa9nam" || type === "\xa9ART" || type === "\xa9day" || type === "\xa9alb" || type === "\xa9swr") {
        // Inside ilst, payload is usually wrapped in a "data" child atom (16-byte header)
        let text = "";
        if (bodyStart + 16 < bodyEnd && ascii4(buf, bodyStart + 4) === "data") {
          text = new TextDecoder("utf-8").decode(buf.subarray(bodyStart + 16, bodyEnd)).replace(/\0/g, "").trim();
        } else if (bodyStart + 4 < bodyEnd) {
          text = new TextDecoder("utf-8").decode(buf.subarray(bodyStart + 4, bodyEnd)).replace(/\0/g, "").trim();
        }
        if (text) {
          if (type === "\xa9too" || type === "\xa9swr") out.encoder = text;
          const labelMap: Record<string, string> = {
            "\xa9too": "Encoder",
            "\xa9swr": "Software",
            "\xa9nam": "Título",
            "\xa9ART": "Artista",
            "\xa9alb": "Álbum",
            "\xa9day": "Data",
          };
          tags[labelMap[type] ?? type] = text;
        }
      }

      pos += size;
    }
  }

  walk(0, buf.length, 0);
  if (Object.keys(tags).length > 0) out.tags = tags;
  return out;
}

// ─── WAV RIFF INFO Parser ─────────────────────────────────────────────────────

function parseWavInfo(buf: Uint8Array): Record<string, string> {
  const tags: Record<string, string> = {};
  if (buf.length < 12 || ascii4(buf, 0) !== "RIFF" || ascii4(buf, 8) !== "WAVE") return tags;

  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let pos = 12;
  const INFO_LABELS: Record<string, string> = {
    INAM: "Título",
    IART: "Artista",
    IPRD: "Álbum",
    ISFT: "Software",
    ICRD: "Data de criação",
    ICMT: "Comentário",
    IGNR: "Gênero",
    ICOP: "Copyright",
  };

  while (pos + 8 <= buf.length) {
    const id = ascii4(buf, pos);
    const size = dv.getUint32(pos + 4, true);
    const bodyStart = pos + 8;
    const bodyEnd = Math.min(buf.length, bodyStart + size);

    if (id === "LIST" && bodyStart + 4 <= bodyEnd && ascii4(buf, bodyStart) === "INFO") {
      let sub = bodyStart + 4;
      while (sub + 8 <= bodyEnd) {
        const subId = ascii4(buf, sub);
        const subSize = dv.getUint32(sub + 4, true);
        const val = new TextDecoder("latin1")
          .decode(buf.subarray(sub + 8, Math.min(bodyEnd, sub + 8 + subSize)))
          .replace(/\0+$/, "")
          .trim();
        if (val) tags[INFO_LABELS[subId] ?? subId] = val;
        sub += 8 + subSize + (subSize % 2);
      }
    }

    pos += 8 + size + (size % 2);
  }
  return tags;
}

// ─── Main ─────────────────────────────────────────────────────────────────────

export async function extractMediaMeta(file: File, buffer: ArrayBuffer): Promise<MediaMeta> {
  const buf = new Uint8Array(buffer);
  const result: MediaMeta = {};

  const media = await getMediaDuration(file).catch(() => ({
    duration: 0 as number,
    width: undefined as number | undefined,
    height: undefined as number | undefined,
  }));
  if (media.duration && isFinite(media.duration)) result.duration = Math.round(media.duration * 10) / 10;
  if ("width" in media && media.width) result.width = media.width;
  if ("height" in media && media.height) result.height = media.height;

  // ID3 (MP3)
  if (buf.length >= 10 && buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33) {
    result.container = "MP3";
    result.id3 = parseId3(buf);
  }

  // FLAC Vorbis
  if (buf.length >= 4 && buf[0] === 0x66 && buf[1] === 0x4c && buf[2] === 0x61 && buf[3] === 0x43) {
    result.container = "FLAC";
    const vorbis = parseFLACVorbisBlock(buf);
    if (Object.keys(vorbis).length > 0) result.vorbis = vorbis;
  }

  // MP4 / MOV / M4A (ftyp at offset 4)
  if (buf.length >= 12 && ascii4(buf, 4) === "ftyp") {
    const mp4 = parseMp4Atoms(buf);
    Object.assign(result, mp4);
  }

  // WAV RIFF INFO
  if (buf.length >= 12 && ascii4(buf, 0) === "RIFF" && ascii4(buf, 8) === "WAVE") {
    result.container = "WAV";
    const wavTags = parseWavInfo(buf);
    if (Object.keys(wavTags).length > 0) result.tags = wavTags;
  }

  return result;
}
