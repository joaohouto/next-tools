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
  label,
}: {
  onFiles: (files: File[]) => void;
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
      className={cn(
        "border-2 border-dashed rounded-2xl cursor-pointer transition-all flex flex-col items-center justify-center gap-3 py-10 px-8 select-none bg-muted/30",
        over ? "border-primary bg-primary/5" : "border-foreground/20 hover:border-foreground/40",
      )}
    >
      <div className="size-12 rounded-2xl bg-muted flex items-center justify-center">
        <FileText size={22} className={cn("text-muted-foreground", over && "text-primary")} />
      </div>
      <div className="text-center">
        <p className="text-sm font-medium">Arraste, clique ou cole um ou mais PDFs</p>
        <p className="text-xs text-muted-foreground mt-0.5 text-balance text-center">
          {label ?? "Mesclar · Dividir · Organizar · Comprimir · Converter · Remover em branco"}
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
        "flex flex-col items-start gap-2 p-3 border rounded-xl transition-all text-left w-full relative",
        disabled
          ? "opacity-40 cursor-not-allowed bg-muted/10"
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

// ─── main ─────────────────────────────────────────────────────────────────────

export default function PdfTool() {
  const [mode, setMode] = useState<Mode>("idle");
  const [items, setItems] = useState<MergeItem[]>([]);
  const [chainSource, setChainSource] = useState<ChainSource | null>(null);
  const addInputRef = useRef<HTMLInputElement>(null);
  const imgUrlsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const urls = imgUrlsRef.current;
    return () => {
      urls.forEach((u) => URL.revokeObjectURL(u));
      urls.clear();
    };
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

  const reset = useCallback(() => {
    setMode("idle");
    setItems([]);
    setChainSource(null);
  }, []);

  const backToChoosing = useCallback(() => {
    setMode((prev) => (prev === "idle" ? "idle" : "choosing"));
  }, []);

  const handleInitialDrop = useCallback(
    (files: File[]) => {
      const created = toMergeItems(files);
      if (!created.length) return;
      setItems(created);
      setChainSource(null);
      setMode("choosing");
      loadCovers(created);
    },
    [toMergeItems, loadCovers],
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

  const handleRemoveItem = useCallback((id: string) => {
    setItems((prev) => {
      const target = prev.find((i) => i.id === id);
      if (target && target.kind === "image" && target.thumbnail) {
        URL.revokeObjectURL(target.thumbnail);
        imgUrlsRef.current.delete(target.thumbnail);
      }
      const next = prev.filter((i) => i.id !== id);
      if (next.length === 0) {
        setMode("idle");
        setChainSource(null);
      }
      return next;
    });
  }, []);

  const handleUseResult = useCallback(
    (file: File, source: ChainSource) => {
      const created = toMergeItems([file]);
      setItems(created);
      setChainSource(source);
      setMode("choosing");
      loadCovers(created);
    },
    [toMergeItems, loadCovers],
  );

  const singleItem = items.length === 1 ? items[0] : null;
  const isSinglePdf = singleItem?.kind === "pdf";
  const singleFile = isSinglePdf ? singleItem.file : null;
  const singlePageCount = isSinglePdf ? (singleItem.pageCount ?? 0) : 0;

  const totalSize = items.reduce((s, i) => s + i.file.size, 0);
  const totalPages = items.reduce((s, i) => s + (i.pageCount ?? 0), 0);

  return (
    <div className={cn("p-8 w-full min-h-screen", mode === "idle" && "flex items-center justify-center")}>
      <div className={cn("w-full mx-auto", mode === "idle" ? "max-w-md" : "md:max-w-[680px]")}>
        {mode === "idle" && <DropZone onFiles={handleInitialDrop} />}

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
                    <p className="text-xs text-muted-foreground">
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
                      className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground border rounded-lg px-2.5 py-1.5 hover:border-foreground/40 transition-colors"
                    >
                      <Plus size={13} /> Adicionar
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveItem(items[0].id)}
                      title="Remover arquivo"
                      className="flex items-center justify-center h-7 w-7 text-muted-foreground hover:text-destructive border rounded-lg hover:border-destructive/40 transition-colors"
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
                        onClick={reset}
                        title="Remover todos"
                        className="flex items-center gap-1 text-xs text-muted-foreground hover:text-destructive border rounded-lg px-2 py-1.5 hover:border-destructive/40 transition-colors"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                  <div className="flex gap-2.5 overflow-x-auto pb-0.5 pt-1">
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
                    onClick={() => !disabled && setMode(actionMode)}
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
            file={singleFile}
            pageCount={singlePageCount}
            onBack={backToChoosing}
            onUseResult={handleUseResult}
          />
        )}

        {mode === "to-image" && singleFile && (
          <ToImageView file={singleFile} onBack={backToChoosing} />
        )}

        {mode === "organize" && singleFile && (
          <OrganizeView
            file={singleFile}
            pageCount={singlePageCount}
            onBack={backToChoosing}
            onUseResult={handleUseResult}
          />
        )}

        {mode === "compress" && singleFile && (
          <CompressView
            file={singleFile}
            pageCount={singlePageCount}
            onBack={backToChoosing}
            onUseResult={handleUseResult}
          />
        )}

        {mode === "remove-blank" && singleFile && (
          <RemoveBlankView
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
