export type ProcessingStatus = "idle" | "processing" | "done" | "error";

export interface SignatureResult {
  detectedType: string;
  declaredType: string;
  match: boolean;
  extensionMatch: boolean;
  magicBytes: string;
}

export interface BasicInfo {
  name: string;
  size: number;
  type: string;
  extension: string;
  lastModified: Date;
  sha1: string;
  sha256: string;
  md5: string;
  entropy: number;
  signature: SignatureResult;
}

export interface GpsData {
  latitude: number;
  longitude: number;
  altitude?: number;
}

export interface ExifData {
  make?: string;
  model?: string;
  lensModel?: string;
  serialNumber?: string;
  iso?: number;
  aperture?: number;
  shutterSpeed?: string;
  focalLength?: number;
  flash?: string;
  dateTimeOriginal?: string;
  dateTimeDigitized?: string;
  dateTime?: string;
  offsetTimeOriginal?: string;
  width?: number;
  height?: number;
  orientation?: number;
  xResolution?: number;
  yResolution?: number;
  colorSpace?: string;
  iccProfile?: string;
  software?: string;
  thumbnail?: string;
  gps?: GpsData;
  xmp?: Record<string, unknown>;
  iptc?: Record<string, unknown>;
}

export interface PdfThreatSummary {
  javascript: boolean;
  openAction: boolean;
  launch: boolean;
  embeddedFiles: number;
  uris: string[];
  hasSignature: boolean;
  incrementalUpdates: number;
}

export interface PdfIcpBrasilInfo {
  cpf?: string;
  cnpj?: string;
  birthDate?: string;
  responsibleName?: string;
  nis?: string;
  rg?: string;
  personType?: "PF" | "PJ";
}

export interface PdfSignatureCert {
  isSigner: boolean;
  isCa: boolean;
  isSelfSigned: boolean;
  subject: Record<string, string>;
  subjectSummary: string;
  issuer: Record<string, string>;
  issuerSummary: string;
  serialNumber: string;
  notBefore?: string;
  notAfter?: string;
  expiredNow: boolean;
  validAtSigningTime?: boolean;
  publicKeyAlgo: string;
  publicKeyBits?: number;
  signatureAlgo: string;
  sha256Fingerprint: string;
  sha1Fingerprint: string;
  icpBrasil?: PdfIcpBrasilInfo;
  providerHint?: string;
}

export interface PdfSignatureTimestamp {
  genTime?: string;
  tsaName?: string;
  hashAlgo?: string;
  serialNumber?: string;
  policyOid?: string;
}

export type PdfSignatureStatus =
  | "valid"
  | "valid_with_warnings"
  | "tampered"
  | "invalid"
  | "unverifiable";

export interface PdfSignatureInfo {
  index: number;
  kind: "signature" | "doc_timestamp";
  offset: number;
  contentsOffset: number;
  contentsLength: number;
  byteRange: [number, number, number, number];
  coversWholeDocument: boolean;
  bytesAfterSignature: number;
  byteRangeValid: boolean;
  byteRangeGapAnomaly: boolean;
  filter?: string;
  subFilter?: string;
  docMdpPermission?: 1 | 2 | 3;
  pdfName?: string;
  pdfSigningTime?: string;
  reason?: string;
  location?: string;
  contactInfo?: string;
  cmsSigningTime?: string;
  digestAlgo?: string;
  signatureAlgo?: string;
  weakDigestAlgo: boolean;
  digestValid: boolean | null;
  cryptoValid: boolean | null;
  status: PdfSignatureStatus;
  statusDetails: string[];
  signerCert?: PdfSignatureCert;
  certificates: PdfSignatureCert[];
  timestamp?: PdfSignatureTimestamp;
  parseError?: string;
}

export interface PdfSignatureAnalysis {
  count: number;
  signatures: PdfSignatureInfo[];
  hasInvalid: boolean;
  hasTampered: boolean;
  hasModifiedAfterLastSig: boolean;
  hasWeakAlgo: boolean;
  hasSelfSigned: boolean;
  hasExpiredCert: boolean;
}

