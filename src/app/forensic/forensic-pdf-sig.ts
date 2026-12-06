import type {
  PdfIcpBrasilInfo,
  PdfSignatureAnalysis,
  PdfSignatureCert,
  PdfSignatureInfo,
  PdfSignatureStatus,
  PdfSignatureTimestamp,
} from "./forensic-types";
import { md5 } from "./forensic-engine";

// ─── ASN.1 DER/BER Parser ─────────────────────────────────────────────────────

interface Asn1Node {
  tag: number;
  tagClass: number; // 0=universal, 1=application, 2=context, 3=private
  constructed: boolean;
  tagNumber: number;
  start: number;
  contentStart: number;
  contentLength: number;
  end: number;
  children: Asn1Node[];
}

function parseAsn1(data: Uint8Array, offset = 0, limit = data.length, depth = 0): Asn1Node | null {
  if (depth > 40 || offset >= limit) return null;
  const start = offset;
  const firstByte = data[offset++];
  const tagClass = (firstByte >> 6) & 0x03;
  const constructed = (firstByte & 0x20) !== 0;
  let tagNumber = firstByte & 0x1f;

  if (tagNumber === 0x1f) {
    tagNumber = 0;
    let guard = 0;
    while (offset < limit && guard++ < 6) {
      const b = data[offset++];
      tagNumber = (tagNumber << 7) | (b & 0x7f);
      if ((b & 0x80) === 0) break;
    }
  }

  if (offset >= limit) return null;
  const lenByte = data[offset++];
  let contentLength = 0;
  let indefinite = false;

  if (lenByte === 0x80) {
    indefinite = true;
  } else if ((lenByte & 0x80) === 0) {
    contentLength = lenByte;
  } else {
    const numOctets = lenByte & 0x7f;
    if (numOctets === 0 || numOctets > 4 || offset + numOctets > limit) return null;
    for (let i = 0; i < numOctets; i++) {
      contentLength = contentLength * 256 + data[offset++];
    }
  }

  const contentStart = offset;
  const children: Asn1Node[] = [];
  let end: number;

  if (indefinite) {
    let pos = contentStart;
    while (pos + 1 < limit) {
      if (data[pos] === 0x00 && data[pos + 1] === 0x00) {
        contentLength = pos - contentStart;
        end = pos + 2;
        return {
          tag: firstByte,
          tagClass,
          constructed,
          tagNumber,
          start,
          contentStart,
          contentLength,
          end,
          children,
        };
      }
      const child = parseAsn1(data, pos, limit, depth + 1);
      if (!child || child.end <= pos) return null;
      children.push(child);
      pos = child.end;
    }
    return null;
  } else {
    end = contentStart + contentLength;
    if (end > limit) return null;
    if (constructed) {
      let pos = contentStart;
      while (pos < end) {
        const child = parseAsn1(data, pos, end, depth + 1);
        if (!child || child.end <= pos) break;
        children.push(child);
        pos = child.end;
      }
    }
    return {
      tag: firstByte,
      tagClass,
      constructed,
      tagNumber,
      start,
      contentStart,
      contentLength,
      end,
      children,
    };
  }
}

function nodeContent(data: Uint8Array, node: Asn1Node): Uint8Array {
  return data.subarray(node.contentStart, node.contentStart + node.contentLength);
}

function nodeRaw(data: Uint8Array, node: Asn1Node): Uint8Array {
  return data.subarray(node.start, node.end);
}

function bytesToHex(bytes: Uint8Array, sep = ""): string {
  const out: string[] = [];
  for (let i = 0; i < bytes.length; i++) {
    out.push(bytes[i].toString(16).padStart(2, "0"));
  }
  return out.join(sep);
}

function decodeOid(data: Uint8Array, node: Asn1Node): string {
  const bytes = nodeContent(data, node);
  if (bytes.length === 0) return "";
  const first = bytes[0];
  const parts: number[] = [Math.floor(first / 40), first % 40];
  let val = 0;
  for (let i = 1; i < bytes.length; i++) {
    val = val * 128 + (bytes[i] & 0x7f);
    if ((bytes[i] & 0x80) === 0) {
      parts.push(val);
      val = 0;
    }
  }
  return parts.join(".");
}

function decodeAsn1String(data: Uint8Array, node: Asn1Node): string {
  const bytes = nodeContent(data, node);
  if (node.tag === 0x1e) {
    // BMPString (UTF-16BE)
    let out = "";
    for (let i = 0; i + 1 < bytes.length; i += 2) {
      out += String.fromCharCode((bytes[i] << 8) | bytes[i + 1]);
    }
    return out;
  }
  if (node.tag === 0x0c) {
    return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
  }
  if (node.tag === 0x14) {
    // TeletexString / T61 — try UTF-8 first, fallback latin1
    try {
      return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
      return new TextDecoder("latin1").decode(bytes);
    }
  }
  return new TextDecoder("latin1").decode(bytes);
}

function decodeAsn1Time(data: Uint8Array, node: Asn1Node): string | undefined {
  const raw = new TextDecoder("ascii").decode(nodeContent(data, node)).trim();
  if (node.tag === 0x17) {
    // UTCTime: YYMMDDHHMMSSZ or YYMMDDHHMMSS±HHMM
    const m = raw.match(/^(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?(Z|[+-]\d{4})?$/);
    if (!m) return raw;
    const yy = parseInt(m[1], 10);
    const year = yy >= 50 ? 1900 + yy : 2000 + yy;
    const sec = m[6] ?? "00";
    const tz = !m[7] || m[7] === "Z" ? "Z" : `${m[7].slice(0, 3)}:${m[7].slice(3)}`;
    return `${year}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${sec}${tz}`;
  }
  if (node.tag === 0x18) {
    // GeneralizedTime: YYYYMMDDHHMMSS(.fff)?Z
    const m = raw.match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?(?:\.\d+)?(Z|[+-]\d{4})?$/);
    if (!m) return raw;
    const sec = m[6] ?? "00";
    const tz = !m[7] || m[7] === "Z" ? "Z" : `${m[7].slice(0, 3)}:${m[7].slice(3)}`;
    return `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${sec}${tz}`;
  }
  return undefined;
}

function decodeIntegerHex(data: Uint8Array, node: Asn1Node): string {
  const bytes = nodeContent(data, node);
  let start = 0;
  while (start < bytes.length - 1 && bytes[start] === 0x00) start++;
  return bytesToHex(bytes.subarray(start)).toUpperCase();
}

function findContextChild(node: Asn1Node, tagNum: number): Asn1Node | undefined {
  return node.children.find((c) => c.tagClass === 2 && c.tagNumber === tagNum);
}

// ─── OID Registries ───────────────────────────────────────────────────────────

const DN_OIDS: Record<string, string> = {
  "2.5.4.3": "CN",
  "2.5.4.4": "SN",
  "2.5.4.5": "serialNumber",
  "2.5.4.6": "C",
  "2.5.4.7": "L",
  "2.5.4.8": "ST",
  "2.5.4.9": "street",
  "2.5.4.10": "O",
  "2.5.4.11": "OU",
  "2.5.4.12": "title",
  "2.5.4.42": "GN",
  "2.5.4.97": "organizationIdentifier",
  "1.2.840.113549.1.9.1": "email",
  "0.9.2342.19200300.100.1.25": "DC",
};

