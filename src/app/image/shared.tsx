"use client";

import { useRef, useState, useEffect } from "react";
import { ArrowLeft, Images, Image as ImageIcon, Plus } from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
import { CHECKERBOARD } from "./types";

export function ImageDropZone({
  onFiles,
  compact = false,
  multiple = false,
  title,
  subtitle,
}: {
  onFiles: (files: File[]) => void;
  compact?: boolean;
  multiple?: boolean;
  title?: string;
  subtitle?: string;
}) {
  const [over, setOver] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  const onFilesRef = useRef(onFiles);
  onFilesRef.current = onFiles;

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const imgs: File[] = [];
      for (const item of Array.from(e.clipboardData?.items ?? [])) {
        if (item.kind === "file" && item.type.startsWith("image/")) {
          const f = item.getAsFile();
          if (f) imgs.push(f);
        }
      }
      if (imgs.length) onFilesRef.current(imgs);
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handle = (list: FileList | null) => {
    const files = Array.from(list ?? []).filter((f) => f.type.startsWith("image/"));
    if (files.length) onFiles(files);
  };

  if (compact) {
    return (
      <div
        role="button"
        tabIndex={0}
        aria-label="Adicionar mais imagens"
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); handle(e.dataTransfer.files); }}
        onClick={() => ref.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            ref.current?.click();
          }
        }}
        className={cn(
          "border-2 border-dashed rounded-2xl cursor-pointer transition-all flex items-center justify-center gap-2 py-3 px-4 select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
          over ? "border-primary bg-primary/5" : "border-foreground/20 hover:border-foreground/40 bg-muted/30",
        )}
      >
        <Plus size={15} className={cn("text-muted-foreground shrink-0", over && "text-primary")} />
        <p className="text-sm text-muted-foreground">Adicionar mais imagens</p>
        <input ref={ref} type="file" accept="image/*" multiple={multiple} className="hidden"
          onChange={(e) => handle(e.target.files)} />
      </div>
    );
  }

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={multiple ? "Selecionar ou arrastar imagens" : "Selecionar ou arrastar uma imagem"}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); handle(e.dataTransfer.files); }}
      onClick={() => ref.current?.click()}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          ref.current?.click();
        }
      }}
      className={cn(
        "border-2 border-dashed rounded-2xl cursor-pointer transition-all flex flex-col items-center justify-center gap-3 py-10 px-6 sm:px-8 select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        over ? "border-primary bg-primary/5" : "border-foreground/20 hover:border-foreground/40 bg-muted/30",
      )}
    >
      <div className="size-12 rounded-2xl bg-muted flex items-center justify-center">
        <Images size={22} className={cn("text-muted-foreground", over && "text-primary")} />
      </div>
      <div className="text-center">
        <p className="text-sm font-medium text-balance">
          {title ?? (multiple ? "Arraste, clique ou cole uma ou mais imagens" : "Arraste, clique ou cole uma imagem")}
        </p>
        <p className="text-xs text-muted-foreground mt-1 text-balance leading-relaxed">
          {subtitle ?? "Edição rápida, Comprimir, Converter, Mosaico, Remover fundo e Vetorizar"}
        </p>
      </div>
      <input ref={ref} type="file" accept="image/*" multiple={multiple} className="hidden"
        onChange={(e) => handle(e.target.files)} />
    </div>
  );
}

export function ActionCard({
  icon,
  title,
  desc,
  onClick,
  disabled = false,
  requirement,
}: {
  icon: React.ReactNode;
  title: string;
  desc: string;
  onClick: () => void;
  disabled?: boolean;
  requirement?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "flex flex-col items-start gap-2 p-3 border rounded-xl transition-all text-left w-full relative focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        disabled
          ? "opacity-45 cursor-not-allowed bg-muted/10"
          : "hover:border-primary hover:bg-primary/5 cursor-pointer",
      )}
    >
      <div className="flex items-center justify-between w-full gap-2">
        <div className={cn(disabled ? "text-muted-foreground" : "text-primary")}>{icon}</div>
        {disabled && requirement && (
          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
            {requirement}
          </span>
        )}
      </div>
      <div>
        <p className="text-sm font-medium leading-tight">{title}</p>
        <p className="text-xs text-muted-foreground mt-0.5 leading-tight">{desc}</p>
      </div>
    </button>
  );
}

export function BackBtn({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors w-fit rounded py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <ArrowLeft size={13} /> Voltar
    </button>
  );
}

export function BeforeAfter({
  original,
  result,
  resultLabel,
  originalLabel = "Original",
  checkerboard = false,
  children,
}: {
  original: HTMLImageElement;
  result?: string | null;
  resultLabel: string;
  originalLabel?: string;
  checkerboard?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <div className="grid md:grid-cols-2 gap-4">
      <div className="flex flex-col gap-2">
        <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{originalLabel}</span>
        <div className="rounded-xl overflow-hidden border bg-muted/30">
          <img src={original.src} alt="Original" className="w-full h-auto" />
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{resultLabel}</span>
        <div className="rounded-xl overflow-hidden border min-h-[200px] flex items-center justify-center"
          style={checkerboard ? CHECKERBOARD : undefined}>
          {result
            ? <img src={result} alt={resultLabel} className="w-full h-auto" />
            : children ?? <ImageIcon size={32} className="text-muted-foreground/20" />}
        </div>
      </div>
    </div>
  );
}

export function ControlsBar({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border bg-muted/20 p-4 flex flex-col gap-4">{children}</div>
  );
}
