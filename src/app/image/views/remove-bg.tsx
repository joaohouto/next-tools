"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import {
  DownloadSimple as Download,
  Copy,
  ArrowsClockwise as RefreshCw,
  Sparkle as Sparkles,
  SpinnerGap as Loader2,
  SelectionBackground,
  Check,
  WarningCircle,
  X,
} from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useLocalStorage } from "@/hooks/use-local-storage";
import { BackBtn, ControlsBar } from "../shared";
import { ZoomCompare } from "../loupe";
import { CHECKERBOARD } from "../types";

type BgModel = "isnet_quint8" | "isnet_fp16" | "isnet";
type BgPhase = "idle" | "starting" | "downloading" | "inferring";
type QueueStatus = "pending" | "processing" | "done" | "error";

interface RemoveBgQueueItem {
  id: string;
  file: File;
  resultUrl: string | null;
  status: QueueStatus;
}

const BG_MODELS: {
  value: BgModel;
  label: string;
  size: string;
  hint: string;
}[] = [
  { value: "isnet_quint8", label: "Rápido",     size: "~9 MB",  hint: "Boa qualidade" },
  { value: "isnet_fp16",   label: "Balanceado", size: "~18 MB", hint: "Qualidade superior" },
  { value: "isnet",        label: "Preciso",    size: "~36 MB", hint: "Máxima qualidade" },
];

