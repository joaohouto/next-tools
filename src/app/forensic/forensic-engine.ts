import type {
  BasicInfo,
  SignatureResult,
  EntropyRegionResult,
  EntropyProfilePoint,
  StringsData,
  IocResult,
} from "./forensic-types";

// ─── MD5 (pure JS) ────────────────────────────────────────────────────────────

const MD5_S = [
  7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
  5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
  4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
  6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
];

const MD5_K = (() => {
  const k = new Uint32Array(64);
  for (let i = 0; i < 64; i++) k[i] = (Math.abs(Math.sin(i + 1)) * 2 ** 32) >>> 0;
  return k;
})();

export function md5(input: Uint8Array): string {
  const msgLen = input.length;
  const bitLen = msgLen * 8;
  const padLen = msgLen % 64 < 56 ? 56 - (msgLen % 64) : 120 - (msgLen % 64);
  const padded = new Uint8Array(msgLen + padLen + 8);
  padded.set(input);
  padded[msgLen] = 0x80;
  const dv = new DataView(padded.buffer);
  dv.setUint32(msgLen + padLen, bitLen >>> 0, true);
  dv.setUint32(msgLen + padLen + 4, Math.floor(bitLen / 2 ** 32), true);

  let a = 0x67452301, b = 0xefcdab89, c = 0x98badcfe, d = 0x10325476;

  for (let i = 0; i < padded.length; i += 64) {
    const M = new Uint32Array(16);
    for (let j = 0; j < 16; j++) M[j] = dv.getUint32(i + j * 4, true);
    let A = a, B = b, C = c, D = d;
    for (let j = 0; j < 64; j++) {
      let F: number, g: number;
      if (j < 16) { F = (B & C) | (~B & D); g = j; }
      else if (j < 32) { F = (D & B) | (~D & C); g = (5 * j + 1) % 16; }
      else if (j < 48) { F = B ^ C ^ D; g = (3 * j + 5) % 16; }
      else { F = C ^ (B | ~D); g = (7 * j) % 16; }
      const tmp = D; D = C; C = B;
      const sum = (A + F + MD5_K[j] + M[g]) >>> 0;
      B = (B + ((sum << MD5_S[j]) | (sum >>> (32 - MD5_S[j])))) >>> 0;
      A = tmp;
    }
    a = (a + A) >>> 0; b = (b + B) >>> 0;
    c = (c + C) >>> 0; d = (d + D) >>> 0;
  }

  const out = new DataView(new ArrayBuffer(16));
  out.setUint32(0, a, true); out.setUint32(4, b, true);
  out.setUint32(8, c, true); out.setUint32(12, d, true);
  return Array.from(new Uint8Array(out.buffer)).map(x => x.toString(16).padStart(2, "0")).join("");
}

// ─── SHA-1 / SHA-256 ──────────────────────────────────────────────────────────

async function shaHex(buf: ArrayBuffer, algo: "SHA-1" | "SHA-256"): Promise<string> {
  const digest = await crypto.subtle.digest(algo, buf);
  return Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, "0")).join("");
}

// ─── Shannon Entropy ──────────────────────────────────────────────────────────

export function computeEntropy(data: Uint8Array): number {
  if (data.length === 0) return 0;
  const freq = new Float64Array(256);
  for (let i = 0; i < data.length; i++) freq[data[i]]++;
  let entropy = 0;
  for (let i = 0; i < 256; i++) {
    const f = freq[i];
    if (f === 0) continue;
    const p = f / data.length;
    entropy -= p * Math.log2(p);
  }
  return Math.round(entropy * 1000) / 1000;
}

// ─── Entropy by region — catches a small encrypted/packed payload hidden ──────
// inside an otherwise normal-entropy file, which the whole-file average misses.

const ENTROPY_MAX_WINDOWS = 4000;
const ENTROPY_PROFILE_BUCKETS = 120;
const ENTROPY_HIGH_THRESHOLD = 7.5;
const ENTROPY_OVERALL_LOW_CUTOFF = 6.5;