export interface PdfMeta {
  title?: string;
  author?: string;
  creator?: string;
  producer?: string;
  subject?: string;
  keywords?: string;
  creationDate?: string;
  modDate?: string;
  pageCount?: number;
  version?: string;
  encrypted?: boolean;
  threats?: PdfThreatSummary;
  signatures?: PdfSignatureAnalysis;
}

export interface OfficeMeta {
  title?: string;
  creator?: string;
  lastModifiedBy?: string;
  revision?: string;
  created?: string;
  modified?: string;
  description?: string;
  keywords?: string;
  // From docProps/app.xml or ODF meta.xml
  application?: string;
  appVersion?: string;
  company?: string;
  totalTimeMinutes?: number;
  pages?: number;
  words?: number;
  template?: string;
}

export interface Id3Tags {
  title?: string;
  artist?: string;
  album?: string;
  year?: string;
  coverUrl?: string;
}

export interface MediaMeta {
  container?: string;
  duration?: number;
  width?: number;
  height?: number;
  creationDate?: string;
  encoder?: string;
  gps?: GpsData;
  id3?: Id3Tags;
  vorbis?: Record<string, string>;
  tags?: Record<string, string>;
}

export interface ZipEntry {
  name: string;
  size: number;
  compressedSize: number;
  method: number;
  date: string;
}

export type ZipBombSeverity = "ok" | "warning" | "danger";

export interface ZipBombEntryFlag {
  name: string;
  ratio: number;
  uncompressedSize: number;
  compressedSize: number;
  reason: "high_ratio" | "nested_archive" | "deep_path" | "inconsistent_stored";
}

export interface ZipBombCheck {
  severity: ZipBombSeverity;
  entryCount: number;
  totalUncompressedSize: number;
  totalCompressedSize: number;
  overallRatio: number;
  maxEntryRatio: number;
  nestedArchiveCount: number;
  nestedArchiveRatio: number;
  maxPathDepth: number;
  suspiciousEntries: ZipBombEntryFlag[];
  details: string[];
}

export interface PolyglotIndicator {
  id: string;
  label: string;
  offset: number;
  detail: string;
  severity: "warning" | "danger";
}

export interface PolyglotResult {
  indicators: PolyglotIndicator[];
}

export interface OfficeMacroCheck {
  detected: boolean;
  confidence: "high" | "low";
  source: string;
}

export interface EntropyProfilePoint {
  offset: number;
  entropy: number;
}

export interface EntropyRegionResult {
  windowSize: number;
  maxWindowEntropy: number;
  highEntropyRegions: { offsetStart: number; offsetEnd: number; entropy: number }[];
  profile: EntropyProfilePoint[];
  suspicious: boolean;
}

export interface IocResult {
  urls: string[];
  emails: string[];
  ips: string[];
  paths: string[];
  domains: string[];
}

export interface StringsData {
  ascii: string[];
  utf16: string[];
  iocs: IocResult;
}

export interface RgbHistogram {
  r: number[];
  g: number[];
  b: number[];
}

export interface ImageAnalysis {
  width: number;
  height: number;
  dominantColors: string[];
  rgbDistribution: { r: number; g: number; b: number };
  histogram: RgbHistogram;
  steganography: "unlikely" | "inconclusive" | "suspicious";
}

export interface ForensicFlag {
  id: string;
  label: string;
  description: string;
  severity: "info" | "warning" | "danger";
  active: boolean;
}

export type CorruptionStatus = "ok" | "corrupted" | "warning" | "unknown";

export interface CorruptionCheck {
  status: CorruptionStatus;
  details: string[];
}

export interface ForensicResult {
  status: ProcessingStatus;
  file?: File;
  rawBytes?: Uint8Array;
  basic?: BasicInfo;
  exif?: ExifData;
  pdfMeta?: PdfMeta;
  officeMeta?: OfficeMeta;
  mediaMeta?: MediaMeta;
  zipEntries?: ZipEntry[];
  strings?: string[];
  stringsData?: StringsData;
  imageAnalysis?: ImageAnalysis;
  ela?: import("./forensic-ela").ElaResult;
  corruption?: CorruptionCheck;
  zipBomb?: ZipBombCheck;
  polyglot?: PolyglotResult;
  officeMacros?: OfficeMacroCheck;
  entropyRegions?: EntropyRegionResult;
  privacyScore?: number;
  flags?: ForensicFlag[];
  error?: string;
}