function makeQueueItem(file: File): RemoveBgQueueItem {
  return {
    id: `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    file,
    resultUrl: null,
    status: "pending",
  };
}

function useFilePreviewUrl(file: File | null | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!file) {
      setUrl(null);
      return;
    }
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  return url;
}

function QueueThumbImage({ file, resultUrl }: { file: File; resultUrl: string | null }) {
  const previewUrl = useFilePreviewUrl(resultUrl ? null : file);
  const src = resultUrl ?? previewUrl;
  if (!src) return <div className="h-full w-full bg-muted" />;
  return <img src={src} alt={file.name} className="h-full w-full object-cover" />;
}

export function RemoveBgView({
  initialFiles,
  onBack,
}: {
  initialFiles: File[];
  onBack: () => void;
}) {
  const resultUrlsRef = useRef<Set<string>>(new Set());
  const seenInitialRef = useRef<Set<File>>(new Set(initialFiles));

  const [items, setItems] = useState<RemoveBgQueueItem[]>(() =>
    initialFiles.map((file) => makeQueueItem(file)),
  );
  const [selectedId, setSelectedId] = useState<string>(() => items[0]?.id ?? "");
  const [phase, setPhase] = useState<BgPhase>("idle");
  const [progress, setProgress] = useState(0);
  const [isQueueRunning, setIsQueueRunning] = useState(false);
  const [processingItemId, setProcessingItemId] = useState<string | null>(null);
  const [model, setModel] = useLocalStorage<BgModel>("remove-bg-model", "isnet_quint8");

  const itemsRef = useRef(items);
  itemsRef.current = items;
  const runTokenRef = useRef(0);
  const mountedRef = useRef(true);

  // Sync newly pasted / dropped images into the queue
  useEffect(() => {
    const added = initialFiles.filter((f) => !seenInitialRef.current.has(f));
    if (added.length === 0) return;
    added.forEach((f) => seenInitialRef.current.add(f));
    const newItems = added.map((f) => makeQueueItem(f));
    setItems((prev) => [...prev, ...newItems]);
  }, [initialFiles]);

  // Cleanup all created result URLs on unmount
  useEffect(() => {
    mountedRef.current = true;
    const urls = resultUrlsRef.current;
    return () => {
      mountedRef.current = false;
      runTokenRef.current += 1;
      urls.forEach((u) => URL.revokeObjectURL(u));
      urls.clear();
    };
  }, []);

  // Ensure selectedId always points to an existing item
  useEffect(() => {
    if (items.length === 0) return;
    if (!items.some((it) => it.id === selectedId)) {
      setSelectedId(items[0].id);
    }
  }, [items, selectedId]);

  const processSingleItem = useCallback(
    async (item: RemoveBgQueueItem, m: BgModel, token: number) => {
      setProcessingItemId(item.id);
      setSelectedId(item.id);
      setPhase("starting");
      setProgress(0);
      setItems((prev) =>
        prev.map((it) => (it.id === item.id ? { ...it, status: "processing" } : it)),
      );

      const seen = new Map<string, [number, number]>();
      try {
        const { removeBackground } = await import("@imgly/background-removal");
        const blob = await removeBackground(item.file, {
          model: m,
          progress: (key, current, total) => {
            if (!mountedRef.current || runTokenRef.current !== token) return;
            seen.set(key, [current, total]);
            let c = 0;
            let t = 0;
            for (const [cur, tot] of seen.values()) {
              c += cur;
              t += tot;
            }
            if (t > 0) {
              const pct = Math.round((c / t) * 100);
              setProgress(pct);
              setPhase(pct < 100 ? "downloading" : "inferring");
            }
          },
        });
        if (!mountedRef.current || runTokenRef.current !== token) return;

        const nextUrl = URL.createObjectURL(blob);
        resultUrlsRef.current.add(nextUrl);

        setItems((prev) =>
          prev.map((it) => {
            if (it.id !== item.id) return it;
            if (it.resultUrl) {
              URL.revokeObjectURL(it.resultUrl);
              resultUrlsRef.current.delete(it.resultUrl);
            }
            return { ...it, resultUrl: nextUrl, status: "done" };
          }),
        );
      } catch (err) {
        if (!mountedRef.current || runTokenRef.current !== token) return;
        console.error(err);
        toast.error(`Erro ao remover fundo de "${item.file.name}".`);
        setItems((prev) =>
          prev.map((it) => (it.id === item.id ? { ...it, status: "error" } : it)),
        );
      }
    },
    [],
  );

  // Process pending items strictly one by one, draining any items added mid-run
  const runQueue = useCallback(
    async (m: BgModel, targetIds?: string[]) => {
      const token = ++runTokenRef.current;
      setIsQueueRunning(true);

      try {
        if (targetIds && targetIds.length > 0) {
          for (const id of targetIds) {
            if (!mountedRef.current || runTokenRef.current !== token) break;
            const target = itemsRef.current.find((it) => it.id === id);
            if (!target) continue;
            await processSingleItem(target, m, token);
          }
        } else {
          // Drain all pending items sequentially (including newly dropped/pasted ones)
          while (mountedRef.current && runTokenRef.current === token) {
            const nextPending = itemsRef.current.find(
              (it) => it.status === "pending" || it.status === "error",
            );
            if (!nextPending) break;
            await processSingleItem(nextPending, m, token);
          }
        }
      } finally {
        if (mountedRef.current && runTokenRef.current === token) {
          setIsQueueRunning(false);
          setProcessingItemId(null);
          setPhase("idle");
          setProgress(0);
        }
      }
    },
    [processSingleItem],
  );

  const removeItem = (id: string) => {
    if (processingItemId === id) return;
    setItems((prev) => {
      const target = prev.find((it) => it.id === id);
      if (target?.resultUrl) {
        URL.revokeObjectURL(target.resultUrl);
        resultUrlsRef.current.delete(target.resultUrl);
      }
      const next = prev.filter((it) => it.id !== id);
      if (next.length === 0) {
        onBack();
      }
      return next;
    });
  };

  const downloadItem = (item: RemoveBgQueueItem) => {
    if (!item.resultUrl) return;
    Object.assign(document.createElement("a"), {
      href: item.resultUrl,
      download: `${item.file.name.replace(/\.[^.]+$/, "")}-sem-fundo.png`,
    }).click();
  };

  const downloadAllDone = () => {
    items.filter((it) => it.resultUrl).forEach(downloadItem);
  };

  const copySelected = async () => {
    if (!selected?.resultUrl) return;
    try {
      const blob = await fetch(selected.resultUrl).then((r) => r.blob());
      await navigator.clipboard.write([new ClipboardItem({ [blob.type]: blob })]);
      toast.success("Copiado!");
    } catch {
      toast.error("Erro ao copiar.");
    }
  };

  const selected = items.find((it) => it.id === selectedId) ?? items[0] ?? null;
  const selectedPreviewUrl = useFilePreviewUrl(selected?.file);
  const activeModel = BG_MODELS.find((m) => m.value === model);
  const pendingCount = items.filter((it) => it.status === "pending" || it.status === "error").length;
  const doneItems = items.filter((it) => it.status === "done" && it.resultUrl);
  const processingIdx = processingItemId
    ? items.findIndex((it) => it.id === processingItemId) + 1
    : 0;
  const processingItem = processingItemId
    ? items.find((it) => it.id === processingItemId)
    : null;

  const phaseLabel: Record<BgPhase, string> = {
    idle: "",
    starting: "Preparando modelo…",
    downloading: `Baixando modelo… ${progress}%`,
    inferring: "Processando imagem…",
  };

  const queuePrefix =
    items.length > 1 && processingItem
      ? `${processingIdx}/${items.length} · ${processingItem.file.name} — `
      : "";

  return (
    <div className="flex flex-col gap-5">
      <BackBtn onClick={onBack} />

      <ControlsBar>
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
              Modelo de IA
            </Label>
            {activeModel && (
              <span className="text-xs text-muted-foreground tabular-nums">
                {activeModel.hint} · {activeModel.size}
              </span>
            )}
          </div>
          <div className="flex rounded-lg border overflow-hidden">
            {BG_MODELS.map((m) => (
              <button
                key={m.value}
                type="button"
                aria-pressed={model === m.value}
                onClick={() => !isQueueRunning && setModel(m.value)}
                disabled={isQueueRunning}
                className={cn(
                  "flex-1 py-2 px-2 text-xs font-medium transition-colors border-r last:border-r-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                  model === m.value
                    ? "bg-primary text-primary-foreground"
                    : "bg-background text-muted-foreground hover:text-foreground",
                  isQueueRunning && "opacity-60 cursor-not-allowed",
                )}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {isQueueRunning ? (
          <div className="flex flex-col gap-2 pt-1">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="flex items-center gap-2 text-muted-foreground min-w-0">
                {phase === "starting" ? (
                  <Loader2 size={14} className="animate-spin text-blue-500 shrink-0" />
                ) : (
                  <Sparkles size={14} className="animate-pulse text-blue-500 shrink-0" />
                )}
                <span className="truncate">
                  {queuePrefix}
                  {phaseLabel[phase]}
                </span>
              </span>
              {phase === "downloading" && (
                <span className="font-mono font-medium tabular-nums shrink-0">{progress}%</span>
              )}
            </div>
            {phase === "starting" ? (
              <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                <div className="h-full bg-primary/40 animate-pulse rounded-full w-full" />
              </div>
            ) : (
              <Progress value={phase === "inferring" ? 100 : progress} className="h-1.5" />
            )}
          </div>
        ) : (
          <div className="flex items-center gap-2 flex-wrap pt-1">
            {pendingCount > 0 ? (
              <Button size="sm" onClick={() => runQueue(model)}>
                <Sparkles size={14} />
                {items.length > 1
                  ? `Processar fila (${pendingCount})`
                  : "Remover Fundo"}
              </Button>
            ) : (
              selected && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => runQueue(model, [selected.id])}
                >
                  <RefreshCw size={14} /> Refazer
                </Button>
              )
            )}
            <div className="flex-1" />
            <Button
              variant="outline"
              size="sm"
              onClick={copySelected}
              disabled={!selected?.resultUrl}
            >
              <Copy size={14} /> Copiar
            </Button>
            {doneItems.length > 1 ? (
              <Button size="sm" onClick={downloadAllDone}>
                <Download size={14} /> Baixar tudo ({doneItems.length})
              </Button>
            ) : (
              <Button
                size="sm"
                onClick={() => selected && downloadItem(selected)}
                disabled={!selected?.resultUrl}
              >
                <Download size={14} /> Baixar
              </Button>
            )}
          </div>
        )}
      </ControlsBar>

      {/* Queue strip when 2+ images are loaded */}
      {items.length > 1 && (
        <div className="rounded-xl border bg-muted/20 px-3.5 py-2.5 flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs text-muted-foreground tabular-nums">
            <span>
              Fila: <strong className="text-foreground">{doneItems.length}/{items.length}</strong>{" "}
              concluída{doneItems.length !== 1 ? "s" : ""}
            </span>
            <span className="text-[11px]">Cole (Ctrl+V) ou arraste para adicionar</span>
          </div>
          <div className="flex gap-2.5 overflow-x-auto p-2 -mx-1">
            {items.map((item) => {
              const isSelected = selected?.id === item.id;
              return (
                <div key={item.id} className="relative group shrink-0">
                  <button
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    title={item.file.name}
                    className={cn(
                      "relative size-14 rounded-lg border overflow-hidden transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      isSelected
                        ? "ring-2 ring-primary ring-offset-2 ring-offset-background border-primary"
                        : "border-border hover:border-foreground/40",
                    )}
                    style={item.resultUrl ? CHECKERBOARD : undefined}
                  >
                    <QueueThumbImage file={item.file} resultUrl={item.resultUrl} />
                    {item.status === "processing" && (
                      <div className="absolute inset-0 bg-background/60 backdrop-blur-[1px] flex items-center justify-center">
                        <Loader2 size={16} className="animate-spin text-primary" />
                      </div>
                    )}
                    {item.status === "done" && (
                      <span className="absolute bottom-1 right-1 size-4 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-sm">
                        <Check size={10} weight="bold" />
                      </span>
                    )}
                    {item.status === "error" && (
                      <span className="absolute bottom-1 right-1 size-4 rounded-full bg-destructive text-white flex items-center justify-center shadow-sm">
                        <WarningCircle size={10} weight="bold" />
                      </span>
                    )}
                  </button>
                  {processingItemId !== item.id && (
                    <button
                      type="button"
                      aria-label={`Remover ${item.file.name} da fila`}
                      onClick={() => removeItem(item.id)}
                      title="Remover da fila"
                      className="absolute -top-1.5 -right-1.5 size-4 rounded-full bg-zinc-900 text-white border border-white/20 flex items-center justify-center opacity-85 group-hover:opacity-100 hover:bg-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-all"
                    >
                      <X size={10} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {selected && (
        <ZoomCompare
          originalSrc={selectedPreviewUrl}
          resultSrc={selected.resultUrl}
          originalLabel={items.length > 1 ? `Original · ${selected.file.name}` : "Original"}
          resultLabel="Sem fundo"
          checkerboardOriginal={false}
          checkerboardResult={!!selected.resultUrl}
          resultDimmed={selected.status === "processing"}
          resultPlaceholder={
            selected.status === "processing" ? (
              <div className="flex flex-col items-center gap-2 text-muted-foreground p-6">
                <Sparkles size={28} className="text-blue-500 animate-pulse" />
                <span className="text-xs">{phaseLabel[phase]}</span>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2 text-muted-foreground/60 p-6 text-center">
                <SelectionBackground size={28} />
                <span className="text-xs">
                  {items.length > 1
                    ? "Clique em \"Processar fila\" para remover o fundo uma por uma"
                    : "Clique em \"Remover Fundo\" para processar"}
                </span>
                <span className="text-[11px] text-muted-foreground/50">
                  Cole (Ctrl+V) ou arraste mais imagens para montar uma fila
                </span>
              </div>
            )
          }
        />
      )}
    </div>
  );
}
