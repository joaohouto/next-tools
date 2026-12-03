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
      toast.success("Hash copiado!");
    }
  };
  if (!value) return null;
  return (
    <div
      className={cn(
        "flex items-start gap-2 py-2 px-1.5 -mx-1.5 rounded border-b border-border/50 last:border-0 transition-colors",
        matched && "bg-green-500/10",
      )}
    >
      <span className="text-muted-foreground text-xs font-medium w-16 shrink-0 pt-0.5">{label}</span>
      <span className="text-xs font-mono break-all flex-1 select-all">{value}</span>
      {matched && (
        <Badge className="bg-green-600 text-white hover:bg-green-600 text-[10px] shrink-0">Match</Badge>
      )}
      <button onClick={copy} className="shrink-0 text-muted-foreground hover:text-foreground transition-colors mt-0.5" title="Copiar hash">
        <Copy size={13} />
      </button>
    </div>
  );
}

export function SectionTitle({ icon, children }: { icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 text-sm font-semibold mt-4 mb-2">
      {icon}
      <span>{children}</span>
    </div>
  );
}

const CORRUPTION_CONFIG: Record<CorruptionCheck["status"], { label: string; className: string }> = {
  ok:        { label: "Íntegro",         className: "bg-green-600 text-white hover:bg-green-600" },
  warning:   { label: "Aviso",           className: "bg-yellow-500 text-white hover:bg-yellow-500" },
  corrupted: { label: "Corrompido",      className: "" },
  unknown:   { label: "Não verificável", className: "border-muted-foreground text-muted-foreground" },
};

export function CorruptionBadge({ status }: { status: CorruptionCheck["status"] }) {
  const cfg = CORRUPTION_CONFIG[status];
  if (status === "corrupted") return <Badge variant="destructive">{cfg.label}</Badge>;
  return <Badge variant="outline" className={cfg.className}>{cfg.label}</Badge>;
}

const ZIPBOMB_CONFIG: Record<ZipBombCheck["severity"], { label: string; className: string }> = {
  ok:      { label: "Sem indícios",      className: "bg-green-600 text-white hover:bg-green-600" },
  warning: { label: "Suspeito",          className: "bg-yellow-500 text-white hover:bg-yellow-500" },
  danger:  { label: "Zip bomb provável", className: "" },
};

export function ZipBombBadge({ severity }: { severity: ZipBombCheck["severity"] }) {
  const cfg = ZIPBOMB_CONFIG[severity];
  if (severity === "danger") return <Badge variant="destructive">{cfg.label}</Badge>;
  return <Badge variant="outline" className={cfg.className}>{cfg.label}</Badge>;
}

export function PrivacyBadge({ score }: { score: number }) {
  if (score >= 50) return <Badge variant="destructive">Alto risco de privacidade ({score}/100)</Badge>;
  if (score >= 20) return <Badge className="bg-yellow-500 text-white hover:bg-yellow-500">Risco médio ({score}/100)</Badge>;
  return <Badge className="bg-green-600 text-white hover:bg-green-600">Baixo risco ({score}/100)</Badge>;
}

export function FlagItem({ flag }: { flag: ForensicFlag }) {
  const icons = {
    danger: <ShieldAlert size={15} className="text-destructive shrink-0" />,
    warning: <AlertTriangle size={15} className="text-yellow-500 shrink-0" />,
    info: <Info size={15} className="text-blue-400 shrink-0" />,
  };
  return (
    <div className={cn("flex items-start gap-2.5 rounded-lg p-2.5 border", flag.active ? "opacity-100" : "opacity-30")}>
      {flag.active ? icons[flag.severity] : <CheckCircle size={15} className="text-muted-foreground shrink-0" />}
      <div>
        <p className="text-sm font-medium leading-none mb-0.5">{flag.label}</p>
        <p className="text-xs text-muted-foreground">{flag.description}</p>
      </div>
    </div>
  );
}
