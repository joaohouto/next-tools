"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import {
  FileText,
  Scissors,
  FileImage,
  Stack as FileStack,
  SquaresFour as LayoutGrid,
  ArrowsIn as Minimize2,
  ArrowRight,
  Eraser,
  Plus,
  Trash as Trash2,
  X,
  LockSimple,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

import { type Mode, type MergeItem, type ChainSource } from "./types";
import { isPdf, isImage, fmt, ACCEPTED, getPdfCoverInfo } from "./utils";
import { MergeView } from "./views/merge";
import { SplitView } from "./views/split";
import { OrganizeView } from "./views/organize";
import { CompressView } from "./views/compress";
import { ToImageView } from "./views/to-image";
import { RemoveBlankView } from "./views/remove-blank";

// ─── shared small components ──────────────────────────────────────────────────

function DropZone({
  onFiles,
  title,
  label,
}: {
  onFiles: (files: File[]) => void;
  title?: string;
  label?: string;
}) {
  const [over, setOver] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  const onFilesRef = useRef(onFiles);
  onFilesRef.current = onFiles;

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const files = Array.from(e.clipboardData?.items ?? [])
        .filter((i) => i.kind === "file")
        .map((i) => i.getAsFile())
        .filter((f): f is File => f !== null && (isPdf(f) || isImage(f)));
      if (files.length) onFilesRef.current(files);
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, []);

  const handle = (list: FileList | null) => {
    const files = Array.from(list ?? []).filter((f) => isPdf(f) || isImage(f));
    if (files.length) onFiles(files);
  };

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label="Selecionar ou arrastar arquivos PDF"
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        handle(e.dataTransfer.files);
      }}
      onClick={() => ref.current?.click()}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          ref.current?.click();
        }
      }}
      className={cn(
        "border-2 border-dashed rounded-2xl cursor-pointer transition-all flex flex-col items-center justify-center gap-3 py-10 px-6 sm:px-8 select-none bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        over ? "border-primary bg-primary/5" : "border-foreground/20 hover:border-foreground/40",
      )}
    >
      <div className="size-12 rounded-2xl bg-muted flex items-center justify-center">
        <FileText size={22} className={cn("text-muted-foreground", over && "text-primary")} />
      </div>
      <div className="text-center">
        <p className="text-sm font-medium text-balance">
          {title ?? "Arraste, clique ou cole um ou mais PDFs"}
        </p>
        <p className="text-xs text-muted-foreground mt-1 text-balance leading-relaxed">
          {label ?? "Mesclar, Dividir, Organizar, Comprimir, Converter e Remover em branco"}
        </p>
      </div>
      <input
        ref={ref}
        type="file"
        accept={ACCEPTED}
        multiple
        className="hidden"
        onChange={(e) => {
          handle(e.target.files);
          e.target.value = "";
        }}
      />
    </div>
  );
}

