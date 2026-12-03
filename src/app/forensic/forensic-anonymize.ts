// Client-side metadata stripping:
// - JPEG: lossless binary segment removal (APP1/EXIF/XMP, APP13/IPTC, APP14, COM)
// - PDF: clears Info dict + removes /Metadata XMP stream via pdf-lib
// - Office OOXML (docx/xlsx/pptx): rewrites ZIP with sanitized docProps/core.xml & app.xml
// - Other images (PNG/WebP): canvas re-encode fallback

// ─── JPEG Lossless Strip ──────────────────────────────────────────────────────

const STRIP_JPEG_MARKERS = new Set([
  0xe1, // APP1 (EXIF, XMP)
  0xed, // APP13 (IPTC, Photoshop IRB)
  0xee, // APP14 (Adobe)
  0xfe, // COM (Comment)
]);

const NO_LENGTH_MARKERS = new Set([
  0xd8, 0xd9, 0x01,
  0xd0, 0xd1, 0xd2, 0xd3, 0xd4, 0xd5, 0xd6, 0xd7,
]);

export function stripJpegMetadataLossless(buf: Uint8Array): Uint8Array {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) {
    throw new Error("Arquivo não é um JPEG válido");
  }

  const parts: Uint8Array[] = [buf.subarray(0, 2)]; // Keep SOI
  let pos = 2;

  while (pos < buf.length) {
    if (buf[pos] !== 0xff) {
      // Unexpected non-marker byte; copy remainder as-is
      parts.push(buf.subarray(pos));
      break;
    }

    const markerStart = pos;
    while (pos < buf.length && buf[pos] === 0xff) pos++;
    if (pos >= buf.length) {
      parts.push(buf.subarray(markerStart));
      break;
    }

    const marker = buf[pos++];

    // SOS (0xDA) — entropy-coded scan data follows to the end of the file; keep verbatim
    if (marker === 0xda) {
      parts.push(buf.subarray(markerStart));
      break;
    }

    if (marker === 0xd9) {
      parts.push(buf.subarray(markerStart, pos));
      break;
    }

    if (NO_LENGTH_MARKERS.has(marker)) {
      parts.push(buf.subarray(markerStart, pos));
      continue;
    }

    if (pos + 2 > buf.length) {
      parts.push(buf.subarray(markerStart));
      break;
    }

    const segLen = (buf[pos] << 8) | buf[pos + 1];
    const segEnd = Math.min(buf.length, pos + segLen);

    if (!STRIP_JPEG_MARKERS.has(marker)) {
      parts.push(buf.subarray(markerStart, segEnd));
    }

    pos = segEnd;
  }

  const totalLen = parts.reduce((sum, p) => sum + p.length, 0);
  const out = new Uint8Array(totalLen);
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

// ─── PDF Anonymization (Info dict + XMP stream) ───────────────────────────────

export async function anonymizePdfBytes(buffer: ArrayBuffer): Promise<Uint8Array> {
  const { PDFDocument, PDFName } = await import("pdf-lib");
  const doc = await PDFDocument.load(buffer, { ignoreEncryption: true });
  doc.setTitle("");
  doc.setAuthor("");
  doc.setSubject("");
  doc.setKeywords([]);
  doc.setProducer("");
  doc.setCreator("");
  doc.setCreationDate(new Date(0));
  doc.setModificationDate(new Date(0));
  // Strip XMP metadata stream referenced in the document catalog if present
  try {
    doc.catalog.delete(PDFName.of("Metadata"));
  } catch {
    // optional
  }
  return doc.save({ useObjectStreams: true });
}

// ─── Office OOXML Anonymization (ZIP rewrite) ─────────────────────────────────

const CRC32_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[i] = c;
  }
  return t;
})();

