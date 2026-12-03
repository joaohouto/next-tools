"use client";

import { useState, useEffect, useRef } from "react";
import {
  DownloadSimple as Download,
  Copy,
  ArrowsClockwise as RefreshCw,
  Sparkle as Sparkles,
  SpinnerGap as Loader2,
  SelectionBackground,
} from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useLocalStorage } from "@/hooks/use-local-storage";
import { BackBtn, ControlsBar } from "../shared";
import { ZoomCompare } from "../loupe";

type BgModel = "isnet_quint8" | "isnet_fp16" | "isnet";
type BgPhase = "idle" | "starting" | "downloading" | "inferring";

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

export function RemoveBgView({
  file,
  onBack,
}: {
  file: File;
  onBack: () => void;
}) {
  const [previewUrl, setPreviewUrl] = useState("");
  const [result, setResult] = useState<string | null>(null);
  const [phase, setPhase] = useState<BgPhase>("idle");
  const [progress, setProgress] = useState(0);
  const resultUrlRef = useRef<string | null>(null);
  const runRef = useRef(0);
  const [model, setModel] = useLocalStorage<BgModel>("remove-bg-model", "isnet_quint8");

  useEffect(() => {
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    return () => {
      if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
    };
  }, []);

  const doRemoveBg = async (m: BgModel) => {
    const id = ++runRef.current;
    setPhase("starting");
    setProgress(0);
    const seen = new Map<string, [number, number]>();
    try {
      const { removeBackground } = await import("@imgly/background-removal");
      const blob = await removeBackground(file, {
        model: m,
        progress: (key, current, total) => {
          if (runRef.current !== id) return;
          seen.set(key, [current, total]);
          let c = 0, t = 0;
          for (const [cur, tot] of seen.values()) { c += cur; t += tot; }
          if (t > 0) {
            const pct = Math.round((c / t) * 100);
            setProgress(pct);
            setPhase(pct < 100 ? "downloading" : "inferring");
          }
        },
      });
      if (runRef.current !== id) return;
      if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
      resultUrlRef.current = URL.createObjectURL(blob);
      setResult(resultUrlRef.current);
    } catch (err) {
      if (runRef.current !== id) return;
      console.error(err);
      toast.error("Erro ao remover fundo.");
    } finally {
      if (runRef.current === id) setPhase("idle");
    }
  };

  const download = () => {
    if (!result) return;
    Object.assign(document.createElement("a"), {
      href: result,
      download: `${file.name.replace(/\.[^.]+$/, "")}-sem-fundo.png`,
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

  const processing = phase !== "idle";
  const activeModel = BG_MODELS.find((m) => m.value === model);

  const phaseLabel: Record<BgPhase, string> = {
    idle: "",
    starting: "Preparando modelo…",
    downloading: `Baixando modelo… ${progress}%`,
    inferring: "Processando imagem…",
  };

  return (
    <div className="flex flex-col gap-6">
      <BackBtn onClick={onBack} />
      <ControlsBar>
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
              Modelo de IA
            </Label>
            {activeModel && (
              <span className="text-xs text-muted-foreground">
                {activeModel.hint} · {activeModel.size}
              </span>
            )}
          </div>
          <div className="flex rounded-lg border overflow-hidden">
            {BG_MODELS.map((m) => (
              <button
                key={m.value}
                type="button"
                onClick={() => !processing && setModel(m.value)}
                disabled={processing}
                className={cn(
                  "flex-1 py-2 px-2 text-xs font-medium transition-colors border-r last:border-r-0",
                  model === m.value
                    ? "bg-primary text-primary-foreground"
                    : "bg-background text-muted-foreground hover:text-foreground",
                  processing && "opacity-60 cursor-not-allowed",
                )}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {processing ? (
          <div className="flex flex-col gap-2 pt-1">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-2 text-muted-foreground">
                {phase === "starting" ? (
                  <Loader2 size={14} className="animate-spin text-blue-500" />
                ) : (
                  <Sparkles size={14} className="animate-pulse text-blue-500" />
                )}
                {phaseLabel[phase]}
              </span>
              {phase === "downloading" && (
                <span className="font-mono font-medium">{progress}%</span>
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
            {result ? (
              <Button variant="outline" size="sm" onClick={() => doRemoveBg(model)}>
                <RefreshCw size={14} /> Refazer
              </Button>
            ) : (
              <Button size="sm" onClick={() => doRemoveBg(model)}>
                <Sparkles size={14} /> Remover Fundo
              </Button>
            )}
            <div className="flex-1" />
            <Button variant="outline" size="sm" onClick={copy} disabled={!result}>
              <Copy size={14} /> Copiar
            </Button>
            <Button size="sm" onClick={download} disabled={!result}>
              <Download size={14} /> Baixar
            </Button>
          </div>
        )}
      </ControlsBar>

      <ZoomCompare
        originalSrc={previewUrl || null}
        resultSrc={result}
        originalLabel="Original"
        resultLabel="Sem fundo"
        checkerboardOriginal={false}
        checkerboardResult={!!result}
        resultDimmed={processing}
        resultPlaceholder={
          processing ? (
            <div className="flex flex-col items-center gap-2 text-muted-foreground p-6">
              <Sparkles size={28} className="text-blue-500 animate-pulse" />
              <span className="text-xs">{phaseLabel[phase]}</span>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2 text-muted-foreground/60 p-6 text-center">
              <SelectionBackground size={28} />
              <span className="text-xs">Clique em &ldquo;Remover Fundo&rdquo; para processar</span>
            </div>
          )
        }
      />
    </div>
  );
}
