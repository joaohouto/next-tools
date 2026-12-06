"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { Images, LockSimple, Plus } from "@phosphor-icons/react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { type ImageMode } from "./types";
import { ImageDropZone } from "./shared";
import { ChoosingView } from "./views/choosing";
import { EditView } from "./views/edit";
import { CompressView } from "./views/compress";
import { ResizeView } from "./views/resize";
import { ConvertView } from "./views/convert";
import { RemoveBgView } from "./views/remove-bg";
import { RemoveColorView } from "./views/remove-color";
import { VectorizeView } from "./views/vectorize";
import { PaletteView } from "./views/palette";
import MosaicClient from "../mosaic/client";

type ActiveImageTool = Exclude<ImageMode, "idle" | "choosing">;

const IMAGE_TOOL_META: Record<ActiveImageTool, { label: string; multi?: boolean }> = {
  edit:           { label: "Edição Rápida" },
  compress:       { label: "Comprimir", multi: true },
  resize:         { label: "Redimensionar" },
  convert:        { label: "Converter", multi: true },
  mosaic:         { label: "Mosaico", multi: true },
  "remove-bg":    { label: "Remover Fundo", multi: true },
  "remove-color": { label: "Remover Cor" },
  vectorize:      { label: "Vetorizar" },
  palette:        { label: "Paleta" },
};

function parseToolFromUrl(): ActiveImageTool | null {
  if (typeof window === "undefined") return null;
  const t = new URLSearchParams(window.location.search).get("tool");
  if (t && t in IMAGE_TOOL_META) return t as ActiveImageTool;
  return null;
}

function buildToolUrl(tool: ActiveImageTool | null): string {
  if (typeof window === "undefined") return "/image";
  const url = new URL(window.location.href);
  if (tool) url.searchParams.set("tool", tool);
  else url.searchParams.delete("tool");
  return `${url.pathname}${url.search}${url.hash}`;
}

