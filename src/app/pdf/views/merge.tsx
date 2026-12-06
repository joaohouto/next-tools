"use client";

import { useState, useEffect, useRef, useCallback, type DragEvent } from "react";
import { PDFDocument } from "pdf-lib";
import { DotsSixVertical as GripVertical, Trash as Trash2, DownloadSimple as Download, ArrowLeft, FileText, ArrowRight } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { Spinner } from "@/components/spinner";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useDragAutoScroll } from "@/hooks/use-drag-auto-scroll";
import { type MergeItem, type ChainSource } from "../types";
import {
  isPdf, isImage, fmt, addImagePage, getPdfCoverInfo,
  ACCEPTED, makePdfFile, triggerBytesDownload,
} from "../utils";

function ThumbSkeleton({ className }: { className?: string }) {
  return <div className={cn("bg-muted animate-pulse rounded", className)} />;
}

function DropZoneCompact({ onFiles }: { onFiles: (files: File[]) => void }) {
  const [over, setOver] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  const handle = (list: FileList | null) => {
    const files = Array.from(list ?? []).filter((f) => isPdf(f) || isImage(f));
    if (files.length) onFiles(files);
  };
  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); handle(e.dataTransfer.files); }}
      onClick={() => ref.current?.click()}
      className={cn(
        "border-2 border-dashed rounded-xl cursor-pointer transition-all flex flex-col items-center justify-center gap-2 select-none py-4 px-6",
        over ? "border-primary bg-primary/5" : "border-foreground/20 hover:border-foreground/40",
      )}
    >
      <FileText size={20} className={cn("text-muted-foreground", over && "text-primary")} />
      <p className="text-sm text-muted-foreground text-center">Adicionar mais arquivos</p>
      <input ref={ref} type="file" accept={ACCEPTED} multiple className="hidden"
        onChange={(e) => handle(e.target.files)} />
    </div>
  );
}

interface MergeViewProps {
  initial: MergeItem[];
  onBack: () => void;
  onUseResult: (file: File, source: ChainSource) => void;
}

