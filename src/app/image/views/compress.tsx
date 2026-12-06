"use client";

import { useState, useEffect, useRef } from "react";
import { DownloadSimple as Download, Trash as Trash2, Check, X, ArrowRight, FileArrowDown as ImageDown } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Spinner } from "@/components/spinner";
import { type BatchItem } from "../types";
import { fmt } from "../helpers";
import { BackBtn, ControlsBar, ImageDropZone } from "../shared";

type OutputFormat = "original" | "image/jpeg" | "image/webp" | "image/png";

const FORMAT_OPTIONS: { value: OutputFormat; label: string }[] = [
  { value: "image/jpeg", label: "JPEG" },
  { value: "image/webp", label: "WEBP" },
  { value: "image/png",  label: "PNG" },
  { value: "original",   label: "Original" },
];

function compressOne(file: File, quality: number, format: OutputFormat): Promise<{ url: string; size: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new globalThis.Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext("2d")!;
      const mime = format === "original" ? file.type || "image/jpeg" : format;
      if (mime === "image/jpeg") {
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      ctx.drawImage(img, 0, 0);
      const q = mime === "image/png" ? undefined : quality / 100;
      canvas.toBlob(
        (blob) => {
          URL.revokeObjectURL(url);
          if (!blob) {
            reject(new Error("failed"));
            return;
          }
          resolve({ url: URL.createObjectURL(blob), size: blob.size });
        },
        mime,
        q,
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("load"));
    };
    img.src = url;
  });
}

function FileThumb({ file }: { file: File }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  if (!url) return <div className="h-11 w-11 rounded-lg border bg-muted shrink-0" />;
  return <img src={url} alt={file.name} className="h-11 w-11 object-cover rounded-lg border shrink-0" />;
}

