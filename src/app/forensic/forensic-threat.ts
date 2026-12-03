import type { ZipEntry, PolyglotResult, PolyglotIndicator, OfficeMacroCheck } from "./forensic-types";

const MAX_SCAN_BYTES = 50 * 1024 * 1024; // 50 MB — bound worst-case scan cost on huge files

const EXECUTABLE_PRIMARY_TYPES = new Set([
  "PE (Windows EXE/DLL)",
  "ELF (Linux executable)",
  "Mach-O (32-bit)",
  "Mach-O (64-bit)",
  "Java Class",
]);

function readU32LE(buf: Uint8Array, off: number): number {
  return (buf[off] | (buf[off + 1] << 8) | (buf[off + 2] << 16) | (buf[off + 3] << 24)) >>> 0;
}

function readU32BE(buf: Uint8Array, off: number): number {
  return ((buf[off] << 24) | (buf[off + 1] << 16) | (buf[off + 2] << 8) | buf[off + 3]) >>> 0;
}

// Validate a real PE header: MZ at `off`, plausible e_lfanew at `off + 0x3C`,
// and "PE\0\0" signature at `off + e_lfanew`. This eliminates false positives
// from random 2-byte 0x4D 0x5A occurrences in compressed images/archives.
function isValidPeAt(buf: Uint8Array, off: number): boolean {
  if (off + 0x40 > buf.length) return false;
  const eLfanew = readU32LE(buf, off + 0x3c);
  if (eLfanew < 0x40 || eLfanew > 0x1000) return false;
  const peOff = off + eLfanew;
  if (peOff + 4 > buf.length) return false;
  return (
    buf[peOff] === 0x50 &&
    buf[peOff + 1] === 0x45 &&
    buf[peOff + 2] === 0x00 &&
    buf[peOff + 3] === 0x00
  );
}

// Validate ELF header: \x7FELF + valid EI_CLASS (1=32bit, 2=64bit) + EI_DATA (1=LE, 2=BE) + EI_VERSION (1)
function isValidElfAt(buf: Uint8Array, off: number): boolean {
  if (off + 16 > buf.length) return false;
  const eiClass = buf[off + 4];
  const eiData = buf[off + 5];
  const eiVersion = buf[off + 6];
  return (eiClass === 1 || eiClass === 2) && (eiData === 1 || eiData === 2) && eiVersion === 1;
}

// Validate Mach-O header: magic + plausible cputype (x86/x64/ARM/ARM64/PPC) + filetype (1..12)
const KNOWN_MACHO_CPUTYPES = new Set([
  7,          // CPU_TYPE_X86
  0x01000007, // CPU_TYPE_X86_64
  12,         // CPU_TYPE_ARM
  0x0100000c, // CPU_TYPE_ARM64
  18,         // CPU_TYPE_POWERPC
  0x01000012, // CPU_TYPE_POWERPC64
]);

function isValidMachOAt(buf: Uint8Array, off: number, bigEndian: boolean): boolean {
  if (off + 16 > buf.length) return false;
  const cpuType = bigEndian ? readU32BE(buf, off + 4) : readU32LE(buf, off + 4);
  const fileType = bigEndian ? readU32BE(buf, off + 12) : readU32LE(buf, off + 12);
  return KNOWN_MACHO_CPUTYPES.has(cpuType) && fileType >= 1 && fileType <= 12;
}

