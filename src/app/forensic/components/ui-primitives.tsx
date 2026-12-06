"use client";

import { useState, useEffect } from "react";
import {
  ShieldWarning as ShieldAlert,
  Warning as AlertTriangle,
  CheckCircle,
  Info,
  Copy,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { ForensicFlag, CorruptionCheck, ZipBombCheck } from "../forensic-types";

export function isImage(file: File) {
  return file.type.startsWith("image/") || /\.(jpe?g|png|webp|tiff?|heic|avif|gif|bmp)$/i.test(file.name);
}

export function isJpeg(file: File) {
  return file.type === "image/jpeg" || /\.jpe?g$/i.test(file.name);
}

export function isPdf(file: File) {
  return file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
}

export function isOffice(file: File) {
  return /\.(docx|xlsx|pptx|docm|xlsm|pptm|odt|ods|odp)$/i.test(file.name);
}

export function isOoxml(file: File) {
  return /\.(docx|xlsx|pptx)$/i.test(file.name);
}

export function isMedia(file: File) {
  return (
    file.type.startsWith("audio/") ||
    file.type.startsWith("video/") ||
    /\.(mp3|flac|ogg|wav|m4a|aac|mp4|mov|avi|mkv|webm)$/i.test(file.name)
  );
}

export function isZip(file: File) {
  return file.type === "application/zip" || /\.zip$/i.test(file.name);
}

export function useObjectURL(file: File | undefined): string | undefined {
  const [url, setUrl] = useState<string | undefined>();
  useEffect(() => {
    if (!file) {
      setUrl(undefined);
      return;
    }
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => {
      URL.revokeObjectURL(u);
    };
  }, [file]);
  return url;
}

export function Row({ label, value }: { label: string; value?: string | number | null }) {
  if (value === undefined || value === null || value === "") return null;
  return (
    <div className="flex flex-col sm:flex-row sm:items-start gap-1 py-2 border-b border-border/50 last:border-0">
      <span className="text-muted-foreground text-xs font-medium w-44 shrink-0 pt-0.5">{label}</span>
      <span className="text-sm break-all">{String(value)}</span>
    </div>
  );
}

export function HashRow({ label, value, matched }: { label: string; value?: string; matched?: boolean }) {
  const copy = () => {
    if (value) {
      navigator.clipboard.writeText(value);
      toast.success(`${label} copiado!`);
    }
  };
  if (!value) return null;
  return (
    <div
      className={cn(
        "flex items-start gap-2 py-2 px-1.5 -mx-1.5 rounded border-b border-border/50 last:border-0 transition-colors",
        matched && "bg-emerald-500/10",
      )}
    >
      <span className="text-muted-foreground text-xs font-medium w-16 shrink-0 pt-0.5">{label}</span>
      <span className="text-xs font-mono tabular-nums break-all flex-1 select-all">{value}</span>
      {matched && (
        <Badge
          variant="outline"
          className="border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] shrink-0"
        >
          Match
        </Badge>
      )}
      <button
        type="button"
        onClick={copy}
        aria-label={`Copiar ${label}`}
        className="shrink-0 p-1 -m-1 rounded text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors mt-0.5"
        title={`Copiar ${label}`}
      >
        <Copy size={13} />
      </button>
    </div>
  );
}

export function SectionTitle({ icon, children }: { icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 text-sm font-semibold mt-5 first:mt-0 mb-2">
      {icon}
      <span>{children}</span>
    </div>
  );
}

const CORRUPTION_CONFIG: Record<CorruptionCheck["status"], { label: string; className: string }> = {
  ok:        { label: "Íntegro",         className: "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" },
  warning:   { label: "Aviso",           className: "border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-300" },
  corrupted: { label: "Corrompido",      className: "" },
  unknown:   { label: "Não verificável", className: "border-border text-muted-foreground" },
};

export function CorruptionBadge({ status }: { status: CorruptionCheck["status"] }) {
  const cfg = CORRUPTION_CONFIG[status];
  if (status === "corrupted") return <Badge variant="destructive">{cfg.label}</Badge>;
  return <Badge variant="outline" className={cfg.className}>{cfg.label}</Badge>;
}

const ZIPBOMB_CONFIG: Record<ZipBombCheck["severity"], { label: string; className: string }> = {
  ok:      { label: "Sem indícios",      className: "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" },
  warning: { label: "Suspeito",          className: "border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-300" },
  danger:  { label: "Zip bomb provável", className: "" },
};

export function ZipBombBadge({ severity }: { severity: ZipBombCheck["severity"] }) {
  const cfg = ZIPBOMB_CONFIG[severity];
  if (severity === "danger") return <Badge variant="destructive">{cfg.label}</Badge>;
  return <Badge variant="outline" className={cfg.className}>{cfg.label}</Badge>;
}

export function PrivacyBadge({ score }: { score: number }) {
  if (score >= 50) {
    return (
      <Badge variant="destructive" className="tabular-nums">
        Alto risco ({score}/100)
      </Badge>
    );
  }
  if (score >= 20) {
    return (
      <Badge
        variant="outline"
        className="border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-300 tabular-nums"
      >
        Risco médio ({score}/100)
      </Badge>
    );
  }
  return (
    <Badge
      variant="outline"
      className="border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 tabular-nums"
    >
      Baixo risco ({score}/100)
    </Badge>
  );
}

export function FlagItem({ flag }: { flag: ForensicFlag }) {
  const icons = {
    danger: <ShieldAlert size={15} className="text-destructive shrink-0 mt-0.5" />,
    warning: <AlertTriangle size={15} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />,
    info: <Info size={15} className="text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />,
  };
  return (
    <div
      className={cn(
        "flex items-start gap-2.5 rounded-lg p-2.5 border transition-colors",
        flag.active
          ? flag.severity === "danger"
            ? "border-destructive/40 bg-destructive/5"
            : flag.severity === "warning"
              ? "border-amber-500/40 bg-amber-500/5"
              : "border-border bg-muted/20"
          : "border-border/50 bg-transparent text-muted-foreground",
      )}
    >
      {flag.active ? icons[flag.severity] : <CheckCircle size={15} className="text-muted-foreground/70 shrink-0 mt-0.5" />}
      <div className="min-w-0">
        <p className={cn("text-sm font-medium leading-snug mb-0.5", !flag.active && "text-muted-foreground")}>
          {flag.label}
        </p>
        <p className="text-xs text-muted-foreground leading-relaxed">{flag.description}</p>
      </div>
    </div>
  );
}
