"use client";

import { useState } from "react";
import {
  SealCheck,
  ShieldCheck,
  ShieldWarning,
  Warning as AlertTriangle,
  Clock,
  Certificate,
  Copy,
  CaretDown,
  CaretRight,
  IdentificationCard,
  Info,
  ArrowRight,
  DotOutline,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatBytes, cn } from "@/lib/utils";
import type {
  PdfSignatureAnalysis,
  PdfSignatureCert,
  PdfSignatureInfo,
  PdfSignatureStatus,
} from "../forensic-types";
import { Row } from "./ui-primitives";

const STATUS_META: Record<
  PdfSignatureStatus,
  { label: string; border: string; badgeClass: string; variant?: "destructive" | "outline" }
> = {
  valid: {
    label: "Íntegra",
    border: "border-emerald-600/35 bg-emerald-500/[0.03]",
    badgeClass: "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
    variant: "outline",
  },
  valid_with_warnings: {
    label: "Íntegra (com avisos)",
    border: "border-amber-500/50 bg-amber-500/[0.04]",
    badgeClass: "border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-300",
    variant: "outline",
  },
  tampered: {
    label: "Adulterada",
    border: "border-destructive/60 bg-destructive/5",
    badgeClass: "",
    variant: "destructive",
  },
  invalid: {
    label: "Inválida",
    border: "border-destructive/60 bg-destructive/5",
    badgeClass: "",
    variant: "destructive",
  },
  unverifiable: {
    label: "Não verificável",
    border: "border-border",
    badgeClass: "border-border text-muted-foreground",
    variant: "outline",
  },
};

const DOC_MDP_LABELS: Record<1 | 2 | 3, string> = {
  1: "P=1 — Nenhuma alteração permitida",
  2: "P=2 — Preenchimento de formulários e novas assinaturas",
  3: "P=3 — Anotações, formulários e novas assinaturas",
};

function fmtDate(iso?: string): string | undefined {
  if (!iso) return undefined;
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleString("pt-BR");
}

function copyText(text: string, label: string) {
  navigator.clipboard.writeText(text);
  toast.success(`${label} copiado!`);
}

function ByteRangeBar({
  sig,
  fileSize,
  onJumpToHex,
}: {
  sig: PdfSignatureInfo;
  fileSize: number;
  onJumpToHex?: (offset: number) => void;
}) {
  const [off1, len1, off2, len2] = sig.byteRange;
  const total = Math.max(1, fileSize);
  const seg1Pct = Math.min(100, (len1 / total) * 100);
  const gapStart = off1 + len1;
  const gapLen = Math.max(0, off2 - gapStart);
  const gapPct = Math.max(0.8, Math.min(100, (gapLen / total) * 100));
  const seg2Pct = Math.min(100, (len2 / total) * 100);
  const tailPct = Math.max(0, 100 - seg1Pct - gapPct - seg2Pct);

  return (
    <div className="space-y-1.5 pt-1">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="text-[11px] font-medium text-muted-foreground">
          Cobertura ByteRange:{" "}
          <span className="font-mono tabular-nums text-foreground">[{sig.byteRange.join(", ")}]</span>
        </span>
        {onJumpToHex && (
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onJumpToHex(sig.offset)}
              className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline underline-offset-2 font-mono tabular-nums rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Dict 0x{sig.offset.toString(16).toUpperCase()}
              <ArrowRight size={11} />
            </button>
            <button
              type="button"
              onClick={() => onJumpToHex(sig.contentsOffset)}
              className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline underline-offset-2 font-mono tabular-nums rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              PKCS#7 0x{sig.contentsOffset.toString(16).toUpperCase()}
              <ArrowRight size={11} />
            </button>
          </div>
        )}
      </div>

      {/* Visual bar */}
      <div className="h-2 w-full rounded-full bg-muted overflow-hidden flex">
        {seg1Pct > 0 && (
          <div
            className="h-full bg-emerald-600/80"
            style={{ width: `${seg1Pct}%` }}
            title={`Trecho assinado 1: 0 → ${formatBytes(len1)}`}
          />
        )}
        <div
          className={cn("h-full", sig.byteRangeGapAnomaly ? "bg-destructive" : "bg-blue-500/80")}
          style={{ width: `${gapPct}%` }}
          title={`Bloco /Contents: ${formatBytes(gapLen)}`}
        />
        {seg2Pct > 0 && (
          <div
            className="h-full bg-emerald-600/80"
            style={{ width: `${seg2Pct}%` }}
            title={`Trecho assinado 2: ${formatBytes(off2)} → ${formatBytes(off2 + len2)}`}
          />
        )}
        {tailPct > 0.05 && (
          <div
            className="h-full bg-amber-500/90"
            style={{ width: `${tailPct}%` }}
            title={`Bytes após a assinatura: ${formatBytes(sig.bytesAfterSignature)}`}
          />
        )}
      </div>

      <div className="flex flex-wrap gap-3 text-[11px] text-muted-foreground tabular-nums">
        <span className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-sm bg-emerald-600/80 inline-block" />
          Assinado ({formatBytes(len1 + len2)})
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-sm bg-blue-500/80 inline-block" />
          /Contents ({formatBytes(gapLen)})
        </span>
        {sig.bytesAfterSignature > 0 && (
          <span className="flex items-center gap-1.5 text-amber-700 dark:text-amber-300">
            <span className="w-2 h-2 rounded-sm bg-amber-500 inline-block" />
            Após assinatura ({formatBytes(sig.bytesAfterSignature)})
          </span>
        )}
      </div>
    </div>
  );
}

