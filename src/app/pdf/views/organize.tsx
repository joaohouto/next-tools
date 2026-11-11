"use client";

import { useState, useEffect, useRef, type DragEvent } from "react";
import { PDFDocument, degrees } from "pdf-lib";
import {
  DotsSixVertical as GripVertical, Trash as Trash2, DownloadSimple as Download, ArrowLeft, ArrowRight,
  ArrowCounterClockwise as RotateCcw, ArrowClockwise as RotateCw, Check,
} from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { motion } from "motion/react";
import { useDragAutoScroll } from "@/hooks/use-drag-auto-scroll";
import { type PageRot, type ViewProps } from "../types";
import {
  getPdfjs, getPageThumbCache, renderPdfPageThumb,
  makePdfFile, triggerBytesDownload,
} from "../utils";

function ThumbSkeleton({ className }: { className?: string }) {
  return <div className={cn("bg-muted animate-pulse rounded", className)} />;
}

export function OrganizeView({ file, pageCount, onBack, onUseResult }: ViewProps) {
  const [pages, setPages] = useState<PageRot[]>(() => {
    const cache = getPageThumbCache(file);
    return Array.from({ length: pageCount }, (_, i) => ({
      number: i + 1,
      thumb: cache.get(i + 1) ?? null,
      existingDeg: 0,
      delta: 0,
      deleted: false,
    }));
  });
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [saving, setSaving] = useState(false);
  const [resultBytes, setResultBytes] = useState<Uint8Array | null>(null);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [overIdx, setOverIdx] = useState<number | null>(null);
  const slotRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    let cancelled = false;
    const cache = getPageThumbCache(file);

    (async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let pdfjsDoc: any = null;
      try {
        const bytes = await file.arrayBuffer();
        if (cancelled) return;

        const doc = await PDFDocument.load(bytes);
        const existingRots = doc.getPages().map((p) => p.getRotation().angle);
        if (cancelled) return;

        setPages(
          Array.from({ length: pageCount }, (_, i) => ({
            number: i + 1,
            thumb: cache.get(i + 1) ?? null,
            existingDeg: existingRots[i] ?? 0,
            delta: 0,
            deleted: false,
          })),
        );

        const missingNums = Array.from({ length: pageCount }, (_, i) => i + 1).filter(
          (n) => !cache.has(n),
        );
        if (missingNums.length === 0) return;

        const pdfjs = await getPdfjs();
        pdfjsDoc = await pdfjs.getDocument({ data: new Uint8Array(bytes) }).promise;

        let pendingBatch = new Map<number, string>();
        let rafScheduled = false;

        const flushBatch = () => {
          rafScheduled = false;
          if (cancelled || pendingBatch.size === 0) return;
          const batch = pendingBatch;
          pendingBatch = new Map();
          setPages((prev) =>
            prev.map((p) => (batch.has(p.number) ? { ...p, thumb: batch.get(p.number)! } : p)),
          );
        };

        for (const n of missingNums) {
          if (cancelled) break;
          const page = await pdfjsDoc.getPage(n);
          if (cancelled) break;
          const url = await renderPdfPageThumb(page, 260, 0.76);
          cache.set(n, url);
          pendingBatch.set(n, url);
          if (!rafScheduled) {
            rafScheduled = true;
            requestAnimationFrame(flushBatch);
          }
        }
        flushBatch();
      } catch {
        /* silent */
      } finally {
        await pdfjsDoc?.destroy?.();
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [file, pageCount]);

  const applyDelta = (nums: number[], deg: number) => {
    setPages((prev) =>
      prev.map((p) =>
        nums.includes(p.number)
          ? { ...p, delta: ((p.delta + deg) % 360 + 360) % 360 }
          : p,
      ),
    );
    setResultBytes(null);
  };

  const resetDelta = (nums: number[]) => {
    setPages((prev) => prev.map((p) => (nums.includes(p.number) ? { ...p, delta: 0 } : p)));
    setResultBytes(null);
  };

  const toggleDelete = (num: number) => {
    setPages((prev) => prev.map((p) => (p.number === num ? { ...p, deleted: !p.deleted } : p)));
    setResultBytes(null);
  };

  const toggle = (n: number) =>
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(n) ? next.delete(n) : next.add(n);
      return next;
    });

  // DnD handlers
  const commitMove = (from: number | null, to: number | null) => {
    if (from !== null && to !== null && from !== to) {
      setPages((prev) => {
        const next = [...prev];
        const [moved] = next.splice(from, 1);
        next.splice(to, 0, moved);
        return next;
      });
      setResultBytes(null);
    }
    setDragIdx(null);
    setOverIdx(null);
  };

  useDragAutoScroll(
    dragIdx !== null,
    setOverIdx,
    () => commitMove(dragIdx, overIdx),
  );

  const onDragStart = (i: number) => {
    setDragIdx(i);
    setOverIdx(i);
  };
  const onDragEnd = () => {
    setDragIdx(null);
    setOverIdx(null);
  };
  const onDragOver = (e: DragEvent, i: number) => {
    e.preventDefault();
    if (overIdx !== i) setOverIdx(i);
  };
  const onDrop = (e: DragEvent, to: number) => {
    e.preventDefault();
    e.stopPropagation();
    commitMove(dragIdx, to);
  };

  const getSlotShift = (i: number) => {
    if (dragIdx === null || overIdx === null || dragIdx === overIdx) {
      return { x: 0, y: 0 };
    }
    let targetSlot = i;
    if (dragIdx < overIdx && i > dragIdx && i <= overIdx) {
      targetSlot = i - 1;
    } else if (dragIdx > overIdx && i >= overIdx && i < dragIdx) {
      targetSlot = i + 1;
    }
    if (targetSlot === i) return { x: 0, y: 0 };
    const curEl = slotRefs.current[i];
    const targetEl = slotRefs.current[targetSlot];
    if (!curEl || !targetEl) return { x: 0, y: 0 };
    return {
      x: targetEl.offsetLeft - curEl.offsetLeft,
      y: targetEl.offsetTop - curEl.offsetTop,
    };
  };

  const allNums = pages.map((p) => p.number);

  const hasChanges =
    pages.some((p) => p.delta !== 0 || p.deleted) ||
    pages.some((p, i) => p.number !== i + 1);

  const save = async () => {
    const active = pages.filter((p) => !p.deleted);
    if (active.length === 0) { toast.error("Pelo menos uma página deve permanecer."); return; }
    setSaving(true);
    try {
      const src = await PDFDocument.load(await file.arrayBuffer());
      const out = await PDFDocument.create();
      for (const p of active) {
        const [copied] = await out.copyPages(src, [p.number - 1]);
        const newDeg = ((p.existingDeg + p.delta) % 360 + 360) % 360;
        copied.setRotation(degrees(newDeg));
        out.addPage(copied);
      }
      const bytes = await out.save();
      setResultBytes(bytes);
      triggerBytesDownload(bytes, file.name.replace(/\.pdf$/i, "") + "-organizado.pdf");
      toast.success("PDF organizado salvo!");
    } catch (err) {
      console.error(err);
      toast.error("Erro ao organizar o PDF.");
    } finally {
      setSaving(false);
    }
  };

  const deletedCount = pages.filter((p) => p.deleted).length;
  const isDragging = dragIdx !== null;

  return (
    <div className="flex flex-col gap-4">
      <button
        onClick={onBack}
        className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors w-fit"
      >
        <ArrowLeft size={13} /> Voltar
      </button>

      {/* File info + global rotate buttons */}
      <div className="p-3 border rounded-lg bg-muted/30 text-sm flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-medium truncate">{file.name}</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            {pageCount} página{pageCount !== 1 ? "s" : ""}
            {deletedCount > 0 && (
              <span className="ml-1 text-destructive">· {deletedCount} marcada{deletedCount !== 1 ? "s" : ""} para excluir</span>
            )}
          </p>
        </div>
        <div className="flex gap-2 shrink-0">
          <Button variant="outline" size="sm" className="h-7 text-xs gap-1" onClick={() => applyDelta(allNums, -90)}>
            <RotateCcw size={12} /> Todas 90° E
          </Button>
          <Button variant="outline" size="sm" className="h-7 text-xs gap-1" onClick={() => applyDelta(allNums, 90)}>
            <RotateCw size={12} /> Todas 90° D
          </Button>
        </div>
      </div>

      {/* Selection toolbar */}
      {selected.size > 0 && (
        <div className="liquid-glass-subtle sticky top-3 z-20 flex flex-wrap items-center gap-2 p-2.5 rounded-xl">
          <span className="text-xs text-muted-foreground flex-1">
            {selected.size} página{selected.size !== 1 ? "s" : ""} selecionada{selected.size !== 1 ? "s" : ""}
          </span>
          <Button variant="outline" size="sm" className="h-7 text-xs gap-1" onClick={() => applyDelta([...selected], -90)}>
            <RotateCcw size={12} /> 90° E
          </Button>
          <Button variant="outline" size="sm" className="h-7 text-xs gap-1" onClick={() => applyDelta([...selected], 90)}>
            <RotateCw size={12} /> 90° D
          </Button>
          <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => applyDelta([...selected], 180)}>
            180°
          </Button>
          <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => resetDelta([...selected])}>
            Redefinir
          </Button>
          <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => setSelected(new Set())}>
            Limpar seleção
          </Button>
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        Arraste para reordenar · clique para selecionar múltiplas · X para excluir página
      </p>

      {/* Page grid */}
      <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
        {pages.map((p, i) => {
          const isSelected = selected.has(p.number);
          const rotated = p.delta % 180 !== 0;
          const { x, y } = getSlotShift(i);
          const isBeingDragged = dragIdx === i;
          const isMovedAway = isBeingDragged && overIdx !== null && overIdx !== dragIdx;
          const isDropSlot = isDragging && (overIdx === i || (overIdx === null && isBeingDragged));

          return (
            <div
              key={p.number}
              ref={(el) => { slotRefs.current[i] = el; }}
              data-drag-index={i}
              onDragOver={(e) => onDragOver(e as unknown as DragEvent, i)}
              onDrop={(e) => onDrop(e as unknown as DragEvent, i)}
              className="relative"
            >
              {/* Placeholder "abrindo espaço" onde a página será inserida */}
              <div
                className={cn(
                  "absolute inset-0 rounded-lg border-2 border-dashed transition-all duration-200 pointer-events-none",
                  isDropSlot
                    ? "border-primary/60 bg-primary/5 opacity-100 scale-100"
                    : "border-transparent bg-transparent opacity-0 scale-95",
                )}
              />

              <motion.div
                draggable
                onDragStart={() => onDragStart(i)}
                onDragEnd={onDragEnd}
                animate={{
                  x,
                  y,
                  opacity: isMovedAway ? 0 : isBeingDragged ? 0.35 : 1,
                  scale: isMovedAway ? 0.92 : isBeingDragged ? 0.96 : 1,
                }}
                transition={{
                  duration: isDragging ? 0.22 : 0,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className={cn(
                  "relative z-10 flex flex-col items-center gap-1",
                  isMovedAway && "pointer-events-none",
                )}
              >
                <div className="relative w-full">
                  {/* Drag handle */}
                  <div className="absolute top-1 left-1 z-10 cursor-grab active:cursor-grabbing p-0.5 rounded bg-black/20 hover:bg-black/40 transition-colors">
                    <GripVertical size={10} className="text-white" />
                  </div>

                  {/* Delete button */}
                  <button
                    onClick={() => toggleDelete(p.number)}
                    className={cn(
                      "absolute top-1 right-1 z-10 p-0.5 rounded transition-colors",
                      p.deleted
                        ? "bg-destructive text-destructive-foreground"
                        : "bg-black/20 hover:bg-destructive hover:text-destructive-foreground text-white",
                    )}
                    title={p.deleted ? "Restaurar página" : "Excluir página"}
                  >
                    <Trash2 size={10} />
                  </button>

                  {/* Page card */}
                  <button
                    onClick={() => toggle(p.number)}
                    style={{ opacity: p.deleted ? 0.35 : 1 }}
                    className={cn(
                      "relative w-full rounded-lg border-2 overflow-hidden transition-all focus:outline-none",
                      isSelected ? "border-primary ring-1 ring-primary" : "border-transparent hover:border-foreground/30",
                    )}
                  >
                    <div className="w-full aspect-square bg-muted flex items-center justify-center overflow-hidden">
                      {p.thumb ? (
                        <img
                          src={p.thumb}
                          alt={`Página ${p.number}`}
                          draggable={false}
                          loading="lazy"
                          decoding="async"
                          className="object-contain transition-transform duration-200 select-none"
                          style={{
                            transform: `rotate(${p.delta}deg)`,
                            maxWidth: rotated ? "70%" : "100%",
                            maxHeight: rotated ? "70%" : "100%",
                            width: rotated ? undefined : "100%",
                            height: rotated ? undefined : "100%",
                          }}
                        />
                      ) : (
                        <ThumbSkeleton className="w-full h-full" />
                      )}
                    </div>

                    {isSelected && (
                      <div className="absolute top-1 right-1">
                        <div className="bg-primary rounded-full p-0.5">
                          <Check size={10} className="text-primary-foreground" strokeWidth={3} />
                        </div>
                      </div>
                    )}

                    {p.delta !== 0 && (
                      <div className="absolute bottom-0 left-0 right-0 bg-primary/80 text-primary-foreground text-[9px] text-center py-0.5 font-medium">
                        +{p.delta}°
                      </div>
                    )}

                    {p.deleted && (
                      <div className="absolute inset-0 flex items-center justify-center bg-destructive/10">
                        <span className="text-[10px] font-bold text-destructive bg-background/80 px-1 rounded">excluir</span>
                      </div>
                    )}
                  </button>
                </div>

                <span className="text-[10px] text-muted-foreground">{p.number}</span>

                <div className="flex items-center gap-1">
                  <button
                    onClick={() => applyDelta([p.number], -90)}
                    className="p-1 rounded hover:bg-muted transition-colors"
                    title="Girar 90° para a esquerda"
                  >
                    <RotateCcw size={12} className="text-muted-foreground" />
                  </button>
                  {p.delta !== 0 && (
                    <button
                      onClick={() => resetDelta([p.number])}
                      className="px-1 rounded hover:bg-muted transition-colors text-[9px] text-muted-foreground font-medium"
                      title="Redefinir rotação"
                    >
                      ↺
                    </button>
                  )}
                  <button
                    onClick={() => applyDelta([p.number], 90)}
                    className="p-1 rounded hover:bg-muted transition-colors"
                    title="Girar 90° para a direita"
                  >
                    <RotateCw size={12} className="text-muted-foreground" />
                  </button>
                </div>
              </motion.div>
            </div>
          );
        })}
      </div>

      <Button onClick={save} disabled={saving || !hasChanges}>
        <Download size={15} />
        {saving ? "Salvando…" : "Baixar PDF organizado"}
      </Button>

      {resultBytes && (
        <Button variant="outline" onClick={() =>
          onUseResult(
            makePdfFile(resultBytes, file.name.replace(/\.pdf$/i, "") + "-organizado.pdf"),
            { toolLabel: "Organizar", originalName: file.name },
          )
        }>
          <ArrowRight size={15} />
          Continuar com este PDF
        </Button>
      )}
    </div>
  );
}