export function analyzeEntropyRegions(
  data: Uint8Array,
  overallEntropy: number,
  windowSize = 4096,
): EntropyRegionResult {
  const effectiveWindowSize = data.length / windowSize > ENTROPY_MAX_WINDOWS
    ? Math.ceil(data.length / ENTROPY_MAX_WINDOWS)
    : windowSize;

  const windows: EntropyProfilePoint[] = [];
  for (let off = 0; off < data.length; off += effectiveWindowSize) {
    const chunk = data.subarray(off, Math.min(off + effectiveWindowSize, data.length));
    if (chunk.length === 0) continue;
    windows.push({ offset: off, entropy: computeEntropy(chunk) });
  }

  let maxWindowEntropy = 0;
  const highEntropyRegions: EntropyRegionResult["highEntropyRegions"] = [];
  let current: { offsetStart: number; offsetEnd: number; entropy: number } | null = null;

  for (const w of windows) {
    if (w.entropy > maxWindowEntropy) maxWindowEntropy = w.entropy;
    if (w.entropy > ENTROPY_HIGH_THRESHOLD) {
      const end = Math.min(w.offset + effectiveWindowSize, data.length);
      if (current && w.offset <= current.offsetEnd) {
        current.offsetEnd = end;
        current.entropy = Math.max(current.entropy, w.entropy);
      } else {
        if (current) highEntropyRegions.push(current);
        current = { offsetStart: w.offset, offsetEnd: end, entropy: w.entropy };
      }
    }
  }
  if (current) highEntropyRegions.push(current);

  // Downsample profile to at most ENTROPY_PROFILE_BUCKETS points for charting,
  // preserving peak entropy in each bucket so spikes remain visible.
  let profile: EntropyProfilePoint[];
  if (windows.length <= ENTROPY_PROFILE_BUCKETS) {
    profile = windows;
  } else {
    profile = [];
    const step = windows.length / ENTROPY_PROFILE_BUCKETS;
    for (let i = 0; i < ENTROPY_PROFILE_BUCKETS; i++) {
      const start = Math.floor(i * step);
      const end = Math.min(windows.length, Math.floor((i + 1) * step));
      let peak = windows[start];
      for (let j = start + 1; j < end; j++) {
        if (windows[j].entropy > peak.entropy) peak = windows[j];
      }
      profile.push(peak);
    }
  }

  const highEntropyCoverage =
    highEntropyRegions.reduce((s, r) => s + (r.offsetEnd - r.offsetStart), 0) / Math.max(1, data.length);
  const suspicious =
    maxWindowEntropy > ENTROPY_HIGH_THRESHOLD &&
    (overallEntropy < ENTROPY_OVERALL_LOW_CUTOFF || highEntropyCoverage < 0.3);

  return {
    windowSize: effectiveWindowSize,
    maxWindowEntropy,
    highEntropyRegions: highEntropyRegions.slice(0, 20),
    profile,
    suspicious,
  };
}

// ─── Magic Bytes Table ────────────────────────────────────────────────────────

interface MagicEntry {
  bytes: number[];
  type: string;
}