export function MergeView({ initial, onBack, onUseResult }: MergeViewProps) {
  const [items, setItems] = useState<MergeItem[]>(initial);
  const [merging, setMerging] = useState(false);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [overIdx, setOverIdx] = useState<number | null>(null);
  const [resultBytes, setResultBytes] = useState<Uint8Array | null>(null);
  const objUrls = useRef<string[]>([]);
  const inFlightIds = useRef<Set<string>>(new Set());
  const slotRefs = useRef<(HTMLDivElement | null)[]>([]);
  const seenInitialIdsRef = useRef<Set<string>>(new Set(initial.map((i) => i.id)));

  useEffect(() => {
    const added = initial.filter((i) => !seenInitialIdsRef.current.has(i.id));
    if (added.length === 0) return;
    added.forEach((i) => seenInitialIdsRef.current.add(i.id));
    setItems((prev) => [...prev, ...added]);
    setResultBytes(null);
  }, [initial]);

  useEffect(() => () => objUrls.current.forEach(URL.revokeObjectURL), []);

  useEffect(() => {
    items.forEach((item) => {
      if (item.kind === "pdf" && item.thumbnail === null && !inFlightIds.current.has(item.id)) {
        inFlightIds.current.add(item.id);
        getPdfCoverInfo(item.file, 160)
          .then(({ thumbnail, pageCount }) => {
            setItems((prev) =>
              prev.map((i) =>
                i.id === item.id
                  ? { ...i, thumbnail, pageCount: i.pageCount ?? pageCount }
                  : i,
              ),
            );
          })
          .catch(() => {
            setItems((prev) =>
              prev.map((i) => (i.id === item.id ? { ...i, thumbnail: "" } : i)),
            );
          })
          .finally(() => {
            inFlightIds.current.delete(item.id);
          });
      }
    });
  }, [items]);

  const addFiles = useCallback((files: File[]) => {
    const newItems: MergeItem[] = files.map((file) => {
      const id = `${file.name}-${Date.now()}-${Math.random()}`;
      if (isPdf(file)) {
        return { id, file, kind: "pdf" as const, pageCount: undefined, thumbnail: null };
      } else {
        const url = URL.createObjectURL(file);
        objUrls.current.push(url);
        return { id, file, kind: "image" as const, pageCount: 1, thumbnail: url };
      }
    });
    setItems((p) => [...p, ...newItems]);
    setResultBytes(null);
  }, []);

  const remove = (id: string) => {
    setItems((p) => {
      const item = p.find((i) => i.id === id);
      if (item?.kind === "image" && item.thumbnail) {
        URL.revokeObjectURL(item.thumbnail);
        objUrls.current = objUrls.current.filter((u) => u !== item.thumbnail);
      }
      return p.filter((i) => i.id !== id);
    });
    setResultBytes(null);
  };

  const commitMove = (from: number | null, to: number | null) => {
    if (from !== null && to !== null && from !== to) {
      setItems((p) => {
        const next = [...p];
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
      return { x: 0, y: 0, targetSlot: i };
    }
    let targetSlot = i;
    if (dragIdx < overIdx && i > dragIdx && i <= overIdx) {
      targetSlot = i - 1;
    } else if (dragIdx > overIdx && i >= overIdx && i < dragIdx) {
      targetSlot = i + 1;
    }
    if (targetSlot === i) return { x: 0, y: 0, targetSlot: i };
    const curEl = slotRefs.current[i];
    const targetEl = slotRefs.current[targetSlot];
    if (!curEl || !targetEl) return { x: 0, y: 0, targetSlot };
    return {
      x: targetEl.offsetLeft - curEl.offsetLeft,
      y: targetEl.offsetTop - curEl.offsetTop,
      targetSlot,
    };
  };

  const merge = async () => {
    if (items.length < 2) { toast.error("Adicione pelo menos 2 arquivos."); return; }
    setMerging(true);
    try {
      const doc = await PDFDocument.create();
      for (const item of items) {
        if (item.kind === "pdf") {
          const src = await PDFDocument.load(await item.file.arrayBuffer());
          const copied = await doc.copyPages(src, src.getPageIndices());
          copied.forEach((p) => doc.addPage(p));
        } else {
          await addImagePage(doc, item.file);
        }
      }
      const bytes = await doc.save();
      setResultBytes(bytes);
      triggerBytesDownload(bytes, "merged.pdf");
      toast.success("PDFs mesclados!");
    } catch (err) {
      console.error(err);
      toast.error("Erro ao mesclar.");
    } finally {
      setMerging(false);
    }
  };

  const totalPages = items.reduce((s, i) => s + (i.pageCount ?? 0), 0);
  const isDragging = dragIdx !== null;

  return (
    <div className="flex flex-col gap-4">
      <button onClick={onBack}
        className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors w-fit">
        <ArrowLeft size={13} /> Voltar
      </button>

      <DropZoneCompact onFiles={addFiles} />

      {items.length > 0 && (
        <p className="text-xs text-muted-foreground">
          {items.length} arquivo{items.length !== 1 ? "s" : ""} · {totalPages} página{totalPages !== 1 ? "s" : ""} · arraste para reordenar
        </p>
      )}

      <div className="flex flex-col gap-1.5">
        {items.map((item, i) => {
          const { x, y, targetSlot } = getSlotShift(i);
          const isBeingDragged = dragIdx === i;
          const isMovedAway = isBeingDragged && overIdx !== null && overIdx !== dragIdx;
          const isDropSlot = isDragging && (overIdx === i || (overIdx === null && isBeingDragged));

          return (
            <div
              key={item.id}
              ref={(el) => { slotRefs.current[i] = el; }}
              data-drag-index={i}
              onDragOver={(e) => onDragOver(e as unknown as DragEvent, i)}
              onDrop={(e) => onDrop(e as unknown as DragEvent, i)}
              className="relative"
            >
              {/* Placeholder "abrindo espaço" onde o arquivo será inserido */}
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
                  scale: isMovedAway ? 0.96 : isBeingDragged ? 0.98 : 1,
                }}
                transition={{
                  duration: isDragging ? 0.22 : 0,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className={cn(
                  "relative z-10 flex items-center gap-3 p-2.5 border rounded-lg bg-background/95 select-none",
                  isMovedAway && "pointer-events-none",
                )}
              >
                <GripVertical size={16} className="text-muted-foreground shrink-0 cursor-grab active:cursor-grabbing" />
                <span className="text-xs text-muted-foreground w-4 text-center shrink-0">
                  {targetSlot + 1}
                </span>

                <div className="h-14 w-10 shrink-0 rounded overflow-hidden border bg-muted flex items-center justify-center">
                  {item.thumbnail === null ? (
                    <ThumbSkeleton className="w-full h-full" />
                  ) : item.thumbnail ? (
                    <img
                      src={item.thumbnail}
                      alt=""
                      draggable={false}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover select-none"
                    />
                  ) : (
                    <FileText size={16} className="text-muted-foreground" />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{item.file.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {fmt(item.file.size)}
                    {item.pageCount != null && ` · ${item.pageCount} pág${item.pageCount !== 1 ? "s" : ""}`}
                  </p>
                </div>

                <Button variant="ghost" size="icon"
                  className="h-7 w-7 text-destructive hover:text-destructive shrink-0"
                  onClick={() => remove(item.id)}>
                  <Trash2 size={13} />
                </Button>
              </motion.div>
            </div>
          );
        })}
      </div>

      <Button onClick={merge} disabled={merging || items.length < 2}>
        {merging ? <Spinner className="size-3.5" /> : <Download size={15} />}
        {merging ? "Mesclando…" : "Baixar PDF mesclado"}
      </Button>

      {resultBytes && (
        <Button variant="outline" onClick={() =>
          onUseResult(makePdfFile(resultBytes, "merged.pdf"), { toolLabel: "Mesclar", originalName: items[0]?.file.name ?? "" })
        }>
          <ArrowRight size={15} />
          Continuar com este PDF
        </Button>
      )}
    </div>
  );
}