export default function ImageTool() {
  const [mode, setMode] = useState<ImageMode>("idle");
  const [preferredTool, setPreferredTool] = useState<ActiveImageTool | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [sessionKey, setSessionKey] = useState(0);
  const [draggingFile, setDraggingFile] = useState(false);

  const modeRef = useRef(mode);
  modeRef.current = mode;
  const filesRef = useRef(files);
  filesRef.current = files;
  const dragDepthRef = useRef(0);

  // Read initial ?tool=... on mount (deep link support)
  useEffect(() => {
    const t = parseToolFromUrl();
    if (t) setPreferredTool(t);
  }, []);

  const pushHistory = useCallback((step: "choosing" | "tool", tool: ActiveImageTool | null) => {
    if (typeof window === "undefined") return;
    window.history.pushState({ imageStep: step, tool }, "", buildToolUrl(tool));
  }, []);

  const reset = useCallback((syncUrl = true) => {
    setMode("idle");
    setFiles([]);
    if (syncUrl && typeof window !== "undefined") {
      window.history.replaceState({ imageStep: "idle", tool: null }, "", buildToolUrl(null));
      setPreferredTool(null);
    }
  }, []);

  const goBack = useCallback(() => {
    const curr = modeRef.current;
    if (curr === "idle") return;
    if (curr !== "choosing" && filesRef.current.length >= 1) {
      if (window.history.state?.imageStep === "tool") {
        window.history.back();
        return;
      }
      setMode("choosing");
      window.history.replaceState({ imageStep: "choosing", tool: null }, "", buildToolUrl(null));
      return;
    }
    if (curr === "choosing") {
      if (window.history.state?.imageStep === "choosing") {
        window.history.back();
        return;
      }
      reset(true);
    }
  }, [reset]);

  // Browser / mouse Back button support
  useEffect(() => {
    const onPopState = (e: PopStateEvent) => {
      const state = e.state as { imageStep?: string; tool?: ActiveImageTool | null } | null;
      const urlTool = parseToolFromUrl();

      if (filesRef.current.length === 0) {
        setMode("idle");
        setPreferredTool(urlTool);
        return;
      }

      if (state?.imageStep === "tool" && state.tool && state.tool in IMAGE_TOOL_META) {
        setMode(state.tool);
        return;
      }
      if (state?.imageStep === "choosing") {
        setMode("choosing");
        return;
      }
      if (urlTool) {
        setMode(urlTool);
        return;
      }
      // Reached initial idle entry -> clear loaded images
      setMode("idle");
      setFiles([]);
      setPreferredTool(null);
    };

    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  // Keyboard Escape -> step back or clear loaded images (EditView handles Escape locally)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      if (modeRef.current === "idle" || modeRef.current === "edit") return;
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
      goBack();
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [goBack]);

  const handleDrop = useCallback(
    (dropped: File[]) => {
      const imgs = dropped.filter((f) => f.type.startsWith("image/"));
      if (!imgs.length) return;
      setFiles(imgs);
      setSessionKey((k) => k + 1);
      if (preferredTool) {
        const meta = IMAGE_TOOL_META[preferredTool];
        if (preferredTool === "mosaic" && imgs.length < 2) {
          setMode("choosing");
          pushHistory("choosing", null);
          toast.info("Mosaico precisa de pelo menos 2 imagens.");
        } else {
          setMode(preferredTool);
          pushHistory("tool", preferredTool);
          if (!meta.multi && imgs.length > 1) {
            toast.info(`Usando "${imgs[0].name}" em ${meta.label}.`);
          }
        }
      } else {
        setMode("choosing");
        pushHistory("choosing", null);
      }
    },
    [preferredTool, pushHistory],
  );

  const handleAddFiles = useCallback((added: File[]) => {
    const imgs = added.filter((f) => f.type.startsWith("image/"));
    if (!imgs.length) return;
    setFiles((prev) => [...prev, ...imgs]);
  }, []);

  const handleIncomingInActiveMode = useCallback(
    (incoming: File[]) => {
      const imgs = incoming.filter((f) => f.type.startsWith("image/"));
      if (!imgs.length) return;
      const curr = modeRef.current;
      if (curr === "idle") {
        handleDrop(imgs);
        return;
      }
      if (curr === "choosing" || IMAGE_TOOL_META[curr]?.multi) {
        setFiles((prev) => [...prev, ...imgs]);
        toast.success(
          imgs.length === 1
            ? `Imagem adicionada: ${imgs[0].name}`
            : `${imgs.length} imagens adicionadas`,
        );
        return;
      }
      // Single-file tool -> replace active file & reset tool state
      setFiles([imgs[0]]);
      setSessionKey((k) => k + 1);
      toast.success(`Nova imagem carregada em ${IMAGE_TOOL_META[curr].label}`);
    },
    [handleDrop],
  );

  // Global Ctrl+V paste while inside choosing or any open tool
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (modeRef.current === "idle") return;
      const imgs: File[] = [];
      for (const item of Array.from(e.clipboardData?.items ?? [])) {
        if (item.kind === "file" && item.type.startsWith("image/")) {
          const f = item.getAsFile();
          if (f) imgs.push(f);
        }
      }
      if (!imgs.length) return;
      e.preventDefault();
      handleIncomingInActiveMode(imgs);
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

  const handleRemoveFile = useCallback(
    (index: number) => {
      setFiles((prev) => {
        const next = prev.filter((_, i) => i !== index);
        if (next.length === 0) {
          reset(true);
        }
        return next;
      });
    },
    [reset],
  );

  const goMode = useCallback(
    (m: ImageMode) => {
      setMode(m);
      if (m !== "idle" && m !== "choosing") {
        pushHistory("tool", m);
      }
    },
    [pushHistory],
  );

  const activeMeta = mode !== "idle" && mode !== "choosing" ? IMAGE_TOOL_META[mode] : null;
  const preferredMeta = preferredTool ? IMAGE_TOOL_META[preferredTool] : null;

  return (
    <div
      className={cn(
        "w-full min-h-screen",
        mode === "mosaic" ? "p-4 lg:p-6 pb-24" : "px-4 sm:px-8 pt-6 sm:pt-8 pb-24",
        mode === "idle" && "flex items-center justify-center",
      )}
    >
      {/* Global drag & drop overlay when a tool or chooser is already open */}
      {draggingFile && mode !== "idle" && (
        <div className="fixed inset-0 z-50 bg-background/65 dark:bg-black/55 backdrop-blur-md flex items-center justify-center p-6 pointer-events-none animate-in fade-in-0 duration-150">
          <div className="liquid-glass-surface w-full max-w-sm rounded-2xl p-2 shadow-xl">
            <div className="rounded-xl border-2 border-dashed border-foreground/25 py-10 px-6 flex flex-col items-center gap-3 text-center">
              <div className="size-11 rounded-xl bg-muted/80 text-foreground flex items-center justify-center">
                {activeMeta && !activeMeta.multi ? <Images size={20} /> : <Plus size={20} />}
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium text-balance">
                  {activeMeta && !activeMeta.multi
                    ? `Solte para abrir em ${activeMeta.label}`
                    : activeMeta
                      ? `Solte para adicionar à fila de ${activeMeta.label}`
                      : "Solte para adicionar imagens"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {activeMeta && !activeMeta.multi
                    ? "Substitui a imagem atual nesta ferramenta"
                    : "Adiciona ao lote atual"}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      <div
        className={cn(
          "w-full mx-auto",
          mode === "idle"
            ? "max-w-md"
            : mode === "mosaic"
              ? "max-w-none"
              : mode === "edit"
                ? "md:max-w-5xl"
                : "md:max-w-[680px]",
        )}
      >
        {mode === "idle" && (
          <div className="flex flex-col gap-4">
            <ImageDropZone
              onFiles={handleDrop}
              multiple={!preferredMeta || !!preferredMeta.multi}
              title={
                preferredMeta
                  ? `Arraste, clique ou cole para ${preferredMeta.label}`
                  : undefined
              }
              subtitle={
                preferredMeta
                  ? `O arquivo abrirá direto em ${preferredMeta.label}`
                  : undefined
              }
            />
            <p className="text-xs text-muted-foreground text-center leading-relaxed text-balance px-2">
              <LockSimple size={12} className="inline-block mr-1.5 -mt-0.5 align-middle" />
              Processamento 100% local — suas imagens não saem do navegador.
            </p>
          </div>
        )}
        {mode === "choosing" && (
          <ChoosingView
            files={files}
            onSelect={goMode}
            onAddFiles={handleAddFiles}
            onRemoveFile={handleRemoveFile}
            onClear={() => reset(true)}
          />
        )}
        {mode === "edit" && files[0] && (
          <EditView key={sessionKey} file={files[0]} onBack={goBack} />
        )}
        {mode === "compress" && (
          <CompressView initialFiles={files} onBack={goBack} />
        )}
        {mode === "resize" && files[0] && (
          <ResizeView key={sessionKey} file={files[0]} onBack={goBack} />
        )}
        {mode === "convert" && (
          <ConvertView initialFiles={files} onBack={goBack} />
        )}
        {mode === "mosaic" && (
          <MosaicClient initialFiles={files} onBack={goBack} />
        )}
        {mode === "remove-bg" && files.length > 0 && (
          <RemoveBgView initialFiles={files} onBack={goBack} />
        )}
        {mode === "remove-color" && files[0] && (
          <RemoveColorView key={sessionKey} file={files[0]} onBack={goBack} />
        )}
        {mode === "vectorize" && files[0] && (
          <VectorizeView key={sessionKey} file={files[0]} onBack={goBack} />
        )}
        {mode === "palette" && files[0] && (
          <PaletteView key={sessionKey} file={files[0]} onBack={goBack} />
        )}
      </div>
    </div>
  );
}