const MAGIC_TABLE: MagicEntry[] = [
  { bytes: [0xff, 0xd8, 0xff], type: "JPEG" },
  { bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], type: "PNG" },
  { bytes: [0x47, 0x49, 0x46, 0x38], type: "GIF" },
  { bytes: [0x25, 0x50, 0x44, 0x46], type: "PDF" },
  { bytes: [0x50, 0x4b, 0x03, 0x04], type: "ZIP/DOCX/XLSX/PPTX" },
  { bytes: [0x50, 0x4b, 0x05, 0x06], type: "ZIP (empty)" },
  { bytes: [0x49, 0x44, 0x33], type: "MP3 (ID3)" },
  { bytes: [0xff, 0xfb], type: "MP3" },
  { bytes: [0xff, 0xf3], type: "MP3" },
  { bytes: [0xff, 0xf2], type: "MP3" },
  { bytes: [0x66, 0x4c, 0x61, 0x43], type: "FLAC" },
  { bytes: [0x4f, 0x67, 0x67, 0x53], type: "OGG" },
  { bytes: [0x1a, 0x45, 0xdf, 0xa3], type: "WebM/MKV" },
  { bytes: [0x38, 0x42, 0x50, 0x53], type: "PSD" },
  { bytes: [0x49, 0x49, 0x2a, 0x00], type: "TIFF (LE)" },
  { bytes: [0x4d, 0x4d, 0x00, 0x2a], type: "TIFF (BE)" },
  { bytes: [0x42, 0x4d], type: "BMP" },
  { bytes: [0x7b, 0x5c, 0x72, 0x74, 0x66], type: "RTF" },
  { bytes: [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1], type: "DOC/XLS/PPT (OLE)" },
  { bytes: [0x1f, 0x8b], type: "GZIP" },
  { bytes: [0x42, 0x5a, 0x68], type: "BZIP2" },
  { bytes: [0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c], type: "7-ZIP" },
  { bytes: [0xfd, 0x37, 0x7a, 0x58, 0x5a, 0x00], type: "XZ" },
  { bytes: [0x52, 0x61, 0x72, 0x21, 0x1a, 0x07], type: "RAR" },
  { bytes: [0x53, 0x51, 0x4c, 0x69, 0x74, 0x65, 0x20, 0x66, 0x6f, 0x72, 0x6d, 0x61, 0x74, 0x20, 0x33, 0x00], type: "SQLite DB" },
  { bytes: [0x00, 0x61, 0x73, 0x6d], type: "WebAssembly (WASM)" },
  { bytes: [0x77, 0x4f, 0x46, 0x32], type: "WOFF2 Font" },
  { bytes: [0x77, 0x4f, 0x46, 0x46], type: "WOFF Font" },
  { bytes: [0x4f, 0x54, 0x54, 0x4f], type: "OpenType Font (OTF)" },
  { bytes: [0x00, 0x01, 0x00, 0x00, 0x00], type: "TrueType Font (TTF)" },
  { bytes: [0x7f, 0x45, 0x4c, 0x46], type: "ELF (Linux executable)" },
  { bytes: [0x4d, 0x5a], type: "PE (Windows EXE/DLL)" },
  { bytes: [0xca, 0xfe, 0xba, 0xbe], type: "Java Class" },
  { bytes: [0xce, 0xfa, 0xed, 0xfe], type: "Mach-O (32-bit)" },
  { bytes: [0xcf, 0xfa, 0xed, 0xfe], type: "Mach-O (64-bit)" },
];

function asciiSlice(data: Uint8Array, start: number, len: number): string {
  if (data.length < start + len) return "";
  let out = "";
  for (let i = 0; i < len; i++) out += String.fromCharCode(data[start + i]);
  return out;
}

function detectSpecialSignature(data: Uint8Array): string | null {
  // RIFF container differentiation (bytes 0..3 = "RIFF", bytes 8..11 = subtype)
  if (data.length >= 12 && asciiSlice(data, 0, 4) === "RIFF") {
    const sub = asciiSlice(data, 8, 4);
    if (sub === "WEBP") return "WebP";
    if (sub === "WAVE") return "WAV";
    if (sub === "AVI ") return "AVI";
    return `RIFF (${sub.trim() || "generic"})`;
  }

  // ISO Base Media File Format: "ftyp" at offset 4..7, major brand at 8..11
  if (data.length >= 12 && asciiSlice(data, 4, 4) === "ftyp") {
    const brand = asciiSlice(data, 8, 4).toLowerCase();
    if (brand === "avif" || brand === "avis") return "AVIF";
    if (brand === "heic" || brand === "heix" || brand === "hevc" || brand === "mif1" || brand === "msf1") return "HEIC/HEIF";
    if (brand === "qt  ") return "QuickTime (MOV)";
    if (brand === "m4a " || brand === "m4b ") return "M4A Audio";
    if (brand === "3gp4" || brand === "3gp5" || brand === "3g2a") return "3GP Video";
    return "MP4/ISOBMFF";
  }

  // TAR archive ("ustar" at offset 257)
  if (data.length >= 263 && asciiSlice(data, 257, 5) === "ustar") {
    return "TAR Archive";
  }

  // Text-based structured formats (inspect first 256 bytes)
  const headText = new TextDecoder("latin1").decode(data.subarray(0, Math.min(256, data.length))).trimStart();
  if (headText.startsWith("-----BEGIN ")) return "PEM Certificate/Key";
  if (/^(<\?xml[^>]*>\s*)?<svg[\s>]/i.test(headText)) return "SVG";

  return null;
}

