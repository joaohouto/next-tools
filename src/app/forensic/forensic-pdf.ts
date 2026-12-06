import type { PdfMeta, PdfThreatSummary } from "./forensic-types";
import { analyzePdfSignatures } from "./forensic-pdf-sig";

async function getPdfjs() {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  return pdfjs;
}

function toDateStr(val: unknown): string | undefined {
  if (!val) return undefined;
  if (val instanceof Date) return val.toISOString();
  if (typeof val === "string") {
    // PDF date format: D:YYYYMMDDHHmmSSOHH'mm'
    const m = val.match(/^D:(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})/);
    if (m) {
      return `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}`;
    }
    return val;
  }
  return String(val);
}

function scanPdfThreats(text: string): PdfThreatSummary {
  const javascript = /\/JavaScript\b|\/JS\b/.test(text);
  const openAction = /\/OpenAction\b|\/AA\b/.test(text);
  const launch = /\/Launch\b/.test(text);

  const embeddedMatches = text.match(/\/EmbeddedFile\b/g);
  const embeddedFiles = embeddedMatches ? embeddedMatches.length : 0;

  const hasSignature = /\/ByteRange\b/.test(text) && /\/Sig\b/.test(text);

  const eofMatches = text.match(/%%EOF/g);
  const incrementalUpdates = eofMatches ? eofMatches.length : 0;

  const uriSet = new Set<string>();
  const uriRe = /\/URI\s*\(([^)]{4,300})\)/g;
  for (const m of text.matchAll(uriRe)) {
    const cleaned = m[1].replace(/\\([()\\])/g, "$1").trim();
    if (cleaned) uriSet.add(cleaned);
    if (uriSet.size >= 50) break;
  }

  return {
    javascript,
    openAction,
    launch,
    embeddedFiles,
    uris: [...uriSet],
    hasSignature,
    incrementalUpdates,
  };
}

export async function extractPdfMeta(file: File): Promise<PdfMeta> {
  const pdfjs = await getPdfjs();
  const bytes = await file.arrayBuffer();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let doc: any = null;
  let encrypted = false;

  // Detect version from header
  const header = new TextDecoder().decode(new Uint8Array(bytes, 0, Math.min(10, bytes.byteLength)));
  const versionMatch = header.match(/%PDF-(\d+\.\d+)/);
  const version = versionMatch ? versionMatch[1] : undefined;

  // Inspect raw PDF structure for encryption, active content/threats & digital signatures
  const u8 = new Uint8Array(bytes);
  const text = new TextDecoder("latin1").decode(u8);
  encrypted = text.includes("/Encrypt");
  const threats = scanPdfThreats(text);
  const signatures = await analyzePdfSignatures(u8, text).catch(() => undefined);
  if (signatures && signatures.count > 0) {
    threats.hasSignature = true;
  }

  try {
    const docTask = pdfjs.getDocument({ data: u8 });
    doc = await docTask.promise;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.toLowerCase().includes("password")) {
      return { encrypted: true, version, threats, signatures };
    }
    throw err;
  }

  const pageCount = doc.numPages;
  const info = await doc.getMetadata().catch(() => null);
  const meta = (info?.info as Record<string, unknown>) ?? {};

  return {
    title: meta.Title as string | undefined,
    author: meta.Author as string | undefined,
    creator: meta.Creator as string | undefined,
    producer: meta.Producer as string | undefined,
    subject: meta.Subject as string | undefined,
    keywords: meta.Keywords as string | undefined,
    creationDate: toDateStr(meta.CreationDate),
    modDate: toDateStr(meta.ModDate),
    pageCount,
    version,
    encrypted,
    threats,
    signatures,
  };
}
