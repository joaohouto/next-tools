import type { OfficeMeta } from "./forensic-types";

// DOCX/XLSX/PPTX are ZIP files containing docProps/core.xml & docProps/app.xml.
// ODT/ODS/ODP (OpenDocument) are ZIP files containing meta.xml.

function readUint16LE(buf: Uint8Array, off: number): number {
  return buf[off] | (buf[off + 1] << 8);
}
function readUint32LE(buf: Uint8Array, off: number): number {
  return (buf[off] | (buf[off + 1] << 8) | (buf[off + 2] << 16) | (buf[off + 3] << 24)) >>> 0;
}

function findEOCD(buf: Uint8Array): number {
  const searchStart = Math.max(0, buf.length - 65558);
  for (let i = buf.length - 22; i >= searchStart; i--) {
    if (buf[i] === 0x50 && buf[i + 1] === 0x4b && buf[i + 2] === 0x05 && buf[i + 3] === 0x06) {
      return i;
    }
  }
  return -1;
}

function findInCentralDir(buf: Uint8Array, targetName: string): { localOff: number; compSize: number; method: number } | null {
  const eocdOff = findEOCD(buf);
  if (eocdOff < 0) return null;
  const cdOffset = readUint32LE(buf, eocdOff + 16);
  const cdSize = readUint32LE(buf, eocdOff + 12);
  let pos = cdOffset;
  while (pos < cdOffset + cdSize && pos + 46 <= buf.length) {
    if (buf[pos] !== 0x50 || buf[pos + 1] !== 0x4b || buf[pos + 2] !== 0x01 || buf[pos + 3] !== 0x02) break;
    const method = readUint16LE(buf, pos + 10);
    const compSize = readUint32LE(buf, pos + 20);
    const fnLen = readUint16LE(buf, pos + 28);
    const extraLen = readUint16LE(buf, pos + 30);
    const commentLen = readUint16LE(buf, pos + 32);
    const localOff = readUint32LE(buf, pos + 42);
    const name = new TextDecoder().decode(buf.slice(pos + 46, pos + 46 + fnLen));
    if (name === targetName) return { localOff, compSize, method };
    pos += 46 + fnLen + extraLen + commentLen;
  }
  return null;
}

async function readZipEntryText(buf: Uint8Array, targetName: string): Promise<string | null> {
  const entry = findInCentralDir(buf, targetName);
  if (!entry) return null;

  const { localOff, compSize, method } = entry;
  if (
    localOff + 30 > buf.length ||
    buf[localOff] !== 0x50 ||
    buf[localOff + 1] !== 0x4b ||
    buf[localOff + 2] !== 0x03 ||
    buf[localOff + 3] !== 0x04
  ) {
    return null;
  }

  const fnLen = readUint16LE(buf, localOff + 26);
  const extraLen = readUint16LE(buf, localOff + 28);
  const localCompSize = readUint32LE(buf, localOff + 18) || compSize;
  const dataStart = localOff + 30 + fnLen + extraLen;
  const rawData = buf.slice(dataStart, dataStart + localCompSize);

  let xmlBytes: Uint8Array;
  if (method === 0) {
    xmlBytes = rawData;
  } else if (method === 8) {
    try {
      const ds = new DecompressionStream("deflate-raw");
      const writer = ds.writable.getWriter();
      const reader = ds.readable.getReader();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      writer.write(rawData as any);
      writer.close();
      const chunks: Uint8Array[] = [];
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
      }
      const total = chunks.reduce((s, c) => s + c.length, 0);
      xmlBytes = new Uint8Array(total);
      let off = 0;
      for (const c of chunks) {
        xmlBytes.set(c, off);
        off += c.length;
      }
    } catch {
      return null;
    }
  } else {
    return null;
  }

  return new TextDecoder().decode(xmlBytes);
}

function getXmlText(xml: string, tag: string): string | undefined {
  const patterns = [
    new RegExp(`<[a-z0-9_-]+:${tag}[^>]*>([^<]*)<`, "i"),
    new RegExp(`<${tag}[^>]*>([^<]*)<`, "i"),
  ];
  for (const re of patterns) {
    const m = xml.match(re);
    if (m?.[1]?.trim()) return m[1].trim();
  }
  return undefined;
}

function getXmlInt(xml: string, tag: string): number | undefined {
  const raw = getXmlText(xml, tag);
  if (!raw) return undefined;
  const n = parseInt(raw, 10);
  return isNaN(n) ? undefined : n;
}

export async function extractOfficeMeta(file: File): Promise<OfficeMeta> {
  const buf = new Uint8Array(await file.arrayBuffer());
  if (buf[0] !== 0x50 || buf[1] !== 0x4b) return {};

  const [coreXml, appXml] = await Promise.all([
    readZipEntryText(buf, "docProps/core.xml"),
    readZipEntryText(buf, "docProps/app.xml"),
  ]);

  if (coreXml || appXml) {
    return {
      title: coreXml ? getXmlText(coreXml, "title") : undefined,
      creator: coreXml ? getXmlText(coreXml, "creator") : undefined,
      lastModifiedBy: coreXml ? getXmlText(coreXml, "lastModifiedBy") : undefined,
      revision: coreXml ? getXmlText(coreXml, "revision") : undefined,
      created: coreXml ? getXmlText(coreXml, "created") : undefined,
      modified: coreXml ? getXmlText(coreXml, "modified") : undefined,
      description: coreXml ? getXmlText(coreXml, "description") : undefined,
      keywords: coreXml ? getXmlText(coreXml, "keywords") : undefined,
      application: appXml ? getXmlText(appXml, "Application") : undefined,
      appVersion: appXml ? getXmlText(appXml, "AppVersion") : undefined,
      company: appXml ? getXmlText(appXml, "Company") : undefined,
      totalTimeMinutes: appXml ? getXmlInt(appXml, "TotalTime") : undefined,
      pages: appXml ? (getXmlInt(appXml, "Pages") ?? getXmlInt(appXml, "Slides")) : undefined,
      words: appXml ? getXmlInt(appXml, "Words") : undefined,
      template: appXml ? getXmlText(appXml, "Template") : undefined,
    };
  }

  // Fallback for OpenDocument formats (.odt / .ods / .odp)
  const odfXml = await readZipEntryText(buf, "meta.xml");
  if (odfXml) {
    const statPages = odfXml.match(/meta:page-count="(\d+)"/i);
    const statWords = odfXml.match(/meta:word-count="(\d+)"/i);
    return {
      title: getXmlText(odfXml, "title"),
      creator: getXmlText(odfXml, "initial-creator") ?? getXmlText(odfXml, "creator"),
      lastModifiedBy: getXmlText(odfXml, "creator"),
      revision: getXmlText(odfXml, "editing-cycles"),
      created: getXmlText(odfXml, "creation-date"),
      modified: getXmlText(odfXml, "date"),
      description: getXmlText(odfXml, "description") ?? getXmlText(odfXml, "subject"),
      keywords: getXmlText(odfXml, "keyword"),
      application: getXmlText(odfXml, "generator"),
      pages: statPages ? parseInt(statPages[1], 10) : undefined,
      words: statWords ? parseInt(statWords[1], 10) : undefined,
    };
  }

  return {};
}