export function CompressView({ initialFiles, onBack }: { initialFiles: File[]; onBack: () => void }) {
  const [items, setItems] = useState<BatchItem[]>(() =>
    initialFiles.map((file) => ({
      id: `${file.name}-${Date.now()}-${Math.random()}`,
      file,
      previewUrl: "",
      status: "idle" as const,
    })),
  );
  const [quality, setQuality] = useState(82);
  const [format, setFormat] = useState<OutputFormat>("image/jpeg");
  const [processing, setProcessing] = useState(false);
  const resultUrlsRef = useRef<Set<string>>(new Set());
  const seenInitialRef = useRef<Set<File>>(new Set(initialFiles));

  useEffect(() => {
    const added = initialFiles.filter((f) => !seenInitialRef.current.has(f));
    if (added.length === 0) return;
    added.forEach((f) => seenInitialRef.current.add(f));
    setItems((prev) => [
      ...prev,
      ...added.map((file) => ({
        id: `${file.name}-${Date.now()}-${Math.random()}`,
        file,
        previewUrl: "",
        status: "idle" as const,
      })),
    ]);
  }, [initialFiles]);

  useEffect(() => {
    const urls = resultUrlsRef.current;
    return () => {
      urls.forEach((u) => URL.revokeObjectURL(u));
      urls.clear();
    };
  }, []);

  const addFiles = (files: File[]) =>
    setItems((prev) => [
      ...prev,
      ...files.map((file) => ({
        id: `${file.name}-${Date.now()}-${Math.random()}`,
        file,
        previewUrl: "",
        status: "idle" as const,
      })),
    ]);

  const remove = (id: string) =>
    setItems((prev) => {
      const item = prev.find((i) => i.id === id);
      if (item?.resultUrl) {
        URL.revokeObjectURL(item.resultUrl);
        resultUrlsRef.current.delete(item.resultUrl);
      }
      return prev.filter((i) => i.id !== id);
    });

  const processAll = async () => {
    setProcessing(true);
    for (const item of items) {
      setItems((p) => p.map((i) => (i.id === item.id ? { ...i, status: "processing" } : i)));
      try {
        const { url, size } = await compressOne(item.file, quality, format);
        resultUrlsRef.current.add(url);
        setItems((p) => p.map((i) => (i.id === item.id ? { ...i, status: "done", resultUrl: url, resultSize: size } : i)));
      } catch {
        setItems((p) => p.map((i) => (i.id === item.id ? { ...i, status: "error" } : i)));
      }
    }
    setProcessing(false);
    toast.success("Compressão concluída!");
  };

  const downloadOne = (item: BatchItem) => {
    if (!item.resultUrl) return;
    const ext =
      format === "image/webp"
        ? "webp"
        : format === "image/png"
          ? "png"
          : format === "image/jpeg"
            ? "jpg"
            : item.file.name.split(".").pop() ?? "jpg";
    Object.assign(document.createElement("a"), {
      href: item.resultUrl,
      download: `${item.file.name.replace(/\.[^.]+$/, "")}.${ext}`,
    }).click();
  };

  const downloadAll = () => items.filter((i) => i.resultUrl).forEach(downloadOne);

  const doneItems = items.filter((i) => i.resultSize != null);
  const totalBefore = doneItems.reduce((s, i) => s + i.file.size, 0);
  const totalAfter = doneItems.reduce((s, i) => s + (i.resultSize ?? 0), 0);
  const totalDelta = totalBefore > 0 ? Math.round(((totalAfter - totalBefore) / totalBefore) * 100) : null;

  return (
    <div className="flex flex-col gap-5">
      <BackBtn onClick={onBack} />
      <ControlsBar>
        <div className="grid sm:grid-cols-2 gap-4 items-end">
          <div className="flex flex-col gap-2">
            <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
              Formato de saída
            </Label>
            <div className="flex rounded-lg border overflow-hidden h-9">
              {FORMAT_OPTIONS.map((f) => (
                <button
                  key={f.value}
                  type="button"
                  onClick={() => setFormat(f.value)}
                  className={cn(
                    "flex-1 text-xs font-medium transition-colors border-r last:border-r-0",
                    format === f.value
                      ? "bg-primary text-primary-foreground"
                      : "bg-background text-muted-foreground hover:text-foreground",
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex justify-between items-center">
              <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                Qualidade
              </Label>
              <span className="font-mono text-xs text-foreground">
                {format === "image/png" ? "Sem perda" : `${quality}%`}
              </span>
            </div>
            <div className="h-9 flex items-center">
              <Slider
                min={10}
                max={100}
                step={1}
                disabled={format === "image/png"}
                value={[quality]}
                onValueChange={([v]) => setQuality(v)}
                className={cn(format === "image/png" && "opacity-40")}
              />
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap pt-1 border-t border-border/50">
          <span className="text-xs text-muted-foreground">
            {doneItems.length > 0 && totalDelta !== null ? (
              <>
                {fmt(totalBefore)} → <strong className="text-foreground">{fmt(totalAfter)}</strong>{" "}
                <span className={totalDelta <= 0 ? "text-green-500 font-medium" : "text-yellow-500 font-medium"}>
                  ({totalDelta > 0 ? `+${totalDelta}%` : `${totalDelta}%`})
                </span>
              </>
            ) : (
              `${items.length} ${items.length === 1 ? "imagem" : "imagens"} na fila`
            )}
          </span>
          <div className="flex-1" />
          <Button
            variant={doneItems.length > 0 ? "outline" : "default"}
            size="sm"
            onClick={processAll}
            disabled={processing || items.length === 0}
          >
            {processing ? <Spinner className="size-3.5" /> : <ImageDown size={14} />}
            {items.length > 1 ? `Comprimir (${items.length})` : "Comprimir"}
          </Button>
          <Button
            variant={doneItems.length > 0 ? "default" : "outline"}
            size="sm"
            onClick={downloadAll}
            disabled={doneItems.length === 0}
          >
            <Download size={14} /> {doneItems.length > 1 ? `Baixar tudo (${doneItems.length})` : "Baixar"}
          </Button>
        </div>
      </ControlsBar>

      <div className="flex flex-col gap-2">
        {items.map((item) => {
          const deltaPct =
            item.resultSize != null && item.file.size > 0
              ? Math.round(((item.resultSize - item.file.size) / item.file.size) * 100)
              : null;

          return (
            <div
              key={item.id}
              className="flex items-center gap-3 p-2.5 border rounded-xl bg-muted/20 hover:bg-muted/35 transition-colors"
            >
              <FileThumb file={item.file} />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{item.file.name}</p>
                <div className="text-xs text-muted-foreground flex items-center gap-1.5 flex-wrap mt-0.5">
                  <span>{fmt(item.file.size)}</span>
                  {item.resultSize != null && (
                    <>
                      <ArrowRight size={10} className="text-muted-foreground/60" />
                      <span className="text-foreground font-medium">{fmt(item.resultSize)}</span>
                      {deltaPct !== null && (
                        <Badge
                          variant="outline"
                          className={cn(
                            "text-[10px] px-1.5 py-0 h-4",
                            deltaPct <= 0
                              ? "border-green-600/40 text-green-600 bg-green-600/10"
                              : "border-red-500/40 text-red-500 bg-red-500/10",
                          )}
                        >
                          {deltaPct > 0 ? `+${deltaPct}%` : `${deltaPct}%`}
                        </Badge>
                      )}
                    </>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {item.status === "processing" && <Spinner className="size-3.5" />}
                {item.status === "done" && <Check size={14} className="text-green-500" />}
                {item.status === "error" && <X size={14} className="text-red-500" />}
                {item.resultUrl && (
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => downloadOne(item)}>
                    <Download size={13} />
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-muted-foreground hover:text-destructive"
                  onClick={() => remove(item.id)}
                >
                  <Trash2 size={13} />
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      <ImageDropZone onFiles={addFiles} compact multiple />
    </div>
  );
}