export function scanEmbeddedExecutables(buf: Uint8Array, primaryDetectedType: string): PolyglotResult {
  const indicators: PolyglotIndicator[] = [];

  if (!EXECUTABLE_PRIMARY_TYPES.has(primaryDetectedType)) {
    const scanLen = Math.min(buf.length, MAX_SCAN_BYTES);
    // Skip offset 0 — that's already covered by the primary signature detection.
    for (let i = 1; i < scanLen - 4; i++) {
      const b0 = buf[i];
      const b1 = buf[i + 1];

      // PE (MZ + valid PE\0\0 header)
      if (b0 === 0x4d && b1 === 0x5a && isValidPeAt(buf, i)) {
        indicators.push({
          id: `embedded_pe_${i}`,
          label: "Assinatura de executável embutida (PE/MZ)",
          offset: i,
          detail: `Cabeçalho PE válido (MZ + PE\\0\\0) encontrado no offset 0x${i.toString(16).toUpperCase()} (${i}), dentro de um arquivo do tipo "${primaryDetectedType}".`,
          severity: "danger",
        });
        if (indicators.length >= 10) break;
        continue;
      }

      // ELF (\x7FELF + valid header fields)
      if (b0 === 0x7f && b1 === 0x45 && buf[i + 2] === 0x4c && buf[i + 3] === 0x46 && isValidElfAt(buf, i)) {
        indicators.push({
          id: `embedded_elf_${i}`,
          label: "Assinatura de executável embutida (ELF)",
          offset: i,
          detail: `Cabeçalho ELF válido encontrado no offset 0x${i.toString(16).toUpperCase()} (${i}), dentro de um arquivo do tipo "${primaryDetectedType}".`,
          severity: "danger",
        });
        if (indicators.length >= 10) break;
        continue;
      }

      // Mach-O LE (32/64-bit)
      if ((b0 === 0xce || b0 === 0xcf) && b1 === 0xfa && buf[i + 2] === 0xed && buf[i + 3] === 0xfe && isValidMachOAt(buf, i, false)) {
        const label = b0 === 0xce ? "Mach-O (32-bit)" : "Mach-O (64-bit)";
        indicators.push({
          id: `embedded_macho_${i}`,
          label: `Assinatura de executável embutida (${label})`,
          offset: i,
          detail: `Cabeçalho ${label} válido encontrado no offset 0x${i.toString(16).toUpperCase()} (${i}), dentro de um arquivo do tipo "${primaryDetectedType}".`,
          severity: "danger",
        });
        if (indicators.length >= 10) break;
        continue;
      }

      // Mach-O BE (32/64-bit)
      if (b0 === 0xfe && b1 === 0xed && buf[i + 2] === 0xfa && (buf[i + 3] === 0xce || buf[i + 3] === 0xcf) && isValidMachOAt(buf, i, true)) {
        const label = buf[i + 3] === 0xce ? "Mach-O (32-bit, BE)" : "Mach-O (64-bit, BE)";
        indicators.push({
          id: `embedded_macho_be_${i}`,
          label: `Assinatura de executável embutida (${label})`,
          offset: i,
          detail: `Cabeçalho ${label} válido encontrado no offset 0x${i.toString(16).toUpperCase()} (${i}), dentro de um arquivo do tipo "${primaryDetectedType}".`,
          severity: "danger",
        });
        if (indicators.length >= 10) break;
      }
    }

    if (scanLen < buf.length) {
      indicators.push({
        id: "scan_truncated",
        label: "Varredura de executáveis embutidos limitada",
        offset: scanLen,
        detail: `Varredura limitada aos primeiros ${Math.round(MAX_SCAN_BYTES / (1024 * 1024))} MB do arquivo.`,
        severity: "warning",
      });
    }
  }

  // ZIP-specific: data preceding the PK signature suggests an SFX/polyglot layout.
  if (buf.length >= 22) {
    const eocdOff = findEocd(buf);
    if (eocdOff >= 0 && !(buf[0] === 0x50 && buf[1] === 0x4b)) {
      indicators.push({
        id: "zip_prepended_data",
        label: "Dados não-ZIP antes da estrutura ZIP",
        offset: eocdOff,
        detail: `O arquivo contém uma estrutura ZIP válida (EOCD em 0x${eocdOff.toString(16).toUpperCase()}), mas não começa no offset 0 — padrão típico de arquivos autoextraíveis (SFX) ou polyglot.`,
        severity: "warning",
      });
    }
  }

  return { indicators };
}

function findEocd(buf: Uint8Array): number {
  const searchStart = Math.max(0, buf.length - 65558);
  for (let i = buf.length - 22; i >= searchStart; i--) {
    if (buf[i] === 0x50 && buf[i + 1] === 0x4b && buf[i + 2] === 0x05 && buf[i + 3] === 0x06) return i;
  }
  return -1;
}

const MACRO_EXTENSIONS = new Set(["docm", "xlsm", "pptm", "xlsb", "dotm", "xltm", "potm"]);
const VBA_MARKER_TOKENS = ["VBAProject", "ThisDocument", "Attribut", "VBA"];

export function detectOfficeMacros(
  entries: ZipEntry[] | undefined,
  fileName: string,
  strings: string[] | undefined,
): OfficeMacroCheck | undefined {
  const ext = fileName.includes(".") ? fileName.split(".").pop()!.toLowerCase() : "";

  if (MACRO_EXTENSIONS.has(ext)) {
    return { detected: true, confidence: "high", source: `Extensão de arquivo macro-habilitada (.${ext})` };
  }

  if (entries) {
    const vbaEntry = entries.find(e => /vbaproject\.bin$/i.test(e.name));
    if (vbaEntry) {
      return { detected: true, confidence: "high", source: `Entrada "${vbaEntry.name}" encontrada no arquivo` };
    }
  }

  if (strings && (ext === "doc" || ext === "xls" || ext === "ppt")) {
    const found = VBA_MARKER_TOKENS.find(token => strings.some(s => s.includes(token)));
    if (found) {
      return { detected: true, confidence: "low", source: `Token "${found}" encontrado nas strings extraídas` };
    }
  }

  return undefined;
}