function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) crc = CRC32_TABLE[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function readU16LE(buf: Uint8Array, off: number): number {
  return buf[off] | (buf[off + 1] << 8);
}
function readU32LE(buf: Uint8Array, off: number): number {
  return (buf[off] | (buf[off + 1] << 8) | (buf[off + 2] << 16) | (buf[off + 3] << 24)) >>> 0;
}
function writeU16LE(buf: Uint8Array, off: number, val: number) {
  buf[off] = val & 0xff;
  buf[off + 1] = (val >>> 8) & 0xff;
}
function writeU32LE(buf: Uint8Array, off: number, val: number) {
  buf[off] = val & 0xff;
  buf[off + 1] = (val >>> 8) & 0xff;
  buf[off + 2] = (val >>> 16) & 0xff;
  buf[off + 3] = (val >>> 24) & 0xff;
}

const CLEAN_CORE_XML = new TextEncoder().encode(
  `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
  `<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" ` +
  `xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" ` +
  `xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"></cp:coreProperties>`,
);

const CLEAN_APP_XML = new TextEncoder().encode(
  `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
  `<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"></Properties>`,
);

export function anonymizeOfficeBytes(buf: Uint8Array): Uint8Array {
  // Locate EOCD
  let eocdOff = -1;
  const searchStart = Math.max(0, buf.length - 65558);
  for (let i = buf.length - 22; i >= searchStart; i--) {
    if (buf[i] === 0x50 && buf[i + 1] === 0x4b && buf[i + 2] === 0x05 && buf[i + 3] === 0x06) {
      eocdOff = i;
      break;
    }
  }
  if (eocdOff < 0) throw new Error("Estrutura ZIP inválida");

  const cdOffset = readU32LE(buf, eocdOff + 16);
  const cdSize = readU32LE(buf, eocdOff + 12);
  const totalEntries = readU16LE(buf, eocdOff + 10);

  const localParts: Uint8Array[] = [];
  const cdParts: Uint8Array[] = [];
  let newOffset = 0;

  let pos = cdOffset;
  for (let i = 0; i < totalEntries && pos + 46 <= buf.length && pos < cdOffset + cdSize; i++) {
    if (buf[pos] !== 0x50 || buf[pos + 1] !== 0x4b || buf[pos + 2] !== 0x01 || buf[pos + 3] !== 0x02) break;

    const fnLen = readU16LE(buf, pos + 28);
    const cdExtraLen = readU16LE(buf, pos + 30);
    const cdCommentLen = readU16LE(buf, pos + 32);
    const oldLocalOff = readU32LE(buf, pos + 42);
    const cdCompSize = readU32LE(buf, pos + 20);
    const cdEntryLen = 46 + fnLen + cdExtraLen + cdCommentLen;

    const nameBytes = buf.subarray(pos + 46, pos + 46 + fnLen);
    const name = new TextDecoder().decode(nameBytes);

    const cdCopy = new Uint8Array(buf.subarray(pos, pos + cdEntryLen));
    writeU32LE(cdCopy, 42, newOffset);

    if (name === "docProps/core.xml" || name === "docProps/app.xml") {
      const replacement = name === "docProps/core.xml" ? CLEAN_CORE_XML : CLEAN_APP_XML;
      const crc = crc32(replacement);

      // Build clean Stored (method 0) local file header
      const lh = new Uint8Array(30 + fnLen);
      lh.set([0x50, 0x4b, 0x03, 0x04], 0);
      writeU16LE(lh, 4, 20); // version needed
      writeU16LE(lh, 6, 0);  // flags
      writeU16LE(lh, 8, 0);  // method: Stored
      writeU16LE(lh, 10, 0); // modTime
      writeU16LE(lh, 12, 0); // modDate
      writeU32LE(lh, 14, crc);
      writeU32LE(lh, 18, replacement.length);
      writeU32LE(lh, 22, replacement.length);
      writeU16LE(lh, 26, fnLen);
      writeU16LE(lh, 28, 0);
      lh.set(nameBytes, 30);

      // Update CD header fields to match Stored replacement
      writeU16LE(cdCopy, 8, 0);   // flags
      writeU16LE(cdCopy, 10, 0);  // method: Stored
      writeU16LE(cdCopy, 12, 0);  // modTime
      writeU16LE(cdCopy, 14, 0);  // modDate
      writeU32LE(cdCopy, 16, crc);
      writeU32LE(cdCopy, 20, replacement.length);
      writeU32LE(cdCopy, 24, replacement.length);

      localParts.push(lh, replacement);
      newOffset += lh.length + replacement.length;
    } else {
      // Copy original local header + compressed payload verbatim
      const lhFnLen = readU16LE(buf, oldLocalOff + 26);
      const lhExtraLen = readU16LE(buf, oldLocalOff + 28);
      const lhFlags = readU16LE(buf, oldLocalOff + 6);
      const lhCompSize = readU32LE(buf, oldLocalOff + 18) || cdCompSize;
      const dataEnd = oldLocalOff + 30 + lhFnLen + lhExtraLen + lhCompSize;
      // Preserve optional 16-byte or 12-byte data descriptor if bit 3 is set
      let totalLocalLen = dataEnd - oldLocalOff;
      if ((lhFlags & 0x08) !== 0) {
        if (
          dataEnd + 16 <= buf.length &&
          buf[dataEnd] === 0x50 &&
          buf[dataEnd + 1] === 0x4b &&
          buf[dataEnd + 2] === 0x07 &&
          buf[dataEnd + 3] === 0x08
        ) {
          totalLocalLen += 16;
        } else if (dataEnd + 12 <= buf.length) {
          totalLocalLen += 12;
        }
      }
      const slice = buf.subarray(oldLocalOff, oldLocalOff + totalLocalLen);
      localParts.push(slice);
      newOffset += slice.length;
    }

    cdParts.push(cdCopy);
    pos += cdEntryLen;
  }

  const newCdOffset = newOffset;
  const newCdSize = cdParts.reduce((s, p) => s + p.length, 0);

  const eocd = new Uint8Array(22);
  eocd.set([0x50, 0x4b, 0x05, 0x06], 0);
  writeU16LE(eocd, 8, cdParts.length);
  writeU16LE(eocd, 10, cdParts.length);
  writeU32LE(eocd, 12, newCdSize);
  writeU32LE(eocd, 16, newCdOffset);

  const out = new Uint8Array(newCdOffset + newCdSize + 22);
  let cursor = 0;
  for (const p of localParts) { out.set(p, cursor); cursor += p.length; }
  for (const p of cdParts) { out.set(p, cursor); cursor += p.length; }
  out.set(eocd, cursor);
  return out;
}

// ─── Unified Anonymize Dispatcher ─────────────────────────────────────────────

export async function anonymizeFile(
  file: File,
  rawBytes?: Uint8Array,
): Promise<{ blob: Blob; filename: string; detail: string }> {
  const name = file.name;
  const isJpeg = file.type === "image/jpeg" || /\.jpe?g$/i.test(name);
  const isImage = file.type.startsWith("image/") || /\.(jpe?g|png|webp|bmp|gif)$/i.test(name);
  const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(name);
  const isOoxml = /\.(docx|xlsx|pptx)$/i.test(name);

  if (isJpeg) {
    const u8 = rawBytes ?? new Uint8Array(await file.arrayBuffer());
    const cleaned = stripJpegMetadataLossless(u8);
    const saved = Math.max(0, u8.length - cleaned.length);
    return {
      blob: new Blob([cleaned.buffer as ArrayBuffer], { type: "image/jpeg" }),
      filename: name.replace(/\.[^.]+$/, "") + "-anon.jpg",
      detail: `JPEG anonimizado sem perda de qualidade (${saved.toLocaleString("pt-BR")} bytes de metadados removidos).`,
    };
  }

  if (isImage) {
    const blob = await new Promise<Blob>((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new window.Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext("2d")!;
        ctx.drawImage(img, 0, 0);
        URL.revokeObjectURL(url);
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("blob"))), "image/png");
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("load"));
      };
      img.src = url;
    });
    return {
      blob,
      filename: name.replace(/\.[^.]+$/, "") + "-anon.png",
      detail: "Imagem anonimizada — metadados removidos.",
    };
  }

  if (isPdf) {
    const buffer = rawBytes ? (rawBytes.buffer.slice(rawBytes.byteOffset, rawBytes.byteOffset + rawBytes.byteLength) as ArrayBuffer) : await file.arrayBuffer();
    const cleaned = await anonymizePdfBytes(buffer);
    return {
      blob: new Blob([cleaned.buffer as ArrayBuffer], { type: "application/pdf" }),
      filename: name.replace(/\.pdf$/i, "") + "-anon.pdf",
      detail: "PDF anonimizado — metadados Info e XMP removidos.",
    };
  }

  if (isOoxml) {
    const u8 = rawBytes ?? new Uint8Array(await file.arrayBuffer());
    const cleaned = anonymizeOfficeBytes(u8);
    const ext = name.split(".").pop()!.toLowerCase();
    return {
      blob: new Blob([cleaned.buffer as ArrayBuffer], { type: file.type || "application/octet-stream" }),
      filename: name.replace(/\.[^.]+$/, "") + `-anon.${ext}`,
      detail: "Documento Office anonimizado — core.xml e app.xml limpos.",
    };
  }

  throw new Error("Anonimização não suportada para este tipo de arquivo.");
}
