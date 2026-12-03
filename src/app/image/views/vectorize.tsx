"use client";

import { useState, useEffect, useRef } from "react";
import { DownloadSimple as Download, Copy } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { toast } from "sonner";
import { useDebounce } from "@/hooks/use-debounce";
import { cn } from "@/lib/utils";
import { fileToDataUrl, fmt, loadImage } from "../helpers";
import { BackBtn, ControlsBar } from "../shared";
import { ZoomCompare } from "../loupe";
import { Spinner } from "@/components/spinner";

type PresetKey = "poster" | "photo" | "bw" | "custom";
type ColorModeOption = "color" | "binary";
type CurveModeOption = "spline" | "polygon" | "none";
type HierarchicalOption = "stacked" | "cutout";

interface VectorizeOptions {
  colorMode: ColorModeOption;
  hierarchical: HierarchicalOption;
  mode: CurveModeOption;
  colorPrecision: number;
  filterSpeckle: number;
  layerDifference: number;
  cornerThreshold: number;
  optimize: boolean;
}

const PRESETS: Record<Exclude<PresetKey, "custom">, { label: string; config: Omit<VectorizeOptions, "optimize"> }> = {
  poster: {
    label: "Pôster / Logo",
    config: {
      colorMode: "color",
      hierarchical: "stacked",
      mode: "spline",
      colorPrecision: 6,
      filterSpeckle: 4,
      layerDifference: 16,
      cornerThreshold: 60,
    },
  },
  photo: {
    label: "Foto",
    config: {
      colorMode: "color",
      hierarchical: "stacked",
      mode: "spline",
      colorPrecision: 8,
      filterSpeckle: 8,
      layerDifference: 28,
      cornerThreshold: 60,
    },
  },
  bw: {
    label: "Preto e Branco",
    config: {
      colorMode: "binary",
      hierarchical: "stacked",
      mode: "spline",
      colorPrecision: 6,
      filterSpeckle: 4,
      layerDifference: 16,
      cornerThreshold: 60,
    },
  },
};