function CertCard({ cert, defaultOpen = false }: { cert: PdfSignatureCert; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="border-t border-border/60 first:border-t-0">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between gap-2 py-2.5 px-1 text-left hover:bg-muted/30 rounded transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <div className="flex items-center gap-2 min-w-0">
          {open ? <CaretDown size={13} className="shrink-0" /> : <CaretRight size={13} className="shrink-0" />}
          <Certificate size={14} className="shrink-0 text-muted-foreground" />
          <span className="text-xs font-medium truncate">
            {cert.subject.CN ?? cert.subjectSummary}
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0 flex-wrap justify-end">
          {cert.isSigner && (
            <Badge variant="outline" className="text-[10px] border-primary/40 text-primary">
              Signatário
            </Badge>
          )}
          {cert.isCa && (
            <Badge variant="outline" className="text-[10px]">
              CA
            </Badge>
          )}
          {cert.isSelfSigned && (
            <Badge
              variant="outline"
              className="border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-300 text-[10px]"
            >
              Autoassinado
            </Badge>
          )}
          {cert.expiredNow && (
            <Badge
              variant="outline"
              className="text-[10px] border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-300"
            >
              Expirado
            </Badge>
          )}
        </div>
      </button>

      {open && (
        <div className="pl-5 pr-1 pb-3 pt-1 space-y-0.5 text-xs">
          <Row label="Titular (Subject)" value={cert.subjectSummary} />
          <Row label="E-mail" value={cert.subject.email} />
          <Row label="Emissor (Issuer)" value={cert.issuerSummary} />
          <Row label="Nº de série" value={cert.serialNumber} />
          <Row label="Válido de" value={fmtDate(cert.notBefore)} />
          <Row label="Válido até" value={fmtDate(cert.notAfter)} />
          {cert.validAtSigningTime !== undefined && (
            <div className="flex items-center gap-1 py-2 border-b border-border/50">
              <span className="text-muted-foreground text-xs font-medium w-44 shrink-0">
                Válido na assinatura
              </span>
              {cert.validAtSigningTime ? (
                <Badge
                  variant="outline"
                  className="border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px]"
                >
                  Sim
                </Badge>
              ) : (
                <Badge variant="destructive" className="text-[10px]">Não (fora da validade)</Badge>
              )}
            </div>
          )}
          <Row label="Chave pública" value={cert.publicKeyAlgo} />
          <Row label="Algoritmo do cert." value={cert.signatureAlgo} />

          {/* Fingerprints */}
          <div className="flex items-start gap-2 py-2 border-b border-border/50">
            <span className="text-muted-foreground text-xs font-medium w-44 shrink-0 pt-0.5">SHA-256</span>
            <span className="text-[11px] font-mono tabular-nums break-all flex-1 select-all">{cert.sha256Fingerprint}</span>
            <button
              type="button"
              aria-label="Copiar SHA-256 do certificado"
              onClick={() => copyText(cert.sha256Fingerprint, "SHA-256")}
              className="shrink-0 p-1 -m-1 rounded text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring mt-0.5"
              title="Copiar SHA-256"
            >
              <Copy size={12} />
            </button>
          </div>
          <div className="flex items-start gap-2 py-2">
            <span className="text-muted-foreground text-xs font-medium w-44 shrink-0 pt-0.5">SHA-1</span>
            <span className="text-[11px] font-mono tabular-nums break-all flex-1 select-all">{cert.sha1Fingerprint}</span>
            <button
              type="button"
              aria-label="Copiar SHA-1 do certificado"
              onClick={() => copyText(cert.sha1Fingerprint, "SHA-1")}
              className="shrink-0 p-1 -m-1 rounded text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring mt-0.5"
              title="Copiar SHA-1"
            >
              <Copy size={12} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function SignatureCard({
  sig,
  fileSize,
  onJumpToHex,
}: {
  sig: PdfSignatureInfo;
  fileSize: number;
  onJumpToHex?: (offset: number) => void;
}) {
  const [showAllCerts, setShowAllCerts] = useState(false);
  const meta = STATUS_META[sig.status];
  const signerTitle =
    sig.kind === "doc_timestamp"
      ? sig.timestamp?.tsaName ?? sig.signerCert?.subject.CN ?? "Carimbo de Tempo (DocTimeStamp)"
      : sig.signerCert?.subject.CN ?? sig.pdfName ?? `Assinatura #${sig.index}`;

  const nameMismatch =
    sig.pdfName &&
    sig.signerCert?.subject.CN &&
    !sig.signerCert.subject.CN.toLowerCase().includes(sig.pdfName.toLowerCase()) &&
    !sig.pdfName.toLowerCase().includes(sig.signerCert.subject.CN.toLowerCase());

  return (
    <div className={cn("rounded-lg border p-4 space-y-3", meta.border)}>
      {/* Header */}
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-mono text-muted-foreground">#{sig.index}</span>
            <span className="text-sm font-semibold break-words">{signerTitle}</span>
            {sig.kind === "doc_timestamp" && (
              <Badge variant="outline" className="text-[10px]">
                <Clock size={10} className="mr-1" />
                DocTimeStamp
              </Badge>
            )}
            {sig.signerCert?.providerHint && (
              <Badge variant="secondary" className="text-[10px]">
                {sig.signerCert.providerHint}
              </Badge>
            )}
          </div>
          {sig.signerCert?.issuerSummary && (
            <p className="text-xs text-muted-foreground mt-0.5">
              Emissor: {sig.signerCert.issuerSummary}
            </p>
          )}
        </div>
        <Badge variant={meta.variant} className={cn("text-xs shrink-0", meta.badgeClass)}>
          {meta.label}
        </Badge>
      </div>

      {/* Quick Verification Pills */}
      <div className="flex flex-wrap gap-1.5">
        <Badge
          variant={sig.digestValid === false ? "destructive" : "outline"}
          className={cn(
            "text-[10px]",
            sig.digestValid === true && "border-green-600/50 text-green-600 dark:text-green-400",
          )}
        >
          Digest:{" "}
          {sig.digestValid === true ? "Íntegro" : sig.digestValid === false ? "Adulterado" : "N/A"}
        </Badge>
        <Badge
          variant={sig.cryptoValid === false ? "destructive" : "outline"}
          className={cn(
            "text-[10px]",
            sig.cryptoValid === true && "border-green-600/50 text-green-600 dark:text-green-400",
          )}
        >
          Criptografia:{" "}
          {sig.cryptoValid === true ? "Verificada" : sig.cryptoValid === false ? "Falhou" : "N/A"}
        </Badge>
        {sig.digestAlgo && (
          <Badge
            variant="outline"
            className={cn(
              "text-[10px]",
              sig.weakDigestAlgo && "border-yellow-500/60 text-yellow-600 dark:text-yellow-400",
            )}
          >
            Hash: {sig.digestAlgo}
            {sig.weakDigestAlgo ? " (fraco)" : ""}
          </Badge>
        )}
        {sig.signerCert?.publicKeyAlgo && (
          <Badge variant="outline" className="text-[10px]">
            {sig.signerCert.publicKeyAlgo}
          </Badge>
        )}
        <Badge
          variant="outline"
          className={cn(
            "text-[10px]",
            sig.coversWholeDocument
              ? "border-green-600/50 text-green-600 dark:text-green-400"
              : "border-yellow-500/60 text-yellow-600 dark:text-yellow-400",
          )}
        >
          {sig.coversWholeDocument
            ? "Cobre 100% do arquivo"
            : `+${formatBytes(sig.bytesAfterSignature)} após assinatura`}
        </Badge>
      </div>

      {/* Status Details */}
      {sig.statusDetails.length > 0 && (
        <ul className="space-y-1">
          {sig.statusDetails.map((d, i) => (
            <li key={i} className="flex items-start gap-1.5 text-xs text-muted-foreground leading-relaxed">
              <DotOutline size={14} weight="fill" className="mt-0.5 shrink-0 text-muted-foreground/70" />
              <span>{d}</span>
            </li>
          ))}
        </ul>
      )}

      {/* ByteRange visual bar */}
      <ByteRangeBar sig={sig} fileSize={fileSize} onJumpToHex={onJumpToHex} />

      {/* ICP-Brasil extracted identity */}
      {sig.signerCert?.icpBrasil && (
        <div className="rounded-md bg-blue-500/[0.06] px-3 py-2.5 space-y-1">
          <p className="text-xs font-semibold flex items-center gap-1.5 text-blue-700 dark:text-blue-300">
            <IdentificationCard size={14} />
            Atributos ICP-Brasil ({sig.signerCert.icpBrasil.personType === "PJ" ? "e-CNPJ / PJ" : "e-CPF / PF"})
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-xs pt-0.5">
            {sig.signerCert.icpBrasil.cpf && (
              <div>
                <span className="text-muted-foreground">CPF: </span>
                <span className="font-mono tabular-nums font-medium">{sig.signerCert.icpBrasil.cpf}</span>
              </div>
            )}
            {sig.signerCert.icpBrasil.cnpj && (
              <div>
                <span className="text-muted-foreground">CNPJ: </span>
                <span className="font-mono tabular-nums font-medium">{sig.signerCert.icpBrasil.cnpj}</span>
              </div>
            )}
            {sig.signerCert.icpBrasil.birthDate && (
              <div>
                <span className="text-muted-foreground">Nascimento: </span>
                <span className="font-mono tabular-nums">{sig.signerCert.icpBrasil.birthDate}</span>
              </div>
            )}
            {sig.signerCert.icpBrasil.responsibleName && (
              <div>
                <span className="text-muted-foreground">Responsável: </span>
                <span>{sig.signerCert.icpBrasil.responsibleName}</span>
              </div>
            )}
            {sig.signerCert.icpBrasil.nis && (
              <div>
                <span className="text-muted-foreground">PIS/NIS: </span>
                <span className="font-mono tabular-nums">{sig.signerCert.icpBrasil.nis}</span>
              </div>
            )}
            {sig.signerCert.icpBrasil.rg && (
              <div>
                <span className="text-muted-foreground">RG: </span>
                <span className="font-mono tabular-nums">{sig.signerCert.icpBrasil.rg}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Metadata rows */}
      <div className="pt-1">
        <Row label="SubFilter / Formato" value={[sig.subFilter, sig.filter].filter(Boolean).join(" · ") || undefined} />
        <Row label="Algoritmo de assinatura" value={sig.signatureAlgo} />
        {sig.docMdpPermission && (
          <Row label="Certificação (DocMDP)" value={DOC_MDP_LABELS[sig.docMdpPermission]} />
        )}
        <Row label="Data CMS (assinada)" value={fmtDate(sig.cmsSigningTime)} />
        <Row label="Data PDF (/M)" value={fmtDate(sig.pdfSigningTime)} />
        {sig.timestamp?.genTime && (
          <Row
            label="Carimbo de Tempo (TSA)"
            value={`${fmtDate(sig.timestamp.genTime)}${sig.timestamp.tsaName ? ` — ${sig.timestamp.tsaName}` : ""}`}
          />
        )}
        {sig.pdfName && (
          <div className="flex flex-col sm:flex-row sm:items-start gap-1 py-2 border-b border-border/50 last:border-0">
            <span className="text-muted-foreground text-xs font-medium w-44 shrink-0 pt-0.5">
              Nome no PDF (/Name)
            </span>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm break-all">{sig.pdfName}</span>
              {nameMismatch && (
                <Badge variant="outline" className="text-[10px] border-yellow-500/60 text-yellow-600 dark:text-yellow-400">
                  Difere do CN do certificado
                </Badge>
              )}
            </div>
          </div>
        )}
        <Row label="Motivo (/Reason)" value={sig.reason} />
        <Row label="Local (/Location)" value={sig.location} />
        <Row label="Contato (/ContactInfo)" value={sig.contactInfo} />
      </div>

      {/* Embedded Certificate Chain */}
      {sig.certificates.length > 0 && (
        <div className="space-y-1 pt-2 border-t border-border/60">
          <div className="flex items-center justify-between gap-2 pb-1">
            <span className="text-xs font-semibold text-muted-foreground">
              Cadeia de Certificados Embutida ({sig.certificates.length})
            </span>
            {sig.certificates.length > 1 && (
              <Button
                size="sm"
                variant="ghost"
                className="h-6 px-2 text-[11px]"
                onClick={() => setShowAllCerts((v) => !v)}
              >
                {showAllCerts ? "Mostrar apenas signatário" : `Ver cadeia completa (${sig.certificates.length})`}
              </Button>
            )}
          </div>
          <div>
            {(showAllCerts ? sig.certificates : sig.certificates.slice(0, 1)).map((cert, idx) => (
              <CertCard key={`${cert.sha256Fingerprint}-${idx}`} cert={cert} defaultOpen={idx === 0} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function TabPdfSignatures({
  analysis,
  fileSize,
  onJumpToHex,
}: {
  analysis: PdfSignatureAnalysis;
  fileSize: number;
  onJumpToHex?: (offset: number) => void;
}) {
  if (analysis.count === 0) {
    return (
      <div className="text-center py-8 space-y-2">
        <SealCheck size={28} className="mx-auto text-muted-foreground opacity-50" />
        <p className="text-sm text-muted-foreground">Nenhuma assinatura digital encontrada neste PDF.</p>
      </div>
    );
  }

  const allClean =
    !analysis.hasTampered &&
    !analysis.hasInvalid &&
    !analysis.hasModifiedAfterLastSig &&
    !analysis.hasWeakAlgo &&
    !analysis.hasSelfSigned;

  return (
    <div className="space-y-4">
      {/* Top summary */}
      <div
        className={cn(
          "rounded-lg border p-3 flex items-start gap-2.5",
          analysis.hasTampered || analysis.hasInvalid
            ? "border-destructive/60 bg-destructive/5"
            : allClean
              ? "border-green-600/40 bg-green-600/5"
              : "border-yellow-500/60 bg-yellow-500/5",
        )}
      >
        {analysis.hasTampered || analysis.hasInvalid ? (
          <ShieldWarning size={18} className="text-destructive shrink-0 mt-0.5" />
        ) : allClean ? (
          <ShieldCheck size={18} className="text-green-600 shrink-0 mt-0.5" />
        ) : (
          <AlertTriangle size={18} className="text-yellow-500 shrink-0 mt-0.5" />
        )}
        <div className="space-y-1 min-w-0">
          <p className="text-sm font-semibold">
            {analysis.count} {analysis.count === 1 ? "assinatura digital encontrada" : "assinaturas digitais encontradas"}
          </p>
          <p className="text-xs text-muted-foreground">
            {analysis.hasTampered
              ? "Atenção: pelo menos uma assinatura indica adulteração dos bytes protegidos pelo ByteRange."
              : analysis.hasInvalid
                ? "Atenção: pelo menos uma assinatura falhou na verificação criptográfica ou estrutural."
                : analysis.hasModifiedAfterLastSig
                  ? "As assinaturas são criptograficamente íntegras, porém existem bytes adicionados após a última assinatura."
                  : "Todas as assinaturas tiveram sua integridade de digest e criptografia verificadas localmente."}
          </p>
        </div>
      </div>

      {/* Signatures list */}
      <div className="space-y-3">
        {analysis.signatures.map((sig) => (
          <SignatureCard
            key={`${sig.index}-${sig.offset}`}
            sig={sig}
            fileSize={fileSize}
            onJumpToHex={onJumpToHex}
          />
        ))}
      </div>

      {/* Local verification disclaimer */}
      <div className="rounded-md border bg-muted/20 p-3 flex items-start gap-2 text-xs text-muted-foreground">
        <Info size={14} className="shrink-0 mt-0.5" />
        <p>
          Verificação criptográfica 100% local via Web Crypto API (hash do ByteRange + assinatura RSA/ECDSA). Como
          nenhum dado sai do navegador, a confiança da Autoridade Certificadora raiz (ex.: ICP-Brasil / AATL) e o
          status de revogação online (CRL/OCSP) não são consultados externamente.
        </p>
      </div>
    </div>
  );
}
