"use client";

import { Warning as AlertTriangle } from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
import type { ForensicResult } from "../forensic-types";

export interface TimelineEntry {
  label: string;
  date: Date;
  source: "filesystem" | "exif" | "metadata";
  kind: "created" | "modified" | "other";
}

export function buildTimeline(result: ForensicResult): TimelineEntry[] {
  const entries: TimelineEntry[] = [];
  const push = (
    label: string,
    source: TimelineEntry["source"],
    kind: TimelineEntry["kind"],
    raw?: string | Date,
  ) => {
    if (!raw) return;
    const d = raw instanceof Date ? raw : new Date(raw);
    if (!isNaN(d.getTime())) entries.push({ label, date: d, source, kind });
  };

  push("Modificado (sistema de arquivos)", "filesystem", "modified", result.basic?.lastModified);
  push("Data original (EXIF)", "exif", "created", result.exif?.dateTimeOriginal);
  push("Data digitalização (EXIF)", "exif", "other", result.exif?.dateTimeDigitized);
  push("Data de modificação (EXIF)", "exif", "modified", result.exif?.dateTime);
  push("Criação do PDF", "metadata", "created", result.pdfMeta?.creationDate);
  push("Modificação do PDF", "metadata", "modified", result.pdfMeta?.modDate);
  if (result.pdfMeta?.signatures?.signatures) {
    for (const sig of result.pdfMeta.signatures.signatures) {
      const who = sig.signerCert?.subject.CN ?? sig.pdfName ?? `#${sig.index}`;
      const prefix = sig.kind === "doc_timestamp" ? `Carimbo de tempo #${sig.index}` : `Assinatura #${sig.index} (${who})`;
      if (sig.cmsSigningTime) {
        push(`${prefix} — CMS`, "metadata", "other", sig.cmsSigningTime);
      } else if (sig.pdfSigningTime) {
        push(`${prefix} — PDF /M`, "metadata", "other", sig.pdfSigningTime);
      }
      if (sig.timestamp?.genTime) {
        push(`${prefix} — Carimbo TSA`, "metadata", "other", sig.timestamp.genTime);
      }
    }
  }
  push("Criação do documento", "metadata", "created", result.officeMeta?.created);
  push("Modificação do documento", "metadata", "modified", result.officeMeta?.modified);
  push("Criação da mídia (MP4/MOV)", "metadata", "created", result.mediaMeta?.creationDate);

  return entries.sort((a, b) => a.date.getTime() - b.date.getTime());
}

function formatTimeRange(ms: number): string {
  const days = Math.floor(ms / 86_400_000);
  const hours = Math.floor((ms % 86_400_000) / 3_600_000);
  const mins = Math.floor((ms % 3_600_000) / 60_000);
  const years = Math.floor(days / 365);
  if (years > 0) return `${years} ano${years !== 1 ? "s" : ""} e ${days % 365} dia${days % 365 !== 1 ? "s" : ""}`;
  if (days > 0) return `${days} dia${days !== 1 ? "s" : ""} e ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}min`;
  return `${mins}min`;
}

function detectAnomalies(entries: TimelineEntry[]): string[] {
  const anomalies: string[] = [];
  const now = Date.now() + 86_400_000; // 1 day tolerance for timezones
  for (const e of entries) {
    if (e.date.getTime() > now) {
      anomalies.push(`"${e.label}" aponta para uma data no futuro (${e.date.toLocaleString("pt-BR")}).`);
    }
  }
  const created = entries.filter((e) => e.kind === "created");
  const modified = entries.filter((e) => e.kind === "modified");
  for (const c of created) {
    for (const m of modified) {
      if (m.source === c.source && m.date.getTime() + 60_000 < c.date.getTime()) {
        anomalies.push(`"${m.label}" é anterior a "${c.label}" — possível alteração manual de relógio ou metadados.`);
      }
    }
  }
  return anomalies;
}

const SOURCE_DOT: Record<TimelineEntry["source"], string> = {
  filesystem: "bg-blue-500",
  exif: "bg-purple-500",
  metadata: "bg-orange-500",
};
const SOURCE_TEXT: Record<TimelineEntry["source"], string> = {
  filesystem: "text-blue-500",
  exif: "text-purple-500",
  metadata: "text-orange-500",
};

export function TabTimeline({ result }: { result: ForensicResult }) {
  const entries = buildTimeline(result);
  if (entries.length === 0) {
    return <p className="text-muted-foreground text-sm py-4 text-center">Nenhuma data encontrada nos metadados.</p>;
  }

  const earliest = entries[0].date;
  const latest = entries[entries.length - 1].date;
  const range = latest.getTime() - earliest.getTime();
  const anomalies = detectAnomalies(entries);

  return (
    <div className="space-y-4">
      {/* Legend */}
      <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-blue-500 inline-block" />Sistema de arquivos
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-purple-500 inline-block" />EXIF
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-orange-500 inline-block" />Metadados
        </div>
      </div>

      {/* Anomalies */}
      {anomalies.length > 0 && (
        <div className="rounded-lg border border-amber-500/50 bg-amber-500/[0.04] p-3 space-y-1">
          <p className="text-xs font-semibold flex items-center gap-1.5 text-amber-800 dark:text-amber-300">
            <AlertTriangle size={14} />Anomalias temporais detectadas
          </p>
          <ul className="space-y-1 pl-4 list-disc text-xs text-muted-foreground">
            {anomalies.map((a, i) => (
              <li key={i}>{a}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Timeline */}
      <div className="relative">
        {entries.map((entry, idx) => (
          <div key={idx} className="flex items-start gap-3 pb-5 relative">
            {idx < entries.length - 1 && (
              <div className="absolute left-[6px] top-3.5 bottom-0 w-px bg-border" />
            )}
            <div
              className={cn(
                "w-3.5 h-3.5 rounded-full border-2 border-background mt-0.5 shrink-0 z-10",
                SOURCE_DOT[entry.source],
              )}
            />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium leading-none">{entry.label}</p>
              <p className={cn("text-xs mt-1 font-mono tabular-nums", SOURCE_TEXT[entry.source])}>
                {entry.date.toLocaleString("pt-BR")}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Range summary */}
      {entries.length >= 2 && range > 60_000 && (
        <div className="rounded-md border p-3 bg-muted/30 text-xs text-muted-foreground">
          Diferença entre data mais antiga e mais recente:{" "}
          <span className="font-mono font-semibold text-foreground">{formatTimeRange(range)}</span>
        </div>
      )}
    </div>
  );
}