function ActionCard({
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

interface PdfActionDef {
  mode: Exclude<Mode, "idle" | "choosing">;
  icon: React.ReactNode;
  title: string;
  desc: string;
  singlePdfOnly?: boolean;
}

const PDF_ACTIONS: PdfActionDef[] = [
  { mode: "merge",        icon: <FileStack size={20} />,  title: "Mesclar",           desc: "Combine PDFs ou imagens em um só" },
  { mode: "split",        icon: <Scissors size={20} />,   title: "Dividir",           desc: "Extraia ou separe páginas",                    singlePdfOnly: true },
  { mode: "organize",     icon: <LayoutGrid size={20} />, title: "Organizar",         desc: "Reordene, exclua e gire páginas",              singlePdfOnly: true },
  { mode: "compress",     icon: <Minimize2 size={20} />,  title: "Comprimir",         desc: "Reduza o tamanho do arquivo",                  singlePdfOnly: true },
  { mode: "to-image",     icon: <FileImage size={20} />,  title: "Para imagem",       desc: "Converta cada página em PNG",                  singlePdfOnly: true },
  { mode: "remove-blank", icon: <Eraser size={20} />,     title: "Remover em branco", desc: "Detecta e remove páginas vazias",              singlePdfOnly: true },
];

type ActivePdfTool = Exclude<Mode, "idle" | "choosing">;

const PDF_TOOL_META: Record<ActivePdfTool, { label: string; multi?: boolean }> = {
  merge:          { label: "Mesclar", multi: true },
  split:          { label: "Dividir" },
  organize:       { label: "Organizar" },
  compress:       { label: "Comprimir" },
  "to-image":     { label: "Para imagem" },
  "remove-blank": { label: "Remover em branco" },
};

function parsePdfToolFromUrl(): ActivePdfTool | null {
  if (typeof window === "undefined") return null;
  const t = new URLSearchParams(window.location.search).get("tool");
  if (t && t in PDF_TOOL_META) return t as ActivePdfTool;
  return null;
}

function buildPdfToolUrl(tool: ActivePdfTool | null): string {
  if (typeof window === "undefined") return "/pdf";
  const url = new URL(window.location.href);
  if (tool) url.searchParams.set("tool", tool);
  else url.searchParams.delete("tool");
  return `${url.pathname}${url.search}${url.hash}`;
}

// ─── main ─────────────────────────────────────────────────────────────────────

export default function PdfTool() {
  const [mode, setMode] = useState<Mode>("idle");
  const [preferredTool, setPreferredTool] = useState<ActivePdfTool | null>(null);
  const [items, setItems] = useState<MergeItem[]>([]);
  const [sessionKey, setSessionKey] = useState(0);
  const [draggingFile, setDraggingFile] = useState(false);
  const [chainSource, setChainSource] = useState<ChainSource | null>(null);
  const addInputRef = useRef<HTMLInputElement>(null);
  const imgUrlsRef = useRef<Set<string>>(new Set());
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const dragDepthRef = useRef(0);

  useEffect(() => {
    const t = parsePdfToolFromUrl();
    if (t) setPreferredTool(t);
  }, []);

  useEffect(() => {
    const urls = imgUrlsRef.current;
    return () => {
      urls.forEach((u) => URL.revokeObjectURL(u));
      urls.clear();
    };
  }, []);

  const pushHistory = useCallback((step: "choosing" | "tool", tool: ActivePdfTool | null) => {
    if (typeof window === "undefined") return;
    window.history.pushState({ pdfStep: step, tool }, "", buildPdfToolUrl(tool));
  }, []);

  const loadCovers = useCallback((newItems: MergeItem[]) => {
    for (const item of newItems) {
      if (item.kind !== "pdf") continue;
      getPdfCoverInfo(item.file, 180)
        .then(({ thumbnail, pageCount }) => {
          setItems((prev) =>
            prev.map((it) => (it.id === item.id ? { ...it, thumbnail, pageCount } : it)),
          );
        })
        .catch(() => {
          toast.error(`Não foi possível ler "${item.file.name}".`);
        });
    }
  }, []);

  const toMergeItems = useCallback((files: File[]): MergeItem[] => {
    return files
      .filter((f) => isPdf(f) || isImage(f))
      .map((file) => {
        const id = `${file.name}-${Date.now()}-${Math.random()}`;
        if (isPdf(file)) {
          return { id, file, kind: "pdf" as const, pageCount: undefined, thumbnail: null };
        }
        const thumbnail = URL.createObjectURL(file);
        imgUrlsRef.current.add(thumbnail);
        return { id, file, kind: "image" as const, pageCount: 1, thumbnail };
      });
  }, []);

  const reset = useCallback((syncUrl = true) => {
    setMode("idle");
    setItems([]);
    setChainSource(null);
    if (syncUrl && typeof window !== "undefined") {
      window.history.replaceState({ pdfStep: "idle", tool: null }, "", buildPdfToolUrl(null));
      setPreferredTool(null);
    }
  }, []);

  const backToChoosing = useCallback(() => {
    const curr = modeRef.current;
    if (curr === "idle") return;
    if (curr !== "choosing" && itemsRef.current.length > 0) {
      if (window.history.state?.pdfStep === "tool") {
        window.history.back();
        return;
      }
      setMode("choosing");
      window.history.replaceState({ pdfStep: "choosing", tool: null }, "", buildPdfToolUrl(null));
      return;
    }
    if (curr === "choosing") {
      if (window.history.state?.pdfStep === "choosing") {
        window.history.back();
        return;
      }
      reset(true);
    }
  }, [reset]);

  // Browser / mouse Back button support
  useEffect(() => {
    const onPopState = (e: PopStateEvent) => {
      const state = e.state as { pdfStep?: string; tool?: ActivePdfTool | null } | null;
      const urlTool = parsePdfToolFromUrl();

      if (itemsRef.current.length === 0) {
        setMode("idle");
        setPreferredTool(urlTool);
        return;
      }
      if (state?.pdfStep === "tool" && state.tool && state.tool in PDF_TOOL_META) {
        setMode(state.tool);
        return;
      }
      if (state?.pdfStep === "choosing") {
        setMode("choosing");
        return;
      }
      if (urlTool) {
        setMode(urlTool);
        return;
      }
      setMode("idle");
      setItems([]);
      setChainSource(null);
      setPreferredTool(null);
    };

    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  // Keyboard Escape -> step back or clear loaded PDFs
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      if (modeRef.current === "idle") return;
      const target = e.target as HTMLElement | null;
      if (
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.isContentEditable ||
        document.querySelector('[role="dialog"], [role="alertdialog"]')
      ) {
        return;
      }
      e.preventDefault();
      backToChoosing();
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [backToChoosing]);

  const handleInitialDrop = useCallback(
    (files: File[]) => {
      const created = toMergeItems(files);
      if (!created.length) return;
      setItems(created);
      setChainSource(null);
      setSessionKey((k) => k + 1);
      loadCovers(created);

      if (preferredTool) {
        const meta = PDF_TOOL_META[preferredTool];
        if (!meta.multi) {
          const firstPdf = created.find((c) => c.kind === "pdf");
          if (firstPdf) {
            setItems([firstPdf]);
            setMode(preferredTool);
            pushHistory("tool", preferredTool);
            return;
          }
          toast.info(`${meta.label} requer um arquivo PDF.`);
        } else {
          setMode(preferredTool);
          pushHistory("tool", preferredTool);
          return;
        }
      }
      setMode("choosing");
      pushHistory("choosing", null);
    },
    [toMergeItems, loadCovers, preferredTool, pushHistory],
  );

  const handleAddFiles = useCallback(
    (files: File[]) => {
      const created = toMergeItems(files);
      if (!created.length) return;
      setItems((prev) => [...prev, ...created]);
      setChainSource(null);
      loadCovers(created);
    },
    [toMergeItems, loadCovers],
  );

  const handleIncomingInActiveMode = useCallback(
    (incoming: File[]) => {
      const valid = incoming.filter((f) => isPdf(f) || isImage(f));
      if (!valid.length) return;
      const curr = modeRef.current;
      if (curr === "idle") {
        handleInitialDrop(valid);
        return;
      }
      if (curr === "choosing" || PDF_TOOL_META[curr]?.multi) {
        const created = toMergeItems(valid);
        if (!created.length) return;
        setItems((prev) => [...prev, ...created]);
        setChainSource(null);
        loadCovers(created);
        toast.success(
          created.length === 1
            ? `Arquivo adicionado: ${created[0].file.name}`
            : `${created.length} arquivos adicionados`,
        );
        return;
      }
      // Single-PDF tool -> replace active PDF & reset tool state
      const firstPdf = valid.find((f) => isPdf(f));
      if (!firstPdf) {
        toast.error(`${PDF_TOOL_META[curr].label} aceita apenas arquivos PDF.`);
        return;
      }
      const created = toMergeItems([firstPdf]);
      setItems(created);
      setChainSource(null);
      setSessionKey((k) => k + 1);
      loadCovers(created);
      toast.success(`Novo PDF carregado em ${PDF_TOOL_META[curr].label}`);
    },
    [handleInitialDrop, toMergeItems, loadCovers],
  );

  // Global Ctrl+V paste while inside choosing or any open tool
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (modeRef.current === "idle") return;
      const pasted = Array.from(e.clipboardData?.items ?? [])
        .filter((i) => i.kind === "file")
        .map((i) => i.getAsFile())
        .filter((f): f is File => f !== null && (isPdf(f) || isImage(f)));
      if (!pasted.length) return;
      e.preventDefault();
      handleIncomingInActiveMode(pasted);
    };

    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [handleIncomingInActiveMode]);

  // Global file drag & drop while inside choosing or any open tool
  useEffect(() => {
    const hasFiles = (e: DragEvent) =>
      Array.from(e.dataTransfer?.types ?? []).includes("Files");

    const onDragEnter = (e: DragEvent) => {
      if (modeRef.current === "idle" || !hasFiles(e)) return;
      e.preventDefault();
      dragDepthRef.current += 1;
      setDraggingFile(true);
    };
    const onDragOver = (e: DragEvent) => {
      if (modeRef.current === "idle" || !hasFiles(e)) return;
      e.preventDefault();
    };
    const onDragLeave = (e: DragEvent) => {
      if (modeRef.current === "idle" || !hasFiles(e)) return;
      dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
      if (dragDepthRef.current === 0) setDraggingFile(false);
    };
    const onDrop = (e: DragEvent) => {
      if (modeRef.current === "idle" || !hasFiles(e)) return;
      e.preventDefault();
      dragDepthRef.current = 0;
      setDraggingFile(false);
      const dropped = Array.from(e.dataTransfer?.files ?? []);
      if (dropped.length) handleIncomingInActiveMode(dropped);
    };

    window.addEventListener("dragenter", onDragEnter);
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("dragleave", onDragLeave);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("dragenter", onDragEnter);
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("dragleave", onDragLeave);
      window.removeEventListener("drop", onDrop);
    };
  }, [handleIncomingInActiveMode]);

  const handleRemoveItem = useCallback(
    (id: string) => {
      setItems((prev) => {
        const target = prev.find((i) => i.id === id);
        if (target && target.kind === "image" && target.thumbnail) {
          URL.revokeObjectURL(target.thumbnail);
          imgUrlsRef.current.delete(target.thumbnail);
        }
        const next = prev.filter((i) => i.id !== id);
        if (next.length === 0) {
          reset(true);
        }
        return next;
      });
    },
    [reset],
  );

  const handleUseResult = useCallback(
    (file: File, source: ChainSource) => {
      const created = toMergeItems([file]);
      setItems(created);
      setChainSource(source);
      setMode("choosing");
      pushHistory("choosing", null);
      loadCovers(created);
    },
    [toMergeItems, loadCovers, pushHistory],
  );

  const openTool = useCallback(
    (actionMode: ActivePdfTool) => {
      setMode(actionMode);
      pushHistory("tool", actionMode);
    },
    [pushHistory],
  );

  const singleItem = items.length === 1 ? items[0] : null;
  const isSinglePdf = singleItem?.kind === "pdf";
  const singleFile = isSinglePdf ? singleItem.file : null;
  const singlePageCount = isSinglePdf ? (singleItem.pageCount ?? 0) : 0;

  const totalSize = items.reduce((s, i) => s + i.file.size, 0);
  const totalPages = items.reduce((s, i) => s + (i.pageCount ?? 0), 0);

  const activeMeta = mode !== "idle" && mode !== "choosing" ? PDF_TOOL_META[mode] : null;
  const preferredMeta = preferredTool ? PDF_TOOL_META[preferredTool] : null;

  return (
    <div className={cn("px-4 sm:px-8 pt-6 sm:pt-8 pb-24 w-full min-h-screen", mode === "idle" && "flex items-center justify-center")}>
      {/* Global drag & drop overlay when a tool or chooser is already open */}
      {draggingFile && mode !== "idle" && (
        <div className="fixed inset-0 z-50 bg-background/65 dark:bg-black/55 backdrop-blur-md flex items-center justify-center p-6 pointer-events-none animate-in fade-in-0 duration-150">
          <div className="liquid-glass-surface w-full max-w-sm rounded-2xl p-2 shadow-xl">
            <div className="rounded-xl border-2 border-dashed border-foreground/25 py-10 px-6 flex flex-col items-center gap-3 text-center">
              <div className="size-11 rounded-xl bg-muted/80 text-foreground flex items-center justify-center">
                {activeMeta && !activeMeta.multi ? <FileText size={20} /> : <Plus size={20} />}
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium text-balance">
                  {activeMeta && !activeMeta.multi
                    ? `Solte para abrir em ${activeMeta.label}`
                    : "Solte para adicionar arquivos"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {activeMeta && !activeMeta.multi
                    ? "Substitui o PDF atual nesta ferramenta"
                    : "Adiciona ao lote atual"}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className={cn("w-full mx-auto", mode === "idle" ? "max-w-md" : "md:max-w-[680px]")}>
        {mode === "idle" && (
          <div className="flex flex-col gap-4">
            <DropZone
              onFiles={handleInitialDrop}
              title={
                preferredMeta
                  ? `Arraste, clique ou cole para ${preferredMeta.label}`
                  : undefined
              }
              label={
                preferredMeta
                  ? `O arquivo abrirá direto em ${preferredMeta.label}`
                  : undefined
              }
            />
            <p className="text-xs text-muted-foreground text-center leading-relaxed text-balance px-2">
              <LockSimple size={12} className="inline-block mr-1.5 -mt-0.5 align-middle" />
              Processamento 100% local — seus PDFs não saem do navegador.
            </p>
          </div>
        )}

        {mode === "choosing" && items.length > 0 && (
          <div className="flex flex-col gap-4">
            {chainSource && (
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground px-1">
                <ArrowRight size={12} />
                resultado de: <span className="font-medium text-foreground">{chainSource.toolLabel}</span>
                {chainSource.originalName && (
                  <span className="truncate max-w-[200px] opacity-70">({chainSource.originalName})</span>
                )}
              </div>
            )}

            <div className="p-3.5 border rounded-xl bg-muted/30 flex flex-col gap-3">
              {items.length === 1 ? (
                <div className="flex items-center gap-3">
                  {items[0].thumbnail ? (
                    <img
                      src={items[0].thumbnail}
                      alt={items[0].file.name}
                      className="h-16 w-12 object-cover rounded-lg border bg-white shrink-0"
                    />
                  ) : (
                    <div className="h-16 w-12 rounded-lg border bg-muted animate-pulse shrink-0 flex items-center justify-center">
                      <FileText size={16} className="text-muted-foreground/50" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium truncate">{items[0].file.name}</p>
                    <p className="text-xs text-muted-foreground tabular-nums">
                      {fmt(items[0].file.size)}
                      {items[0].pageCount !== undefined && (
                        <> · {items[0].pageCount} página{items[0].pageCount !== 1 ? "s" : ""}</>
                      )}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => addInputRef.current?.click()}
                      className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground border rounded-lg px-2.5 py-1.5 hover:border-foreground/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors"
                    >
                      <Plus size={13} /> Adicionar
                    </button>
                    <button
                      type="button"
                      aria-label="Remover arquivo"
                      onClick={() => handleRemoveItem(items[0].id)}
                      title="Remover arquivo"
                      className="flex items-center justify-center h-7 w-7 text-muted-foreground hover:text-destructive border rounded-lg hover:border-destructive/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium">{items.length} arquivos selecionados</p>
                      <p className="text-xs text-muted-foreground">
                        Total: {fmt(totalSize)}
                        {totalPages > 0 && <> · {totalPages} página{totalPages !== 1 ? "s" : ""}</>}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => addInputRef.current?.click()}
                        className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground border rounded-lg px-2.5 py-1.5 hover:border-foreground/40 transition-colors"
                      >
                        <Plus size={13} /> Adicionar
                      </button>
                      <button
                        type="button"
                        aria-label="Remover todos os arquivos"
                        onClick={() => reset(true)}
                        title="Remover todos"
                        className="flex items-center gap-1 text-xs text-muted-foreground hover:text-destructive border rounded-lg px-2 py-1.5 hover:border-destructive/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                  <div className="flex gap-2.5 overflow-x-auto pt-2 pr-2 pb-1">
                    {items.map((item) => (
                      <div key={item.id} className="relative group shrink-0 flex flex-col items-center gap-1 w-14">
                        {item.thumbnail ? (
                          <img
                            src={item.thumbnail}
                            alt={item.file.name}
                            title={item.file.name}
                            className="h-16 w-12 object-cover rounded-lg border bg-white"
                          />
                        ) : (
                          <div className="h-16 w-12 rounded-lg border bg-muted animate-pulse flex items-center justify-center">
                            <FileText size={14} className="text-muted-foreground/50" />
                          </div>
                        )}
                        <span className="text-[10px] text-muted-foreground truncate w-full text-center">
                          {item.pageCount !== undefined ? `${item.pageCount}p` : "…"}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(item.id)}
                          title="Remover arquivo"
                          className="absolute -top-1.5 right-0 size-4 rounded-full bg-zinc-900 text-white border border-white/20 flex items-center justify-center opacity-80 group-hover:opacity-100 hover:bg-destructive transition-all"
                        >
                          <X size={10} />
                        </button>
                      </div>
                    ))}
                  </div>
                </>
              )}
              <input
                ref={addInputRef}
                type="file"
                accept={ACCEPTED}
                multiple
                className="hidden"
                onChange={(e) => {
                  const files = Array.from(e.target.files ?? []);
                  if (files.length) handleAddFiles(files);
                  e.target.value = "";
                }}
              />
            </div>

            <p className="text-xs text-muted-foreground">O que deseja fazer?</p>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {PDF_ACTIONS.map(({ mode: actionMode, icon, title, desc, singlePdfOnly }) => {
                const disabled = !!singlePdfOnly && !isSinglePdf;
                return (
                  <ActionCard
                    key={actionMode}
                    icon={icon}
                    title={title}
                    desc={desc}
                    disabled={disabled}
                    requirement={disabled ? "1 PDF" : undefined}
                    onClick={() => !disabled && openTool(actionMode)}
                  />
                );
              })}
            </div>
          </div>
        )}

        {mode === "merge" && (
          <MergeView initial={items} onBack={backToChoosing} onUseResult={handleUseResult} />
        )}

        {mode === "split" && singleFile && (
          <SplitView
            key={sessionKey}
            file={singleFile}
            pageCount={singlePageCount}
            onBack={backToChoosing}
            onUseResult={handleUseResult}
          />
        )}

        {mode === "to-image" && singleFile && (
          <ToImageView key={sessionKey} file={singleFile} onBack={backToChoosing} />
        )}

        {mode === "organize" && singleFile && (
          <OrganizeView
            key={sessionKey}
            file={singleFile}
            pageCount={singlePageCount}
            onBack={backToChoosing}
            onUseResult={handleUseResult}
          />
        )}

        {mode === "compress" && singleFile && (
          <CompressView
            key={sessionKey}
            file={singleFile}
            pageCount={singlePageCount}
            onBack={backToChoosing}
            onUseResult={handleUseResult}
          />
        )}

        {mode === "remove-blank" && singleFile && (
          <RemoveBlankView
            key={sessionKey}
            file={singleFile}
            pageCount={singlePageCount}
            onBack={backToChoosing}
            onUseResult={handleUseResult}
          />
        )}
      </div>
    </div>
  );
}