const DIGEST_OIDS: Record<string, { name: string; webCrypto?: "SHA-1" | "SHA-256" | "SHA-384" | "SHA-512"; weak?: boolean }> = {
  "1.2.840.113549.2.5": { name: "MD5", weak: true },
  "1.3.14.3.2.26": { name: "SHA-1", webCrypto: "SHA-1", weak: true },
  "2.16.840.1.101.3.4.2.1": { name: "SHA-256", webCrypto: "SHA-256" },
  "2.16.840.1.101.3.4.2.2": { name: "SHA-384", webCrypto: "SHA-384" },
  "2.16.840.1.101.3.4.2.3": { name: "SHA-512", webCrypto: "SHA-512" },
  "2.16.840.1.101.3.4.2.4": { name: "SHA-224" },
};

const SIG_ALGO_OIDS: Record<string, string> = {
  "1.2.840.113549.1.1.1": "RSA",
  "1.2.840.113549.1.1.4": "MD5 com RSA",
  "1.2.840.113549.1.1.5": "SHA-1 com RSA",
  "1.2.840.113549.1.1.10": "RSA-PSS",
  "1.2.840.113549.1.1.11": "SHA-256 com RSA",
  "1.2.840.113549.1.1.12": "SHA-384 com RSA",
  "1.2.840.113549.1.1.13": "SHA-512 com RSA",
  "1.2.840.10045.2.1": "ECDSA",
  "1.2.840.10045.4.1": "SHA-1 com ECDSA",
  "1.2.840.10045.4.3.2": "SHA-256 com ECDSA",
  "1.2.840.10045.4.3.3": "SHA-384 com ECDSA",
  "1.2.840.10045.4.3.4": "SHA-512 com ECDSA",
  "1.3.101.112": "Ed25519",
  "1.3.101.113": "Ed448",
};

const CURVE_OIDS: Record<string, { name: string; bits: number; coordBytes: number }> = {
  "1.2.840.10045.3.1.7": { name: "P-256", bits: 256, coordBytes: 32 },
  "1.3.132.0.34": { name: "P-384", bits: 384, coordBytes: 48 },
  "1.3.132.0.35": { name: "P-521", bits: 521, coordBytes: 66 },
};

const OID_SIGNED_DATA = "1.2.840.113549.1.7.2";
const OID_TST_INFO = "1.2.840.113549.1.9.16.1.4";
const OID_MESSAGE_DIGEST = "1.2.840.113549.1.9.4";
const OID_SIGNING_TIME = "1.2.840.113549.1.9.5";
const OID_TSA_TOKEN = "1.2.840.113549.1.9.16.2.14";
const OID_EXT_BASIC_CONSTRAINTS = "2.5.29.19";
const OID_EXT_SKI = "2.5.29.14";
const OID_EXT_SAN = "2.5.29.17";

// ICP-Brasil SAN otherName OIDs
const OID_ICP_PF = "2.16.76.1.3.1";
const OID_ICP_PJ_RESP_NAME = "2.16.76.1.3.2";
const OID_ICP_PJ_CNPJ = "2.16.76.1.3.3";
const OID_ICP_PJ_RESP_PF = "2.16.76.1.3.4";

// ─── X.509 Certificate Parsing ────────────────────────────────────────────────

function parseName(data: Uint8Array, nameNode: Asn1Node): Record<string, string> {
  const attrs: Record<string, string> = {};
  for (const rdn of nameNode.children) {
    if (rdn.tag !== 0x31) continue;
    for (const atv of rdn.children) {
      if (atv.tag !== 0x30 || atv.children.length < 2) continue;
      const oid = decodeOid(data, atv.children[0]);
      const val = decodeAsn1String(data, atv.children[1]).trim();
      const key = DN_OIDS[oid] ?? oid;
      if (!val) continue;
      attrs[key] = attrs[key] ? `${attrs[key]}, ${val}` : val;
    }
  }
  return attrs;
}

function summarizeDn(dn: Record<string, string>): string {
  const parts: string[] = [];
  if (dn.CN) parts.push(dn.CN);
  if (dn.O && dn.O !== dn.CN) parts.push(dn.O);
  else if (dn.OU) parts.push(dn.OU);
  if (dn.C) parts.push(dn.C);
  if (parts.length > 0) return parts.join(" · ");
  return Object.entries(dn)
    .slice(0, 3)
    .map(([k, v]) => `${k}=${v}`)
    .join(", ");
}

function formatCpf(digits: string): string | undefined {
  if (!/^\d{11}$/.test(digits) || /^0+$/.test(digits)) return undefined;
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}