export function detectSignature(data: Uint8Array, declaredMime: string, declaredExt?: string): SignatureResult {
  const hex = Array.from(data.slice(0, 16)).map(b => b.toString(16).toUpperCase().padStart(2, "0")).join(" ");

  const special = detectSpecialSignature(data);
  if (special) {
    const match = matchesMime(special, declaredMime);
    const extensionMatch = matchesExtension(special, declaredExt ?? "");
    return { detectedType: special, declaredType: declaredMime || "unknown", match, extensionMatch, magicBytes: hex };
  }

  for (const entry of MAGIC_TABLE) {
    if (data.length >= entry.bytes.length && entry.bytes.every((b, i) => data[i] === b)) {
      const match = matchesMime(entry.type, declaredMime);
      const extensionMatch = matchesExtension(entry.type, declaredExt ?? "");
      return { detectedType: entry.type, declaredType: declaredMime || "unknown", match, extensionMatch, magicBytes: hex };
    }
  }
  return { detectedType: "Unknown", declaredType: declaredMime || "unknown", match: true, extensionMatch: true, magicBytes: hex };
}

const EXECUTABLE_LIKE_TYPES = new Set([
  "PE (Windows EXE/DLL)",
  "ELF (Linux executable)",
  "Mach-O (32-bit)",
  "Mach-O (64-bit)",
  "Java Class",
]);

function matchesMime(detected: string, mime: string): boolean {
  const m = mime.toLowerCase();
  if (!m || m === "application/octet-stream") {
    return !EXECUTABLE_LIKE_TYPES.has(detected) || m === "application/octet-stream";
  }
  if (detected === "JPEG") return m.includes("jpeg") || m.includes("jpg");
  if (detected === "PNG") return m.includes("png");
  if (detected === "GIF") return m.includes("gif");
  if (detected === "WebP") return m.includes("webp");
  if (detected === "WAV") return m.includes("wav") || m.includes("wave");
  if (detected === "AVI") return m.includes("avi") || m.includes("msvideo");
  if (detected === "AVIF") return m.includes("avif");
  if (detected === "HEIC/HEIF") return m.includes("heic") || m.includes("heif");
  if (detected === "SVG") return m.includes("svg") || m.includes("xml") || m.includes("text/plain");
  if (detected === "PDF") return m.includes("pdf");
  if (detected.startsWith("ZIP")) return m.includes("zip") || m.includes("docx") || m.includes("xlsx") || m.includes("pptx") || m.includes("odt") || m.includes("officedocument") || m.includes("opendocument");
  if (detected.startsWith("MP3")) return m.includes("mp3") || m.includes("mpeg");
  if (detected === "FLAC") return m.includes("flac");
  if (detected === "OGG") return m.includes("ogg");
  if (detected === "MP4/ISOBMFF") return m.includes("mp4") || m.includes("m4v") || m.includes("quicktime");
  if (detected === "QuickTime (MOV)") return m.includes("quicktime") || m.includes("mp4");
  if (detected === "M4A Audio") return m.includes("mp4") || m.includes("m4a") || m.includes("aac");
  if (detected.startsWith("TIFF")) return m.includes("tiff") || m.includes("tif");
  if (detected === "BMP") return m.includes("bmp");
  if (detected === "WebM/MKV") return m.includes("webm") || m.includes("matroska");
  if (detected === "WebAssembly (WASM)") return m.includes("wasm");
  if (detected === "SQLite DB") return m.includes("sqlite");
  if (EXECUTABLE_LIKE_TYPES.has(detected)) {
    return m.includes("msdownload") || m.includes("x-executable") || m.includes("x-elf") ||
      m.includes("java-vm") || m.includes("java-archive") || m.includes("octet-stream");
  }
  return true;
}

