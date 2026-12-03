"use client";

import { useState, useEffect, useCallback } from "react";
import { DownloadSimple as Download, Copy, Eyedropper as Pipette } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { toast } from "sonner";
import { useDebounce } from "@/hooks/use-debounce";
import { fileToDataUrl, loadImage } from "../helpers";
import { BackBtn, ControlsBar } from "../shared";
import { ZoomCompare } from "../loupe";
import { Spinner } from "@/components/spinner";

export function RemoveColorView({
  file,
  onBack,
}: {
  file: File;
  onBack: () => void;
}) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [color, setColor] = useState("#ffffff");
  const [threshold, setThreshold] = useState(30);
  const debouncedThreshold = useDebounce(threshold, 250);
  const [processing, setProcessing] = useState(false);
  const [picking, setPicking] = useState(false);

  const removeColor = useCallback((image: HTMLImageElement, thr: number, hex: string) => {
    if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return;
    setProcessing(true);
    requestAnimationFrame(() => {
      const canvas = document.createElement("canvas");
      canvas.width = image.width;
      canvas.height = image.height;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(image, 0, 0);
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const d = data.data;
      const tr = parseInt(hex.slice(1, 3), 16);
      const tg = parseInt(hex.slice(3, 5), 16);
      const tb = parseInt(hex.slice(5, 7), 16);
      const thrSq = thr * thr;
      for (let i = 0; i < d.length; i += 4) {
        const dr = d[i] - tr;
        const dg = d[i + 1] - tg;
        const db = d[i + 2] - tb;
        if (dr * dr + dg * dg + db * db < thrSq) d[i + 3] = 0;
      }
      ctx.putImageData(data, 0, 0);
      setResult(canvas.toDataURL("image/png"));
      setProcessing(false);
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    fileToDataUrl(file).then(async (src) => {
      const loaded = await loadImage(src);
      if (cancelled) return;
      setImg(loaded);
      removeColor(loaded, threshold, color);
    });
    return () => {
      cancelled = true;
    };
  }, [file]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (img) removeColor(img, debouncedThreshold, color);
  }, [debouncedThreshold, color, img, removeColor]);

  const handlePickAt = useCallback(
    (nx: number, ny: number) => {
      if (!picking || !img) return;
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(img, 0, 0);
      const x = Math.min(img.width - 1, Math.max(0, Math.floor(nx * img.width)));
      const y = Math.min(img.height - 1, Math.max(0, Math.floor(ny * img.height)));
      const [r, g, b] = ctx.getImageData(x, y, 1, 1).data;
      const hex = "#" + [r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("");
      setColor(hex);
      setPicking(false);
      toast.success(`Cor selecionada: ${hex.toUpperCase()}`);
    },
    [picking, img],
  );

  const download = () => {
    if (!result) return;
    Object.assign(document.createElement("a"), {
      href: result,
      download: `${file.name.replace(/\.[^.]+$/, "")}-sem-cor.png`,
    }).click();
  };

  const copy = async () => {
    if (!result) return;
    try {
      const blob = await fetch(result).then((r) => r.blob());
      await navigator.clipboard.write([new ClipboardItem({ [blob.type]: blob })]);
      toast.success("Copiado!");
    } catch {
      toast.error("Erro ao copiar.");
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <BackBtn onClick={onBack} />
      <ControlsBar>
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex-1 flex flex-col gap-2">
            <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
              Cor para remover
            </Label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={/^#[0-9a-fA-F]{6}$/.test(color) ? color : "#ffffff"}
                onChange={(e) => setColor(e.target.value)}
                className="w-9 h-9 rounded-lg cursor-pointer border bg-transparent"
              />
              <Input
                type="text"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="flex-1 font-mono h-9"
                placeholder="#ffffff"
              />
              <Button
                variant={picking ? "default" : "outline"}
                size="sm"
                className="h-9"
                onClick={() => setPicking((p) => !p)}
              >
                <Pipette size={14} />
                <span className="hidden sm:inline">{picking ? "Cancelar" : "Conta-gotas"}</span>
              </Button>
            </div>
          </div>
          <div className="flex gap-2 sm:items-end flex-wrap">
            <div className="flex-1 sm:hidden" />
            <Button variant="outline" size="sm" onClick={copy} disabled={!result || processing}>
              <Copy size={14} /> Copiar
            </Button>
            <Button size="sm" onClick={download} disabled={!result || processing}>
              <Download size={14} /> Baixar
            </Button>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex justify-between items-center">
            <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
              Tolerância
            </Label>
            <span className="font-mono text-xs text-foreground">{threshold}</span>
          </div>
          <Slider
            min={0}
            max={150}
            step={1}
            value={[threshold]}
            onValueChange={([v]) => setThreshold(v)}
          />
        </div>
      </ControlsBar>

      {img && (
        <ZoomCompare
          originalSrc={img.src}
          resultSrc={result}
          originalLabel={picking ? "Original — clique para capturar a cor" : "Original"}
          resultLabel="Sem cor"
          checkerboardOriginal={false}
          checkerboardResult
          resultDimmed={processing}
          originalHighlight={picking}
          onOriginalClick={picking ? handlePickAt : undefined}
          resultHeaderExtra={processing ? <Spinner className="size-3" /> : undefined}
        />
      )}
    </div>
  );
}