export function VectorizeView({
  file,
  onBack,
}: {
  file: File;
  onBack: () => void;
}) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [svg, setSvg] = useState<string | null>(null);
  const [svgUrl, setSvgUrl] = useState<string | null>(null);
  const [svgSize, setSvgSize] = useState<number>(0);
  const [processing, setProcessing] = useState(false);

  const [preset, setPreset] = useState<PresetKey>("poster");
  const [options, setOptions] = useState<VectorizeOptions>({
    ...PRESETS.poster.config,
    optimize: true,
  });

  const debouncedOptions = useDebounce(options, 350);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!svg) {
      setSvgUrl(null);
      return;
    }
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
    setSvgUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [svg]);

  useEffect(() => {
    let cancelled = false;
    fileToDataUrl(file).then(async (src) => {
      const loaded = await loadImage(src);
      if (!cancelled) setImg(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, [file]);

  useEffect(() => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const run = async () => {
      setProcessing(true);
      try {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("colorMode", debouncedOptions.colorMode);
        formData.append("hierarchical", debouncedOptions.hierarchical);
        formData.append("mode", debouncedOptions.mode);
        formData.append("colorPrecision", String(debouncedOptions.colorPrecision));
        formData.append("filterSpeckle", String(debouncedOptions.filterSpeckle));
        formData.append("layerDifference", String(debouncedOptions.layerDifference));
        formData.append("cornerThreshold", String(debouncedOptions.cornerThreshold));
        formData.append("optimize", String(debouncedOptions.optimize));

        const res = await fetch("/api/vectorize", {
          method: "POST",
          body: formData,
          signal: controller.signal,
        });

        const data = (await res.json()) as { svg?: string; size?: number; error?: string };
        if (!res.ok || !data.svg) {
          throw new Error(data.error || "Erro ao vetorizar.");
        }

        if (!controller.signal.aborted) {
          setSvg(data.svg);
          setSvgSize(data.size ?? data.svg.length);
        }
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        console.error(err);
        toast.error(err instanceof Error ? err.message : "Erro ao vetorizar.");
      } finally {
        if (!controller.signal.aborted) setProcessing(false);
      }
    };

    run();
    return () => controller.abort();
  }, [file, debouncedOptions]);

  const applyPreset = (key: Exclude<PresetKey, "custom">) => {
    setPreset(key);
    setOptions((prev) => ({ ...PRESETS[key].config, optimize: prev.optimize }));
  };

  const updateOption = <K extends keyof VectorizeOptions>(key: K, value: VectorizeOptions[K]) => {
    if (key !== "optimize") setPreset("custom");
    setOptions((prev) => ({ ...prev, [key]: value }));
  };

  const download = () => {
    if (!svg) return;
    const baseName = file.name.replace(/\.[^.]+$/, "") || "vetorizada";
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    Object.assign(document.createElement("a"), {
      href: url,
      download: `${baseName}.svg`,
    }).click();
    URL.revokeObjectURL(url);
  };

  const copy = async () => {
    if (!svg) return;
    try {
      await navigator.clipboard.writeText(svg);
      toast.success("SVG copiado!");
    } catch {
      toast.error("Erro ao copiar.");
    }
  };

  const isColor = options.colorMode === "color";

  return (
    <div className="flex flex-col gap-6">
      <BackBtn onClick={onBack} />
      <ControlsBar>
        {/* Presets */}
        <div className="flex flex-col gap-2">
          <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
            Preset
          </Label>
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(PRESETS) as Array<Exclude<PresetKey, "custom">>).map((key) => (
              <Button
                key={key}
                type="button"
                size="sm"
                variant={preset === key ? "default" : "outline"}
                className="h-7 text-xs"
                onClick={() => applyPreset(key)}
              >
                {PRESETS[key].label}
              </Button>
            ))}
          </div>
        </div>

        {/* Mode toggles */}
        <div className="grid sm:grid-cols-3 gap-3">
          <div className="flex flex-col gap-1.5">
            <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
              Cor
            </Label>
            <div className="flex rounded-md border overflow-hidden h-8">
              {(["color", "binary"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => updateOption("colorMode", m)}
                  className={cn(
                    "flex-1 text-xs font-medium transition-colors",
                    options.colorMode === m
                      ? "bg-primary text-primary-foreground"
                      : "bg-background text-muted-foreground hover:text-foreground",
                  )}
                >
                  {m === "color" ? "Colorido" : "P&B"}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
              Curvas
            </Label>
            <div className="flex rounded-md border overflow-hidden h-8">
              {(["spline", "polygon", "none"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => updateOption("mode", m)}
                  className={cn(
                    "flex-1 text-xs font-medium transition-colors",
                    options.mode === m
                      ? "bg-primary text-primary-foreground"
                      : "bg-background text-muted-foreground hover:text-foreground",
                  )}
                >
                  {m === "spline" ? "Spline" : m === "polygon" ? "Polígono" : "Pixel"}
                </button>
              ))}
            </div>
          </div>

          {isColor && (
            <div className="flex flex-col gap-1.5">
              <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                Camadas
              </Label>
              <div className="flex rounded-md border overflow-hidden h-8">
                {(["stacked", "cutout"] as const).map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => updateOption("hierarchical", h)}
                    className={cn(
                      "flex-1 text-xs font-medium transition-colors",
                      options.hierarchical === h
                        ? "bg-primary text-primary-foreground"
                        : "bg-background text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {h === "stacked" ? "Empilhadas" : "Recorte"}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Fine-tuning sliders */}
        <div className="grid sm:grid-cols-2 gap-4">
          {isColor && (
            <div className="flex flex-col gap-2">
              <div className="flex justify-between text-xs">
                <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  Precisão de Cor
                </Label>
                <span className="font-mono text-foreground">{options.colorPrecision} bits</span>
              </div>
              <Slider
                min={1}
                max={8}
                step={1}
                value={[options.colorPrecision]}
                onValueChange={([v]) => updateOption("colorPrecision", v)}
              />
            </div>
          )}

          <div className="flex flex-col gap-2">
            <div className="flex justify-between text-xs">
              <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                Remover Ruído (Speckle)
              </Label>
              <span className="font-mono text-foreground">{options.filterSpeckle} px</span>
            </div>
            <Slider
              min={0}
              max={24}
              step={1}
              value={[options.filterSpeckle]}
              onValueChange={([v]) => updateOption("filterSpeckle", v)}
            />
          </div>

          {isColor && (
            <div className="flex flex-col gap-2">
              <div className="flex justify-between text-xs">
                <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  Diferença de Camadas
                </Label>
                <span className="font-mono text-foreground">{options.layerDifference}</span>
              </div>
              <Slider
                min={1}
                max={64}
                step={1}
                value={[options.layerDifference]}
                onValueChange={([v]) => updateOption("layerDifference", v)}
              />
            </div>
          )}

          <div className="flex flex-col gap-2">
            <div className="flex justify-between text-xs">
              <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                Suavização de Cantos
              </Label>
              <span className="font-mono text-foreground">{options.cornerThreshold}°</span>
            </div>
            <Slider
              min={10}
              max={120}
              step={5}
              value={[options.cornerThreshold]}
              onValueChange={([v]) => updateOption("cornerThreshold", v)}
            />
          </div>
        </div>

        {/* Bottom bar: OXVG optimize + actions */}
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer select-none">
            <Switch
              checked={options.optimize}
              onCheckedChange={(checked) => updateOption("optimize", checked)}
            />
            Otimizar SVG (OXVG)
          </label>
          <div className="flex-1" />
          {svgSize > 0 && !processing && (
            <span className="text-xs font-mono text-muted-foreground">
              {fmt(svgSize)}
            </span>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={copy}
            disabled={!svg || processing}
          >
            <Copy size={14} /> Copiar SVG
          </Button>
          <Button size="sm" onClick={download} disabled={!svg || processing}>
            <Download size={14} /> Baixar
          </Button>
        </div>
      </ControlsBar>

      {img && (
        <ZoomCompare
          originalSrc={img.src}
          resultSrc={svgUrl}
          originalLabel={`Original (${fmt(file.size)})`}
          resultLabel="Vetorizado (SVG)"
          checkerboardOriginal
          checkerboardResult
          resultDimmed={processing}
          resultHeaderExtra={processing ? <Spinner className="size-3" /> : undefined}
          resultPlaceholder={processing ? <Spinner className="size-6 text-black" /> : undefined}
        />
      )}
    </div>
  );
}