const EXECUTABLE_EXTENSIONS = new Set(["exe", "dll", "sys", "scr", "com", "msi"]);
const OLE_EXTENSIONS = new Set(["doc", "xls", "ppt", "msi", "msg"]);
const ZIP_LIKE_EXTENSIONS = new Set(["zip", "docx", "xlsx", "pptx", "docm", "xlsm", "pptm", "odt", "ods", "odp", "jar", "apk", "epub", "xpi"]);

function matchesExtension(detected: string, ext: string): boolean {
  const e = ext.toLowerCase();
  if (detected === "PE (Windows EXE/DLL)") return EXECUTABLE_EXTENSIONS.has(e);
  if (detected === "ELF (Linux executable)") return e === "" || e === "elf" || e === "bin" || e === "so";
  if (detected === "Mach-O (32-bit)" || detected === "Mach-O (64-bit)") return e === "" || e === "dylib" || e === "bin";
  if (detected === "Java Class") return e === "class";
  if (detected === "DOC/XLS/PPT (OLE)") return OLE_EXTENSIONS.has(e);
  if (detected.startsWith("ZIP")) return ZIP_LIKE_EXTENSIONS.has(e);
  if (detected === "JPEG") return e === "jpg" || e === "jpeg" || e === "jpe" || e === "jfif";
  if (detected === "PNG") return e === "png";
  if (detected === "GIF") return e === "gif";
  if (detected === "WebP") return e === "webp";
  if (detected === "PDF") return e === "pdf";
  if (detected === "WAV") return e === "wav" || e === "wave";
  if (detected === "AVI") return e === "avi";
  if (detected === "AVIF") return e === "avif";
  if (detected === "HEIC/HEIF") return e === "heic" || e === "heif";
  if (detected === "SQLite DB") return e === "db" || e === "sqlite" || e === "sqlite3" || e === "db3";
  if (detected === "WebAssembly (WASM)") return e === "wasm";
  return true;
}

// ─── String Extraction (ASCII + UTF-16LE) & IOC Extraction ────────────────────

const MAX_STRING_SCAN_BYTES = 20 * 1024 * 1024; // 20 MB cap for responsive client-side scan
const MAX_STORED_STRINGS = 5000;

export function extractStrings(data: Uint8Array, minLen = 4): string[] {
  const limit = Math.min(data.length, MAX_STRING_SCAN_BYTES);
  const results: string[] = [];
  let current = "";
  for (let i = 0; i < limit; i++) {
    const byte = data[i];
    if (byte >= 0x20 && byte <= 0x7e) {
      current += String.fromCharCode(byte);
    } else {
      if (current.length >= minLen) {
        results.push(current);
        if (results.length >= MAX_STORED_STRINGS) return results;
      }
      current = "";
    }
  }
  if (current.length >= minLen && results.length < MAX_STORED_STRINGS) results.push(current);
  return results;
}

export function extractUtf16Strings(data: Uint8Array, minLen = 4): string[] {
  const limit = Math.min(data.length, MAX_STRING_SCAN_BYTES);
  const results: string[] = [];
  let current = "";
  let i = 0;
  while (i + 1 < limit) {
    const lo = data[i];
    const hi = data[i + 1];
    const isAsciiTail = current.length === 0 && i > 0 && data[i - 1] >= 0x20 && data[i - 1] <= 0x7e;
    if (!isAsciiTail && hi === 0x00 && lo >= 0x20 && lo <= 0x7e) {
      current += String.fromCharCode(lo);
      i += 2;
    } else {
      if (current.length >= minLen) {
        results.push(current);
        if (results.length >= MAX_STORED_STRINGS) return results;
      }
      current = "";
      i += 1;
    }
  }
  if (current.length >= minLen && results.length < MAX_STORED_STRINGS) results.push(current);
  return results;
}