function formatCnpj(digits: string): string | undefined {
  if (!/^\d{14}$/.test(digits) || /^0+$/.test(digits)) return undefined;
  return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12)}`;
}

function formatIcpBirthDate(digits: string): string | undefined {
  if (!/^\d{8}$/.test(digits) || /^0+$/.test(digits)) return undefined;
  const dd = digits.slice(0, 2);
  const mm = digits.slice(2, 4);
  const yyyy = digits.slice(4, 8);
  const y = parseInt(yyyy, 10);
  if (y < 1900 || y > 2100) return undefined;
  return `${dd}/${mm}/${yyyy}`;
}

function parseIcpBrasilFromSan(data: Uint8Array, sanSeq: Asn1Node): PdfIcpBrasilInfo | undefined {
  const info: PdfIcpBrasilInfo = {};
  let found = false;

  for (const gn of sanSeq.children) {
    // otherName is [0] CONSTRUCTED: SEQUENCE { type-id OID, value [0] EXPLICIT ANY }
    if (gn.tagClass !== 2 || gn.tagNumber !== 0 || gn.children.length < 2) continue;
    const oidNode = gn.children[0];
    if (oidNode.tag !== 0x06) continue;
    const oid = decodeOid(data, oidNode);
    const valWrapper = gn.children[1];
    const valNode = valWrapper.children[0] ?? valWrapper;
    const str = decodeAsn1String(data, valNode).trim();
    if (!str) continue;

    if (oid === OID_ICP_PF || oid === OID_ICP_PJ_RESP_PF) {
      // Layout: DDMMAAAA (8) + CPF (11) + NIS (11) + RG (15) + ...
      if (oid === OID_ICP_PF && !info.personType) info.personType = "PF";
      const birth = formatIcpBirthDate(str.slice(0, 8));
      const cpf = formatCpf(str.slice(8, 19));
      const nisRaw = str.slice(19, 30);
      const rgRaw = str.slice(30, 45).replace(/^0+/, "");
      if (birth) { info.birthDate = birth; found = true; }
      if (cpf) { info.cpf = cpf; found = true; }
      if (/^\d{11}$/.test(nisRaw) && !/^0+$/.test(nisRaw)) { info.nis = nisRaw; found = true; }
      if (rgRaw.length >= 4 && !/^0+$/.test(rgRaw)) { info.rg = rgRaw; found = true; }
    } else if (oid === OID_ICP_PJ_CNPJ) {
      info.personType = "PJ";
      const cnpj = formatCnpj(str.replace(/\D/g, "").slice(0, 14));
      if (cnpj) { info.cnpj = cnpj; found = true; }
    } else if (oid === OID_ICP_PJ_RESP_NAME) {
      info.responsibleName = str;
      found = true;
    }
  }

  return found ? info : undefined;
}

function detectProviderHint(subject: Record<string, string>, issuer: Record<string, string>): string | undefined {
  const blob = [
    subject.CN, subject.O, subject.OU,
    issuer.CN, issuer.O, issuer.OU,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  if (blob.includes("gov.br") || blob.includes("assinatura avancada gov")) return "Gov.br (Assinatura Eletrônica)";
  if (blob.includes("icp-brasil") || blob.includes("autoridade certificadora raiz brasileira")) return "ICP-Brasil";
  if (blob.includes("serpro")) return "SERPRO / ICP-Brasil";
  if (blob.includes("certisign")) return "Certisign";
  if (blob.includes("soluti")) return "Soluti";
  if (blob.includes("valid certificadora")) return "Valid Certificadora";
  if (blob.includes("safeweb")) return "Safeweb";
  if (blob.includes("docusign")) return "DocuSign";
  if (blob.includes("adobe")) return "Adobe";
  if (blob.includes("clicksign")) return "Clicksign";
  if (blob.includes("autentique")) return "Autentique";
  if (blob.includes("globalsign")) return "GlobalSign";
  if (blob.includes("digicert")) return "DigiCert";
  return undefined;
}

interface ParsedCertInternal {
  cert: PdfSignatureCert;
  issuerRawHex: string;
  serialHex: string;
  skiHex?: string;
  spkiDer: Uint8Array;
  publicKeyOid: string;
  curveOid?: string;
}

async function parseX509Certificate(
  data: Uint8Array,
  certNode: Asn1Node,
  signingDate?: Date,
): Promise<ParsedCertInternal | null> {
  if (certNode.tag !== 0x30 || certNode.children.length < 3) return null;
  const tbs = certNode.children[0];
  if (tbs.tag !== 0x30 || tbs.children.length < 6) return null;

  let idx = 0;
  // Optional version [0]
  if (tbs.children[0].tagClass === 2 && tbs.children[0].tagNumber === 0) {
    idx = 1;
  }

  const serialNode = tbs.children[idx++];
  const sigAlgoNode = tbs.children[idx++];
  const issuerNode = tbs.children[idx++];
  const validityNode = tbs.children[idx++];
  const subjectNode = tbs.children[idx++];
  const spkiNode = tbs.children[idx++];

  if (!serialNode || !sigAlgoNode || !issuerNode || !validityNode || !subjectNode || !spkiNode) {
    return null;
  }

  const serialHex = decodeIntegerHex(data, serialNode);
  const sigOid = sigAlgoNode.children[0] ? decodeOid(data, sigAlgoNode.children[0]) : "";
  const signatureAlgo = SIG_ALGO_OIDS[sigOid] ?? (sigOid || "Desconhecido");

  const issuer = parseName(data, issuerNode);
  const subject = parseName(data, subjectNode);
  const issuerRawHex = bytesToHex(nodeRaw(data, issuerNode));
  const subjectRawHex = bytesToHex(nodeRaw(data, subjectNode));

  const notBefore = validityNode.children[0] ? decodeAsn1Time(data, validityNode.children[0]) : undefined;
  const notAfter = validityNode.children[1] ? decodeAsn1Time(data, validityNode.children[1]) : undefined;

  const now = Date.now();
  const nbMs = notBefore ? Date.parse(notBefore) : NaN;
  const naMs = notAfter ? Date.parse(notAfter) : NaN;
  const expiredNow = !isNaN(naMs) && naMs < now;

  let validAtSigningTime: boolean | undefined;
  if (signingDate && !isNaN(signingDate.getTime()) && !isNaN(nbMs) && !isNaN(naMs)) {
    const t = signingDate.getTime();
    validAtSigningTime = t >= nbMs && t <= naMs;
  }

  // SubjectPublicKeyInfo
  const spkiDer = nodeRaw(data, spkiNode);
  const spkiAlgoSeq = spkiNode.children[0];
  const spkiBitStr = spkiNode.children[1];
  const publicKeyOid = spkiAlgoSeq?.children[0] ? decodeOid(data, spkiAlgoSeq.children[0]) : "";
  let publicKeyAlgo = SIG_ALGO_OIDS[publicKeyOid] ?? (publicKeyOid || "Desconhecido");
  let publicKeyBits: number | undefined;
  let curveOid: string | undefined;

  if (publicKeyOid === "1.2.840.113549.1.1.1" && spkiBitStr) {
    // RSA: BIT STRING contains 1 unused-bits byte + SEQUENCE { modulus INTEGER, exponent INTEGER }
    const bitBytes = nodeContent(data, spkiBitStr);
    if (bitBytes.length > 1) {
      const rsaKey = parseAsn1(bitBytes, 1, bitBytes.length);
      const modulus = rsaKey?.children[0];
      if (modulus && modulus.tag === 0x02) {
        const modBytes = nodeContent(bitBytes, modulus);
        let start = 0;
        while (start < modBytes.length && modBytes[start] === 0x00) start++;
        const significant = modBytes.length - start;
        if (significant > 0) {
          const firstByteBits = Math.floor(Math.log2(modBytes[start])) + 1;
          publicKeyBits = (significant - 1) * 8 + firstByteBits;
          // Round to standard RSA bit sizes when off by 1 bit due to leading 0
          if (publicKeyBits >= 2040 && publicKeyBits <= 2048) publicKeyBits = 2048;
          else if (publicKeyBits >= 4088 && publicKeyBits <= 4096) publicKeyBits = 4096;
          else if (publicKeyBits >= 1016 && publicKeyBits <= 1024) publicKeyBits = 1024;
          else if (publicKeyBits >= 3064 && publicKeyBits <= 3072) publicKeyBits = 3072;
        }
      }
    }
    publicKeyAlgo = publicKeyBits ? `RSA ${publicKeyBits} bits` : "RSA";
  } else if (publicKeyOid === "1.2.840.10045.2.1" && spkiAlgoSeq?.children[1]) {
    curveOid = decodeOid(data, spkiAlgoSeq.children[1]);
    const curve = CURVE_OIDS[curveOid];
    if (curve) {
      publicKeyBits = curve.bits;
      publicKeyAlgo = `ECDSA (${curve.name})`;
    } else {
      publicKeyAlgo = `ECDSA (${curveOid})`;
    }
  }

  // Extensions [3]
  let isCa = false;
  let skiHex: string | undefined;
  let icpBrasil: PdfIcpBrasilInfo | undefined;

  const extWrapper = findContextChild(tbs, 3);
  const extSeq = extWrapper?.children[0];
  if (extSeq && extSeq.tag === 0x30) {
    for (const ext of extSeq.children) {
      if (ext.tag !== 0x30 || ext.children.length < 2) continue;
      const extOid = decodeOid(data, ext.children[0]);
      // extnValue is the last child (OCTET STRING)
      const extValNode = ext.children[ext.children.length - 1];
      if (!extValNode || extValNode.tag !== 0x04) continue;
      const extBytes = nodeContent(data, extValNode);

      if (extOid === OID_EXT_BASIC_CONSTRAINTS) {
        const bc = parseAsn1(extBytes);
        if (bc?.children[0]?.tag === 0x01) {
          isCa = nodeContent(extBytes, bc.children[0])[0] !== 0;
        }
      } else if (extOid === OID_EXT_SKI) {
        const ski = parseAsn1(extBytes);
        if (ski && ski.tag === 0x04) {
          skiHex = bytesToHex(nodeContent(extBytes, ski)).toUpperCase();
        }
      } else if (extOid === OID_EXT_SAN) {
        const san = parseAsn1(extBytes);
        if (san && san.tag === 0x30) {
          icpBrasil = parseIcpBrasilFromSan(extBytes, san);
        }
      }
    }
  }

  // Fingerprints
  const rawCert = nodeRaw(data, certNode);
  const certBuf = rawCert.slice().buffer;
  const [sha256Buf, sha1Buf] = await Promise.all([
    crypto.subtle.digest("SHA-256", certBuf),
    crypto.subtle.digest("SHA-1", certBuf),
  ]);
  const sha256Fingerprint = bytesToHex(new Uint8Array(sha256Buf), ":").toUpperCase();
  const sha1Fingerprint = bytesToHex(new Uint8Array(sha1Buf), ":").toUpperCase();

  return {
    cert: {
      isSigner: false,
      isCa,
      isSelfSigned: issuerRawHex === subjectRawHex,
      subject,
      subjectSummary: summarizeDn(subject),
      issuer,
      issuerSummary: summarizeDn(issuer),
      serialNumber: serialHex,
      notBefore,
      notAfter,
      expiredNow,
      validAtSigningTime,
      publicKeyAlgo,
      publicKeyBits,
      signatureAlgo,
      sha256Fingerprint,
      sha1Fingerprint,
      icpBrasil,
      providerHint: detectProviderHint(subject, issuer),
    },
    issuerRawHex,
    serialHex,
    skiHex,
    spkiDer,
    publicKeyOid,
    curveOid,
  };
}

// ─── RFC 3161 TSTInfo Parsing ─────────────────────────────────────────────────

interface ParsedTstInfo {
  timestamp: PdfSignatureTimestamp;
  hashedMessage?: Uint8Array;
  hashOid?: string;
}

function parseTstInfoBytes(tstBytes: Uint8Array, tsaName?: string): ParsedTstInfo | null {
  const tst = parseAsn1(tstBytes);
  if (!tst || tst.tag !== 0x30 || tst.children.length < 5) return null;
  // TSTInfo ::= SEQUENCE { version, policy OID, messageImprint SEQ, serialNumber INT, genTime GeneralizedTime, ... }
  const policyOid = tst.children[1]?.tag === 0x06 ? decodeOid(tstBytes, tst.children[1]) : undefined;
  const msgImprint = tst.children[2];
  let hashOid: string | undefined;
  let hashAlgo: string | undefined;
  let hashedMessage: Uint8Array | undefined;

  if (msgImprint?.tag === 0x30 && msgImprint.children.length >= 2) {
    const algSeq = msgImprint.children[0];
    if (algSeq?.children[0]?.tag === 0x06) {
      hashOid = decodeOid(tstBytes, algSeq.children[0]);
      hashAlgo = DIGEST_OIDS[hashOid]?.name ?? hashOid;
    }
    if (msgImprint.children[1]?.tag === 0x04) {
      hashedMessage = nodeContent(tstBytes, msgImprint.children[1]);
    }
  }

  const serialNumber = tst.children[3]?.tag === 0x02 ? decodeIntegerHex(tstBytes, tst.children[3]) : undefined;
  const genTime = tst.children[4] ? decodeAsn1Time(tstBytes, tst.children[4]) : undefined;

  return {
    timestamp: {
      genTime,
      tsaName,
      hashAlgo,
      serialNumber,
      policyOid,
    },
    hashedMessage,
    hashOid,
  };
}

function extractOctetStringContent(data: Uint8Array, node: Asn1Node): Uint8Array {
  // Handle constructed OCTET STRING (BER indefinite length chunks)
  if (node.constructed && node.children.length > 0) {
    const parts = node.children.map((c) => extractOctetStringContent(data, c));
    const total = parts.reduce((s, p) => s + p.length, 0);
    const out = new Uint8Array(total);
    let off = 0;
    for (const p of parts) {
      out.set(p, off);
      off += p.length;
    }
    return out;
  }
  return nodeContent(data, node);
}

function parseTimestampToken(data: Uint8Array, tokenNode: Asn1Node): PdfSignatureTimestamp | undefined {
  // tokenNode is a CMS ContentInfo (SignedData) containing encapContentInfo = id-ct-TSTInfo
  if (tokenNode.tag !== 0x30 || tokenNode.children.length < 2) return undefined;
  const contentType = decodeOid(data, tokenNode.children[0]);
  if (contentType !== OID_SIGNED_DATA) return undefined;
  const signedData = tokenNode.children[1].children[0];
  if (!signedData || signedData.tag !== 0x30) return undefined;

  // Try to extract TSA CN from certificates [0]
  let tsaName: string | undefined;
  const certsWrapper = findContextChild(signedData, 0);
  if (certsWrapper) {
    for (const c of certsWrapper.children) {
      if (c.tag !== 0x30 || !c.children[0]) continue;
      const tbs = c.children[0];
      let i = 0;
      if (tbs.children[0]?.tagClass === 2 && tbs.children[0]?.tagNumber === 0) i = 1;
      const subj = tbs.children[i + 4];
      if (subj?.tag === 0x30) {
        const dn = parseName(data, subj);
        if (dn.CN) {
          tsaName = dn.CN;
          break;
        }
      }
    }
  }

  const encap = signedData.children[2];
  if (!encap || encap.tag !== 0x30 || encap.children.length < 2) return undefined;
  const eContentType = decodeOid(data, encap.children[0]);
  if (eContentType !== OID_TST_INFO) return undefined;
  const eContentWrapper = encap.children[1];
  const eContentOctet = eContentWrapper.children[0];
  if (!eContentOctet) return undefined;

  const tstBytes = extractOctetStringContent(data, eContentOctet);
  return parseTstInfoBytes(tstBytes, tsaName)?.timestamp;
}

// ─── PDF Dictionary & String Helpers ──────────────────────────────────────────

function decodePdfString(raw: string): string {
  // Hex string: <...>
  if (raw.startsWith("<") && raw.endsWith(">")) {
    const hex = raw.slice(1, -1).replace(/\s+/g, "");
    const bytes = new Uint8Array(Math.floor(hex.length / 2));
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16) || 0;
    }
    return decodePdfBytes(bytes);
  }
  // Literal string: (...)
  if (raw.startsWith("(") && raw.endsWith(")")) {
    const inner = raw.slice(1, -1);
    const out: number[] = [];
    for (let i = 0; i < inner.length; i++) {
      const ch = inner[i];
      if (ch === "\\" && i + 1 < inner.length) {
        const next = inner[++i];
        if (next === "n") out.push(0x0a);
        else if (next === "r") out.push(0x0d);
        else if (next === "t") out.push(0x09);
        else if (next === "b") out.push(0x08);
        else if (next === "f") out.push(0x0c);
        else if (next === "\r") {
          if (inner[i + 1] === "\n") i++;
        } else if (next === "\n") {
          // line continuation
        } else if (next >= "0" && next <= "7") {
          let oct = next;
          if (i + 1 < inner.length && inner[i + 1] >= "0" && inner[i + 1] <= "7") oct += inner[++i];
          if (i + 1 < inner.length && inner[i + 1] >= "0" && inner[i + 1] <= "7") oct += inner[++i];
          out.push(parseInt(oct, 8) & 0xff);
        } else {
          out.push(next.charCodeAt(0) & 0xff);
        }
      } else {
        out.push(ch.charCodeAt(0) & 0xff);
      }
    }
    return decodePdfBytes(new Uint8Array(out));
  }
  return raw;
}

function decodePdfBytes(bytes: Uint8Array): string {
  // UTF-16BE BOM
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    let out = "";
    for (let i = 2; i + 1 < bytes.length; i += 2) {
      out += String.fromCharCode((bytes[i] << 8) | bytes[i + 1]);
    }
    return out;
  }
  // UTF-8 BOM
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    return new TextDecoder("utf-8", { fatal: false }).decode(bytes.subarray(3));
  }
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("latin1").decode(bytes);
  }
}

function parsePdfDate(raw?: string): string | undefined {
  if (!raw) return undefined;
  const s = raw.trim();
  // D:YYYYMMDDHHmmSSOHH'mm'
  const m = s.match(/^D:(\d{4})(\d{2})?(\d{2})?(\d{2})?(\d{2})?(\d{2})?([Zz]|[+-]\d{2}'?\d{2}'?)?/);
  if (!m) return s;
  const yyyy = m[1];
  const mo = m[2] ?? "01";
  const dd = m[3] ?? "01";
  const hh = m[4] ?? "00";
  const mi = m[5] ?? "00";
  const ss = m[6] ?? "00";
  let tz = "";
  if (m[7]) {
    if (m[7].toUpperCase() === "Z") {
      tz = "Z";
    } else {
      const cleaned = m[7].replace(/'/g, "");
      tz = `${cleaned.slice(0, 3)}:${cleaned.slice(3, 5)}`;
    }
  }
  return `${yyyy}-${mo}-${dd}T${hh}:${mi}:${ss}${tz}`;
}

function extractEnclosingPdfDict(text: string, anchorOffset: number): { dict: string; start: number } | null {
  // Walk backwards from anchorOffset to find the enclosing `<<`
  let depth = 0;
  let start = -1;
  const searchBackLimit = Math.max(0, anchorOffset - 512 * 1024);

  for (let i = anchorOffset; i >= searchBackLimit; i--) {
    if (text[i] === ">" && text[i - 1] === ">") {
      depth++;
      i--;
    } else if (text[i] === "<" && text[i - 1] === "<") {
      if (depth === 0) {
        start = i - 1;
        break;
      }
      depth--;
      i--;
    }
  }
  if (start === -1) return null;

  // Walk forwards from start to find matching `>>`, respecting strings `(...)` and `<...>`
  let d = 0;
  let inParen = 0;
  const searchFwdLimit = Math.min(text.length, start + 1024 * 1024);
  for (let i = start; i < searchFwdLimit; i++) {
    const ch = text[i];
    if (inParen > 0) {
      if (ch === "\\") {
        i++;
      } else if (ch === "(") {
        inParen++;
      } else if (ch === ")") {
        inParen--;
      }
      continue;
    }
    if (ch === "(") {
      inParen = 1;
      continue;
    }
    if (ch === "<" && text[i + 1] === "<") {
      d++;
      i++;
      continue;
    }
    if (ch === ">" && text[i + 1] === ">") {
      d--;
      i++;
      if (d === 0) {
        return { dict: text.slice(start, i + 1), start };
      }
      continue;
    }
  }
  return null;
}

function extractPdfDictName(dict: string, key: string): string | undefined {
  const re = new RegExp(`/${key}\\s*/([A-Za-z0-9._+-]+)`);
  const m = dict.match(re);
  return m ? m[1] : undefined;
}

function extractPdfDictString(dict: string, key: string): string | undefined {
  const re = new RegExp(`/${key}\\s*`);
  const m = re.exec(dict);
  if (!m) return undefined;
  const pos = m.index + m[0].length;
  if (dict[pos] === "(") {
    let depth = 0;
    for (let i = pos; i < dict.length; i++) {
      if (dict[i] === "\\") {
        i++;
        continue;
      }
      if (dict[i] === "(") depth++;
      else if (dict[i] === ")") {
        depth--;
        if (depth === 0) {
          return decodePdfString(dict.slice(pos, i + 1)).trim() || undefined;
        }
      }
    }
  } else if (dict[pos] === "<" && dict[pos + 1] !== "<") {
    const end = dict.indexOf(">", pos + 1);
    if (end !== -1) {
      return decodePdfString(dict.slice(pos, end + 1)).trim() || undefined;
    }
  }
  return undefined;
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.replace(/[^0-9a-fA-F]/g, "");
  const len = Math.floor(clean.length / 2);
  const out = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

// ─── Cryptographic Verification Helpers ───────────────────────────────────────

async function computeDigest(
  data: Uint8Array,
  digestOid: string,
): Promise<Uint8Array | null> {
  if (digestOid === "1.2.840.113549.2.5") {
    return hexToBytes(md5(data));
  }
  const info = DIGEST_OIDS[digestOid];
  if (!info?.webCrypto) return null;
  const buf = await crypto.subtle.digest(info.webCrypto, data.slice().buffer);
  return new Uint8Array(buf);
}

function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function ecdsaDerToP1363(derSig: Uint8Array, coordBytes: number): Uint8Array | null {
  const seq = parseAsn1(derSig);
  if (!seq || seq.tag !== 0x30 || seq.children.length < 2) return null;
  const rNode = seq.children[0];
  const sNode = seq.children[1];
  if (rNode.tag !== 0x02 || sNode.tag !== 0x02) return null;

  const fit = (src: Uint8Array): Uint8Array | null => {
    let start = 0;
    while (start < src.length && src[start] === 0x00) start++;
    const trimmed = src.subarray(start);
    if (trimmed.length > coordBytes) return null;
    const out = new Uint8Array(coordBytes);
    out.set(trimmed, coordBytes - trimmed.length);
    return out;
  };

  const r = fit(nodeContent(derSig, rNode));
  const s = fit(nodeContent(derSig, sNode));
  if (!r || !s) return null;

  const combined = new Uint8Array(coordBytes * 2);
  combined.set(r, 0);
  combined.set(s, coordBytes);
  return combined;
}

async function verifySignatureCrypto(
  signerCert: ParsedCertInternal,
  digestOid: string,
  sigAlgoOid: string,
  signedBytes: Uint8Array,
  signatureBytes: Uint8Array,
): Promise<boolean | null> {
  const digestInfo = DIGEST_OIDS[digestOid];
  const hashName = digestInfo?.webCrypto;
  if (!hashName) return null;

  try {
    const spkiBuf = signerCert.spkiDer.slice().buffer;
    const dataBuf = signedBytes.slice().buffer;

    // RSA-PSS
    if (sigAlgoOid === "1.2.840.113549.1.1.10") {
      const key = await crypto.subtle.importKey(
        "spki",
        spkiBuf,
        { name: "RSA-PSS", hash: hashName },
        false,
        ["verify"],
      );
      const saltLength = hashName === "SHA-1" ? 20 : hashName === "SHA-256" ? 32 : hashName === "SHA-384" ? 48 : 64;
      return await crypto.subtle.verify(
        { name: "RSA-PSS", saltLength },
        key,
        signatureBytes.slice().buffer,
        dataBuf,
      );
    }

    // RSASSA-PKCS1-v1_5
    if (signerCert.publicKeyOid === "1.2.840.113549.1.1.1") {
      const key = await crypto.subtle.importKey(
        "spki",
        spkiBuf,
        { name: "RSASSA-PKCS1-v1_5", hash: hashName },
        false,
        ["verify"],
      );
      return await crypto.subtle.verify(
        "RSASSA-PKCS1-v1_5",
        key,
        signatureBytes.slice().buffer,
        dataBuf,
      );
    }

    // ECDSA
    if (signerCert.publicKeyOid === "1.2.840.10045.2.1" && signerCert.curveOid) {
      const curve = CURVE_OIDS[signerCert.curveOid];
      if (!curve) return null;
      const p1363 = ecdsaDerToP1363(signatureBytes, curve.coordBytes);
      if (!p1363) return null;

      const key = await crypto.subtle.importKey(
        "spki",
        spkiBuf,
        { name: "ECDSA", namedCurve: curve.name },
        false,
        ["verify"],
      );
      return await crypto.subtle.verify(
        { name: "ECDSA", hash: hashName },
        key,
        p1363.slice().buffer,
        dataBuf,
      );
    }
  } catch {
    return null;
  }

  return null;
}

// ─── Main PDF Signature Analyzer ──────────────────────────────────────────────

export async function analyzePdfSignatures(
  bytes: Uint8Array,
  latin1Text?: string,
): Promise<PdfSignatureAnalysis> {
  const text = latin1Text ?? new TextDecoder("latin1").decode(bytes);
  const byteRangeRe = /\/ByteRange\s*\[\s*(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s*\]/g;

  const seenRanges = new Set<string>();
  const signatures: PdfSignatureInfo[] = [];

  for (const m of text.matchAll(byteRangeRe)) {
    const off1 = parseInt(m[1], 10);
    const len1 = parseInt(m[2], 10);
    const off2 = parseInt(m[3], 10);
    const len2 = parseInt(m[4], 10);

    const rangeKey = `${off1}:${len1}:${off2}:${len2}`;
    if (seenRanges.has(rangeKey)) continue;

    const matchOffset = m.index ?? 0;
    const enclosing = extractEnclosingPdfDict(text, matchOffset);
    if (!enclosing) continue;

    const { dict, start: dictStart } = enclosing;
    // Ensure this dictionary actually has /Contents (and isn't just a text snippet)
    if (!/\/Contents\s*</.test(dict)) continue;

    seenRanges.add(rangeKey);
    const sigIndex = signatures.length + 1;

    const filter = extractPdfDictName(dict, "Filter");
    const subFilter = extractPdfDictName(dict, "SubFilter");
    const pdfType = extractPdfDictName(dict, "Type");
    const isDocTimestamp =
      pdfType === "DocTimeStamp" || subFilter === "ETSI.RFC3161";

    const pdfName = extractPdfDictString(dict, "Name");
    const pdfSigningTime = parsePdfDate(extractPdfDictString(dict, "M"));
    const reason = extractPdfDictString(dict, "Reason");
    const location = extractPdfDictString(dict, "Location");
    const contactInfo = extractPdfDictString(dict, "ContactInfo");

    // DocMDP permission level (/TransformMethod /DocMDP ... /P 1|2|3)
    let docMdpPermission: 1 | 2 | 3 | undefined;
    if (/\/DocMDP\b/.test(dict)) {
      const pMatch = dict.match(/\/P\s+([123])\b/);
      if (pMatch) docMdpPermission = parseInt(pMatch[1], 10) as 1 | 2 | 3;
    }

    // Validate ByteRange bounds
    const byteRangeValid =
      off1 >= 0 &&
      len1 >= 0 &&
      off2 > off1 + len1 &&
      len2 >= 0 &&
      off2 + len2 <= bytes.length;

    const coveredEnd = off2 + len2;
    const bytesAfterSignature = Math.max(0, bytes.length - coveredEnd);
    const coversWholeDocument = byteRangeValid && off1 === 0 && bytesAfterSignature === 0;

    // Inspect gap between off1+len1 and off2 (should contain only `<hex>` + optional whitespace)
    let byteRangeGapAnomaly = false;
    let contentsBytes: Uint8Array | null = null;
    let contentsOffset = off1 + len1;
    let contentsLength = Math.max(0, off2 - (off1 + len1));

    if (byteRangeValid) {
      const gapText = text.slice(off1 + len1, off2);
      const trimmedGap = gapText.trim();
      if (!trimmedGap.startsWith("<") || !trimmedGap.endsWith(">")) {
        byteRangeGapAnomaly = true;
      } else {
        const innerHex = trimmedGap.slice(1, -1);
        if (/[^0-9a-fA-F\s]/.test(innerHex)) {
          byteRangeGapAnomaly = true;
        }
        contentsBytes = hexToBytes(innerHex);
      }
    } else {
      // Fallback: extract /Contents <...> directly from dict
      const cMatch = dict.match(/\/Contents\s*<([0-9a-fA-F\s]+)>/);
      if (cMatch) {
        contentsOffset = dictStart + (cMatch.index ?? 0);
        contentsLength = cMatch[0].length;
        contentsBytes = hexToBytes(cMatch[1]);
      }
    }

    // Prepare ByteRange concatenated buffer for hashing
    let byteRangeBuffer: Uint8Array | null = null;
    if (byteRangeValid) {
      byteRangeBuffer = new Uint8Array(len1 + len2);
      byteRangeBuffer.set(bytes.subarray(off1, off1 + len1), 0);
      byteRangeBuffer.set(bytes.subarray(off2, off2 + len2), len1);
    }

    const sigInfo: PdfSignatureInfo = {
      index: sigIndex,
      kind: isDocTimestamp ? "doc_timestamp" : "signature",
      offset: dictStart,
      contentsOffset,
      contentsLength,
      byteRange: [off1, len1, off2, len2],
      coversWholeDocument,
      bytesAfterSignature,
      byteRangeValid,
      byteRangeGapAnomaly,
      filter,
      subFilter,
      docMdpPermission,
      pdfName,
      pdfSigningTime,
      reason,
      location,
      contactInfo,
      weakDigestAlgo: false,
      digestValid: null,
      cryptoValid: null,
      status: "unverifiable",
      statusDetails: [],
      certificates: [],
    };

    if (!contentsBytes || contentsBytes.length < 16) {
      sigInfo.parseError = "Bloco /Contents ausente ou vazio.";
      sigInfo.status = "invalid";
      sigInfo.statusDetails.push(sigInfo.parseError);
      signatures.push(sigInfo);
      continue;
    }

    // Parse CMS ContentInfo (SignedData)
    try {
      const root = parseAsn1(contentsBytes, 0, contentsBytes.length);
      if (!root || root.tag !== 0x30 || root.children.length < 2) {
        throw new Error("Estrutura ASN.1 CMS/PKCS#7 inválida.");
      }

      const contentType = decodeOid(contentsBytes, root.children[0]);
      if (contentType !== OID_SIGNED_DATA) {
        throw new Error(`Tipo CMS não suportado (${contentType}).`);
      }

      const signedData = root.children[1].children[0];
      if (!signedData || signedData.tag !== 0x30 || signedData.children.length < 4) {
        throw new Error("Estrutura SignedData incompleta.");
      }

      // SignedData ::= SEQUENCE { version, digestAlgorithms, encapContentInfo, [0] certs, [1] crls, signerInfos }
      const encapContentInfo = signedData.children[2];
      const certsWrapper = findContextChild(signedData, 0);
      const signerInfosNode = signedData.children[signedData.children.length - 1];

      // Parse SignerInfo first (to get signingTime for cert validity check)
      const signerInfo = signerInfosNode?.tag === 0x31 ? signerInfosNode.children[0] : undefined;

      let digestOid = "";
      let sigAlgoOid = "";
      let messageDigest: Uint8Array | undefined;
      let signedAttrsNode: Asn1Node | undefined;
      let signatureBytes: Uint8Array | undefined;
      let sidIssuerRawHex: string | undefined;
      let sidSerialHex: string | undefined;
      let sidSkiHex: string | undefined;

      if (signerInfo && signerInfo.tag === 0x30 && signerInfo.children.length >= 5) {
        let sIdx = 0;
        const siVersion = signerInfo.children[sIdx++]; // version
        const sidNode = signerInfo.children[sIdx++]; // SignerIdentifier
        const digestAlgNode = signerInfo.children[sIdx++]; // digestAlgorithm

        void siVersion;
        if (sidNode.tag === 0x30 && sidNode.children.length >= 2) {
          sidIssuerRawHex = bytesToHex(nodeRaw(contentsBytes, sidNode.children[0]));
          sidSerialHex = decodeIntegerHex(contentsBytes, sidNode.children[1]);
        } else if (sidNode.tagClass === 2 && sidNode.tagNumber === 0) {
          sidSkiHex = bytesToHex(nodeContent(contentsBytes, sidNode)).toUpperCase();
        }

        if (digestAlgNode?.children[0]?.tag === 0x06) {
          digestOid = decodeOid(contentsBytes, digestAlgNode.children[0]);
        }

        // Optional signedAttrs [0]
        if (signerInfo.children[sIdx]?.tagClass === 2 && signerInfo.children[sIdx]?.tagNumber === 0) {
          signedAttrsNode = signerInfo.children[sIdx++];
          for (const attr of signedAttrsNode.children) {
            if (attr.tag !== 0x30 || attr.children.length < 2) continue;
            const attrOid = decodeOid(contentsBytes, attr.children[0]);
            const attrSet = attr.children[1];
            const firstVal = attrSet.children[0];
            if (!firstVal) continue;

            if (attrOid === OID_MESSAGE_DIGEST && firstVal.tag === 0x04) {
              messageDigest = nodeContent(contentsBytes, firstVal);
            } else if (attrOid === OID_SIGNING_TIME) {
              sigInfo.cmsSigningTime = decodeAsn1Time(contentsBytes, firstVal);
            }
          }
        }

        const sigAlgNode = signerInfo.children[sIdx++];
        if (sigAlgNode?.children[0]?.tag === 0x06) {
          sigAlgoOid = decodeOid(contentsBytes, sigAlgNode.children[0]);
        }

        const sigOctetNode = signerInfo.children[sIdx++];
        if (sigOctetNode?.tag === 0x04) {
          signatureBytes = nodeContent(contentsBytes, sigOctetNode);
        }

        // Optional unsignedAttrs [1] — look for RFC 3161 signature timestamp token
        const unsignedAttrsNode = signerInfo.children[sIdx];
        if (unsignedAttrsNode?.tagClass === 2 && unsignedAttrsNode.tagNumber === 1) {
          for (const attr of unsignedAttrsNode.children) {
            if (attr.tag !== 0x30 || attr.children.length < 2) continue;
            const attrOid = decodeOid(contentsBytes, attr.children[0]);
            if (attrOid === OID_TSA_TOKEN) {
              const tokenNode = attr.children[1].children[0];
              if (tokenNode) {
                sigInfo.timestamp = parseTimestampToken(contentsBytes, tokenNode);
              }
            }
          }
        }
      }

      // If this is a DocTimeStamp (ETSI.RFC3161), parse TSTInfo from encapContentInfo
      // Also check for encapsulated data (used by legacy adbe.pkcs7.sha1)
      let docTst: ParsedTstInfo | null = null;
      let encapDataBytes: Uint8Array | undefined;
      if (encapContentInfo?.tag === 0x30 && encapContentInfo.children.length >= 2) {
        const eType = decodeOid(contentsBytes, encapContentInfo.children[0]);
        const eOctet = encapContentInfo.children[1].children[0];
        if (eOctet) {
          const content = extractOctetStringContent(contentsBytes, eOctet);
          if (eType === OID_TST_INFO) {
            docTst = parseTstInfoBytes(content);
            if (docTst) {
              sigInfo.timestamp = docTst.timestamp;
              sigInfo.kind = "doc_timestamp";
            }
          } else if (eType === "1.2.840.113549.1.7.1") {
            encapDataBytes = content;
          }
        }
      }

      const refDateStr = sigInfo.timestamp?.genTime ?? sigInfo.cmsSigningTime ?? sigInfo.pdfSigningTime;
      const refDate = refDateStr ? new Date(refDateStr) : undefined;

      // Parse all embedded X.509 certificates
      const parsedCerts: ParsedCertInternal[] = [];
      if (certsWrapper) {
        for (const c of certsWrapper.children) {
          if (c.tag !== 0x30) continue;
          const parsed = await parseX509Certificate(contentsBytes, c, refDate);
          if (parsed) parsedCerts.push(parsed);
        }
      }

      // Match signer certificate
      let matchedSigner: ParsedCertInternal | undefined;
      for (const pc of parsedCerts) {
        if (
          (sidIssuerRawHex && sidSerialHex && pc.issuerRawHex === sidIssuerRawHex && pc.serialHex === sidSerialHex) ||
          (sidSkiHex && pc.skiHex === sidSkiHex)
        ) {
          matchedSigner = pc;
          break;
        }
      }
      if (!matchedSigner && parsedCerts.length > 0) {
        matchedSigner = parsedCerts.find((p) => !p.cert.isCa) ?? parsedCerts[0];
      }
      if (matchedSigner) {
        matchedSigner.cert.isSigner = true;
        sigInfo.signerCert = matchedSigner.cert;
        if (sigInfo.kind === "doc_timestamp" && sigInfo.timestamp && !sigInfo.timestamp.tsaName) {
          sigInfo.timestamp.tsaName = matchedSigner.cert.subject.CN ?? matchedSigner.cert.subjectSummary;
        }
      }

      // Order certs: signer first, then intermediates, then roots
      sigInfo.certificates = [
        ...parsedCerts.filter((p) => p.cert.isSigner).map((p) => p.cert),
        ...parsedCerts.filter((p) => !p.cert.isSigner && !p.cert.isSelfSigned).map((p) => p.cert),
        ...parsedCerts.filter((p) => !p.cert.isSigner && p.cert.isSelfSigned).map((p) => p.cert),
      ];

      // Digest & signature algorithm labels
      const digestInfo = DIGEST_OIDS[digestOid];
      sigInfo.digestAlgo = digestInfo?.name ?? (digestOid || undefined);
      sigInfo.weakDigestAlgo = !!digestInfo?.weak;
      sigInfo.signatureAlgo = SIG_ALGO_OIDS[sigAlgoOid] ?? (sigAlgoOid || undefined);

      // ─── Cryptographic Verification ───────────────────────────────────────
      if (byteRangeBuffer) {
        if (docTst && docTst.hashedMessage && docTst.hashOid) {
          // For DocTimeStamp, verify ByteRange hash against TSTInfo.messageImprint.hashedMessage
          const computedDocHash = await computeDigest(byteRangeBuffer, docTst.hashOid);
          if (computedDocHash) {
            sigInfo.digestValid = bytesEqual(computedDocHash, docTst.hashedMessage);
          }
          // And verify CMS messageDigest against TSTInfo bytes
          if (matchedSigner && signatureBytes && signedAttrsNode && digestOid) {
            const rawAttrs = nodeRaw(contentsBytes, signedAttrsNode).slice();
            rawAttrs[0] = 0x31; // Re-tag [0] IMPLICIT -> SET OF
            sigInfo.cryptoValid = await verifySignatureCrypto(
              matchedSigner,
              digestOid,
              sigAlgoOid,
              rawAttrs,
              signatureBytes,
            );
          }
        } else if (subFilter === "adbe.pkcs7.sha1" && encapDataBytes && encapDataBytes.length === 20) {
          // Legacy adbe.pkcs7.sha1: encapDataBytes is SHA-1(ByteRange)
          const sha1ByteRange = await computeDigest(byteRangeBuffer, "1.3.14.3.2.26");
          const byteRangeMatches = sha1ByteRange ? bytesEqual(sha1ByteRange, encapDataBytes) : false;
          if (signedAttrsNode && messageDigest && digestOid) {
            const encapHash = await computeDigest(encapDataBytes, digestOid);
            sigInfo.digestValid = byteRangeMatches && (encapHash ? bytesEqual(encapHash, messageDigest) : false);
            if (matchedSigner && signatureBytes) {
              const rawAttrs = nodeRaw(contentsBytes, signedAttrsNode).slice();
              rawAttrs[0] = 0x31;
              sigInfo.cryptoValid = await verifySignatureCrypto(
                matchedSigner,
                digestOid,
                sigAlgoOid,
                rawAttrs,
                signatureBytes,
              );
            }
          } else {
            sigInfo.digestValid = byteRangeMatches;
            if (matchedSigner && signatureBytes && digestOid) {
              sigInfo.cryptoValid = await verifySignatureCrypto(
                matchedSigner,
                digestOid,
                sigAlgoOid,
                encapDataBytes,
                signatureBytes,
              );
            }
          }
        } else if (signedAttrsNode && messageDigest && digestOid) {
          // Standard detached PKCS#7 / CAdES:
          // 1. Verify ByteRange hash === signedAttrs.messageDigest
          const computed = await computeDigest(byteRangeBuffer, digestOid);
          if (computed) {
            sigInfo.digestValid = bytesEqual(computed, messageDigest);
          }
          // 2. Verify cryptographic signature over re-tagged signedAttrs
          if (matchedSigner && signatureBytes) {
            const rawAttrs = nodeRaw(contentsBytes, signedAttrsNode).slice();
            rawAttrs[0] = 0x31; // Re-tag [0] IMPLICIT -> SET OF
            sigInfo.cryptoValid = await verifySignatureCrypto(
              matchedSigner,
              digestOid,
              sigAlgoOid,
              rawAttrs,
              signatureBytes,
            );
          }
        } else if (!signedAttrsNode && matchedSigner && signatureBytes && digestOid) {
          // Direct signature over ByteRange (no signedAttrs)
          const verified = await verifySignatureCrypto(
            matchedSigner,
            digestOid,
            sigAlgoOid,
            byteRangeBuffer,
            signatureBytes,
          );
          sigInfo.cryptoValid = verified;
          sigInfo.digestValid = verified;
        }
      }
    } catch (err) {
      sigInfo.parseError = err instanceof Error ? err.message : "Erro ao interpretar bloco PKCS#7.";
    }

    // ─── Compute Final Forensic Status & Details ──────────────────────────
    const details: string[] = [];

    if (!sigInfo.byteRangeValid) {
      details.push("ByteRange fora dos limites do arquivo ou malformado.");
    }
    if (sigInfo.byteRangeGapAnomaly) {
      details.push("Conteúdo inesperado fora de /Contents no intervalo do ByteRange (possível ataque de manipulação de ByteRange).");
    }
    if (sigInfo.parseError) {
      details.push(sigInfo.parseError);
    }

    if (sigInfo.digestValid === false) {
      details.push("O hash dos bytes cobertos pelo ByteRange NÃO corresponde ao digest assinado — o documento foi adulterado após a assinatura.");
    } else if (sigInfo.digestValid === true) {
      details.push("Integridade dos bytes cobertos confirmada (hash do ByteRange corresponde ao digest assinado).");
    }

    if (sigInfo.cryptoValid === false) {
      details.push("A verificação criptográfica da assinatura falhou — assinatura corrompida ou forjada.");
    } else if (sigInfo.cryptoValid === true) {
      details.push("Assinatura criptográfica verificada matematicamente com a chave pública do certificado embutido.");
    }

    if (sigInfo.weakDigestAlgo && sigInfo.digestAlgo) {
      details.push(`Algoritmo de hash fraco/obsoleto detectado (${sigInfo.digestAlgo}).`);
    }
    if (sigInfo.signerCert?.isSelfSigned) {
      details.push("Certificado autoassinado (não emitido por Autoridade Certificadora externa).");
    }
    if (sigInfo.signerCert?.validAtSigningTime === false) {
      details.push("O certificado estava fora do período de validade na data de assinatura.");
    } else if (sigInfo.signerCert?.expiredNow) {
      details.push("O certificado já expirou na data atual (verifique se era válido no momento da assinatura).");
    }
    if (!sigInfo.coversWholeDocument && sigInfo.byteRangeValid) {
      details.push(`A assinatura não cobre todo o arquivo (${sigInfo.bytesAfterSignature.toLocaleString("pt-BR")} bytes adicionados após o ByteRange).`);
    }

    let status: PdfSignatureStatus;
    if (sigInfo.digestValid === false || sigInfo.byteRangeGapAnomaly) {
      status = "tampered";
    } else if (sigInfo.cryptoValid === false || !sigInfo.byteRangeValid || sigInfo.parseError) {
      status = "invalid";
    } else if (sigInfo.digestValid === true && (sigInfo.cryptoValid === true || sigInfo.cryptoValid === null)) {
      const hasWarnings =
        sigInfo.weakDigestAlgo ||
        sigInfo.signerCert?.isSelfSigned ||
        sigInfo.signerCert?.validAtSigningTime === false ||
        !sigInfo.coversWholeDocument;
      status = hasWarnings ? "valid_with_warnings" : "valid";
    } else {
      status = "unverifiable";
      if (details.length === 0) {
        details.push("Não foi possível verificar criptograficamente (algoritmo ou formato não suportado pela Web Crypto API).");
      }
    }

    sigInfo.status = status;
    sigInfo.statusDetails = details;
    signatures.push(sigInfo);
  }

  // Sort by ByteRange end (chronological revision order in PDF)
  signatures.sort((a, b) => (a.byteRange[2] + a.byteRange[3]) - (b.byteRange[2] + b.byteRange[3]));
  signatures.forEach((s, i) => {
    s.index = i + 1;
  });

  const lastSig = signatures[signatures.length - 1];
  const hasModifiedAfterLastSig = !!lastSig && lastSig.byteRangeValid && !lastSig.coversWholeDocument;

  return {
    count: signatures.length,
    signatures,
    hasInvalid: signatures.some((s) => s.status === "invalid"),
    hasTampered: signatures.some((s) => s.status === "tampered"),
    hasModifiedAfterLastSig,
    hasWeakAlgo: signatures.some((s) => s.weakDigestAlgo),
    hasSelfSigned: signatures.some((s) => s.signerCert?.isSelfSigned),
    hasExpiredCert: signatures.some((s) => s.signerCert?.expiredNow || s.signerCert?.validAtSigningTime === false),
  };
}
