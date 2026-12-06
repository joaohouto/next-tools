"use client";

import { useState } from "react";
import { Check, DotOutline, ArrowRight, CaretDown, CaretRight } from "@phosphor-icons/react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { formatBytes, cn } from "@/lib/utils";
import type { ForensicResult } from "../forensic-types";
import { CorruptionBadge, ZipBombBadge, PrivacyBadge, FlagItem } from "./ui-primitives";

export function TabForensic({
  result,
  onJumpToHex,
  onOpenSignatures,
}: {
  result: ForensicResult;
  onJumpToHex?: (offset: number) => void;
  onOpenSignatures?: () => void;
}) {
  const [showInactiveFlags, setShowInactiveFlags] = useState(false);
  const {
    privacyScore = 0,
    flags = [],
    imageAnalysis,
    corruption,
    zipBomb,
    polyglot,
    entropyRegions,
    pdfMeta,
  } = result;
  const activeFlags = flags.filter((f) => f.active);
  const inactiveFlags = flags.filter((f) => !f.active);
  const pdfThreats = pdfMeta?.threats;
  const hasPdfThreatCard =
    pdfThreats &&
    (pdfThreats.javascript ||
      pdfThreats.openAction ||
      pdfThreats.launch ||
      pdfThreats.embeddedFiles > 0 ||
      pdfThreats.hasSignature ||
      pdfThreats.incrementalUpdates > 1);

  return (
    <div className="space-y-4">
      {corruption && (
        <div
          className={cn(
            "rounded-lg border p-3 space-y-2",
            corruption.status === "corrupted" && "border-destructive/60 bg-destructive/5",
            corruption.status === "warning" && "border-yellow-500/60 bg-yellow-500/5",
            corruption.status === "ok" && "border-green-600/40 bg-green-600/5",
          )}
        >
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold">Integridade do arquivo</span>
            <CorruptionBadge status={corruption.status} />
          </div>
          <ul className="space-y-1">
            {corruption.details.map((d, i) => (
              <li key={i} className="flex items-start gap-1.5 text-xs text-muted-foreground leading-relaxed">
                {corruption.status === "ok" ? (
                  <Check size={13} className="mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <DotOutline size={14} weight="fill" className="mt-0.5 shrink-0 text-muted-foreground/70" />
                )}
                <span>{d}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {zipBomb && (
        <div
          className={cn(
            "rounded-lg border p-3 space-y-2",
            zipBomb.severity === "danger" && "border-destructive/60 bg-destructive/5",
            zipBomb.severity === "warning" && "border-yellow-500/60 bg-yellow-500/5",
            zipBomb.severity === "ok" && "border-green-600/40 bg-green-600/5",
          )}
        >
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold">Detector de Zip Bomb</span>
            <ZipBombBadge severity={zipBomb.severity} />
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Badge variant="outline" className="text-[10px]">{zipBomb.entryCount.toLocaleString("pt-BR")} entradas</Badge>
            <Badge variant="outline" className="text-[10px]">
              razão máx. {zipBomb.maxEntryRatio === Infinity ? "∞" : `${Math.round(zipBomb.maxEntryRatio).toLocaleString("pt-BR")}:1`}
            </Badge>
            <Badge variant="outline" className="text-[10px]">
              total descomprimido {formatBytes(zipBomb.totalUncompressedSize)}
            </Badge>
          </div>
          <ul className="space-y-1">
            {zipBomb.details.map((d, i) => (
              <li key={i} className="flex items-start gap-1.5 text-xs text-muted-foreground leading-relaxed">
                {zipBomb.severity === "ok" ? (
                  <Check size={13} className="mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <DotOutline size={14} weight="fill" className="mt-0.5 shrink-0 text-muted-foreground/70" />
                )}
                <span>{d}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* PDF active content / security summary */}
      {hasPdfThreatCard && pdfThreats && (
        <div
          className={cn(
            "rounded-lg border p-3 space-y-2",
            pdfThreats.javascript || pdfThreats.launch
              ? "border-destructive/60 bg-destructive/5"
              : "border-yellow-500/60 bg-yellow-500/5",
          )}
        >
          <span className="text-sm font-semibold block">Análise de Conteúdo Ativo (PDF)</span>
          <div className="flex flex-wrap gap-1.5">
            {pdfThreats.javascript && <Badge variant="destructive" className="text-[10px]">JavaScript embutido</Badge>}
            {pdfThreats.openAction && (
              <Badge
                variant="outline"
                className="border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-300 text-[10px]"
              >
                OpenAction / Auto-ação
              </Badge>
            )}
            {pdfThreats.launch && <Badge variant="destructive" className="text-[10px]">Ação /Launch</Badge>}
            {pdfThreats.embeddedFiles > 0 && (
              <Badge variant="outline" className="text-[10px]">
                {pdfThreats.embeddedFiles} arquivo{pdfThreats.embeddedFiles !== 1 ? "s" : ""} anexo{pdfThreats.embeddedFiles !== 1 ? "s" : ""}
              </Badge>
            )}
            {pdfThreats.incrementalUpdates > 1 && (
              <Badge variant="outline" className="text-[10px]">
                {pdfThreats.incrementalUpdates} revisões (%%EOF)
              </Badge>
            )}
            {pdfThreats.hasSignature && (
              <Badge
                variant={
                  pdfMeta?.signatures?.hasTampered || pdfMeta?.signatures?.hasInvalid
                    ? "destructive"
                    : "outline"
                }
                className={cn(
                  "text-[10px]",
                  !(pdfMeta?.signatures?.hasTampered || pdfMeta?.signatures?.hasInvalid) &&
                    (pdfMeta?.signatures?.hasModifiedAfterLastSig
                      ? "border-yellow-500/60 text-yellow-600 dark:text-yellow-400"
                      : "border-green-600/40 text-green-600"),
                )}
              >
                {pdfMeta?.signatures && pdfMeta.signatures.count > 0
                  ? `${pdfMeta.signatures.count} ${pdfMeta.signatures.count === 1 ? "assinatura digital" : "assinaturas digitais"}${
                      pdfMeta.signatures.hasTampered
                        ? " (adulterada)"
                        : pdfMeta.signatures.hasInvalid
                          ? " (inválida)"
                          : pdfMeta.signatures.hasModifiedAfterLastSig
                            ? " (modificado após)"
                            : " (íntegra)"
                    }`
                  : "Assinatura digital presente"}
              </Badge>
            )}
          </div>
          {onOpenSignatures && pdfMeta?.signatures && pdfMeta.signatures.count > 0 && (
            <div className="pt-0.5">
              <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={onOpenSignatures}>
                Inspecionar assinaturas digitais
                <ArrowRight size={12} />
              </Button>
            </div>
          )}
          {pdfThreats.uris.length > 0 && (
            <div className="pt-1">
              <p className="text-[11px] font-medium text-muted-foreground mb-1">
                Links externos (/URI) encontrados ({pdfThreats.uris.length}):
              </p>
              <div className="flex flex-wrap gap-1">
                {pdfThreats.uris.slice(0, 8).map((u) => (
                  <span key={u} className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-background border truncate max-w-xs">
                    {u}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Polyglot / Embedded executables details */}
      {polyglot && polyglot.indicators.length > 0 && (
        <div className="rounded-lg border border-destructive/60 bg-destructive/5 p-3 space-y-2">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold">Indicadores Polyglot / Executáveis Embutidos</span>
            <Badge variant="destructive" className="text-[10px]">{polyglot.indicators.length}</Badge>
          </div>
          <div className="space-y-2">
            {polyglot.indicators.map((ind) => (
              <div key={ind.id} className="flex items-start justify-between gap-2 text-xs border-t border-border/40 pt-2 first:border-0 first:pt-0">
                <div>
                  <p className="font-medium text-foreground">{ind.label}</p>
                  <p className="text-muted-foreground">{ind.detail}</p>
                </div>
                {onJumpToHex && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-6 px-2 text-[11px] font-mono shrink-0"
                    onClick={() => onJumpToHex(ind.offset)}
                  >
                    0x{ind.offset.toString(16).toUpperCase()}
                  </Button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* High entropy regions */}
      {entropyRegions && entropyRegions.highEntropyRegions.length > 0 && (
        <div
          className={cn(
            "rounded-lg border p-3 space-y-2",
            entropyRegions.suspicious ? "border-yellow-500/60 bg-yellow-500/5" : "border-border",
          )}
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-sm font-semibold">
              Regiões de Alta Entropia (&gt; 7.5 bits/byte)
            </span>
            <Badge variant="outline" className="text-[10px]">
              {entropyRegions.highEntropyRegions.length} {entropyRegions.highEntropyRegions.length === 1 ? "região" : "regiões"} · pico {entropyRegions.maxWindowEntropy.toFixed(3)}
            </Badge>
          </div>
          <div className="space-y-1.5">
            {entropyRegions.highEntropyRegions.slice(0, 8).map((r, i) => (
              <div key={i} className="flex items-center justify-between gap-2 text-xs">
                <span className="font-mono text-muted-foreground">
                  0x{r.offsetStart.toString(16).toUpperCase()} – 0x{r.offsetEnd.toString(16).toUpperCase()} ({formatBytes(r.offsetEnd - r.offsetStart)}) ·{" "}
                  <span className="text-foreground font-semibold">{r.entropy.toFixed(3)}</span>
                </span>
                {onJumpToHex && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-6 px-2 text-[11px] gap-1"
                    onClick={() => onJumpToHex(r.offsetStart)}
                  >
                    Ver no Hex
                    <ArrowRight size={11} />
                  </Button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div>
        <p className="text-sm text-muted-foreground mb-2">Score de Privacidade</p>
        <div className="flex items-center gap-3">
          <div className="flex-1 h-2.5 rounded-full bg-muted overflow-hidden">
            <div
              className={cn(
                "h-full rounded-full transition-all",
                privacyScore >= 50 ? "bg-destructive" : privacyScore >= 20 ? "bg-yellow-500" : "bg-green-500",
              )}
              style={{ width: `${privacyScore}%` }}
            />
          </div>
          <PrivacyBadge score={privacyScore} />
        </div>
      </div>

      {imageAnalysis && (
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">Esteganografia (LSB nativo):</span>
          <Badge variant={imageAnalysis.steganography === "suspicious" ? "destructive" : "outline"} className="text-xs">
            {imageAnalysis.steganography === "unlikely"
              ? "Improvável"
              : imageAnalysis.steganography === "inconclusive"
                ? "Inconclusivo"
                : "Suspeito"}
          </Badge>
        </div>
      )}

      <Separator />

      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-medium tabular-nums">
            Indicadores ativos:{" "}
            <span className={activeFlags.length > 0 ? "text-destructive" : "text-emerald-600 dark:text-emerald-400"}>
              {activeFlags.length}
            </span>{" "}
            / {flags.length}
          </p>
        </div>

        {activeFlags.length > 0 ? (
          <div className="space-y-2">
            {activeFlags.map((flag) => (
              <FlagItem key={flag.id} flag={flag} />
            ))}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground rounded-lg border border-emerald-500/30 bg-emerald-500/[0.04] px-3 py-2.5">
            Nenhum indicador suspeito ativo nas {flags.length} verificações executadas.
          </p>
        )}

        {inactiveFlags.length > 0 && (
          <div className="pt-1">
            <button
              type="button"
              aria-expanded={showInactiveFlags}
              onClick={() => setShowInactiveFlags((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors rounded py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {showInactiveFlags ? <CaretDown size={13} /> : <CaretRight size={13} />}
              <span>
                {showInactiveFlags ? "Ocultar" : "Mostrar"} verificações sem alertas ({inactiveFlags.length})
              </span>
            </button>
            {showInactiveFlags && (
              <div className="space-y-2 mt-2">
                {inactiveFlags.map((flag) => (
                  <FlagItem key={flag.id} flag={flag} />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