const URL_RE = /\bhttps?:\/\/[a-z0-9.-]+(?::\d+)?(?:\/[^\s"'<>()[\]{}\\]*)?/gi;
const EMAIL_RE = /\b[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,12}\b/gi;
const IPV4_RE = /\b(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\b/g;
const WIN_PATH_RE = /\b[A-Za-z]:\\(?:[^\\/:*?"<>|\r\n]+\\)*[^\\/:*?"<>|\r\n]{2,}/g;
const UNIX_PATH_RE = /(?:^|[\s"'(])(\/(?:Users|home|etc|var|tmp|opt|usr|System|Library|Applications|root)\/[^\s"'<>()[\]{}]{2,})/g;
const DOMAIN_RE = /\b(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:com|org|net|edu|gov|io|co|br|uk|de|fr|jp|ru|cn|info|biz|app|dev|xyz|me|tv|ai|cloud|online|site)\b/gi;

function isPlausibleIp(ip: string): boolean {
  // Filter out version-like or all-zero noise (e.g. 0.0.0.0)
  if (ip === "0.0.0.0" || ip.startsWith("0.")) return false;
  return true;
}

export function extractIocs(strings: string[]): IocResult {
  const urls = new Set<string>();
  const emails = new Set<string>();
  const ips = new Set<string>();
  const paths = new Set<string>();
  const domains = new Set<string>();

  for (const s of strings) {
    if (s.length < 5) continue;

    for (const m of s.matchAll(URL_RE)) {
      urls.add(m[0].replace(/[.,;:'")]+$/, ""));
      if (urls.size >= 100) break;
    }
    for (const m of s.matchAll(EMAIL_RE)) {
      emails.add(m[0].toLowerCase());
      if (emails.size >= 100) break;
    }
    for (const m of s.matchAll(IPV4_RE)) {
      if (isPlausibleIp(m[0])) ips.add(m[0]);
      if (ips.size >= 100) break;
    }
    for (const m of s.matchAll(WIN_PATH_RE)) {
      paths.add(m[0]);
      if (paths.size >= 100) break;
    }
    for (const m of s.matchAll(UNIX_PATH_RE)) {
      if (m[1]) paths.add(m[1]);
      if (paths.size >= 100) break;
    }
    for (const m of s.matchAll(DOMAIN_RE)) {
      const d = m[0].toLowerCase();
      if (!emails.has(d)) domains.add(d);
      if (domains.size >= 100) break;
    }
  }

  return {
    urls: [...urls],
    emails: [...emails],
    ips: [...ips],
    paths: [...paths],
    domains: [...domains],
  };
}

export function extractStringsDetailed(data: Uint8Array, minLen = 4): StringsData {
  const ascii = extractStrings(data, minLen);
  const utf16 = extractUtf16Strings(data, minLen);
  const iocs = extractIocs([...ascii, ...utf16]);
  return { ascii, utf16, iocs };
}

// ─── Main Engine ──────────────────────────────────────────────────────────────

export async function computeBasicInfo(file: File, buffer: ArrayBuffer): Promise<BasicInfo> {
  const u8 = new Uint8Array(buffer);
  const [sha1, sha256] = await Promise.all([shaHex(buffer, "SHA-1"), shaHex(buffer, "SHA-256")]);
  const md5hash = md5(u8);
  const entropy = computeEntropy(u8);
  const ext = file.name.includes(".") ? file.name.split(".").pop()!.toLowerCase() : "";
  const signature = detectSignature(u8, file.type, ext);

  return {
    name: file.name,
    size: file.size,
    type: file.type || "application/octet-stream",
    extension: ext,
    lastModified: new Date(file.lastModified),
    sha1,
    sha256,
    md5: md5hash,
    entropy,
    signature,
  };
}
