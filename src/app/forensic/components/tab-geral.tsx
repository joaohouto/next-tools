"use client";

import { useState } from "react";
import {
  FileText,
  Hash,
  ChartBar as BarChart2,
  Fingerprint,
  Eye,
  CheckCircle,
  XCircle,
  ArrowRight,
  X,
} from "@phosphor-icons/react";
import {
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
  ResponsiveContainer,
} from "recharts";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { formatBytes, cn } from "@/lib/utils";
import type { ForensicResult, EntropyProfilePoint } from "../forensic-types";
import { Row, HashRow, SectionTitle } from "./ui-primitives";

function HistogramChart({ histogram }: { histogram: { r: number[]; g: number[]; b: number[] } }) {
  const data = Array.from({ length: 64 }, (_, i) => {
    const bin = i * 4;
    const r = histogram.r.slice(bin, bin + 4).reduce((a, b) => a + b, 0);
    const g = histogram.g.slice(bin, bin + 4).reduce((a, b) => a + b, 0);
    const b = histogram.b.slice(bin, bin + 4).reduce((a, b) => a + b, 0);
    return { bin, r, g, b };
  });

  return (
    <ResponsiveContainer width="100%" height={140}>
      <BarChart data={data} margin={{ top: 4, right: 4, left: -20, bottom: 0 }} barSize={3} barCategoryGap={0}>
        <XAxis dataKey="bin" tick={false} axisLine={false} tickLine={false} />
        <YAxis tick={{ fontSize: 9 }} axisLine={false} tickLine={false} />
        <Tooltip contentStyle={{ fontSize: 11 }} labelFormatter={(v) => `Valor ${v}–${Number(v) + 3}`} />
        <Bar dataKey="r" fill="#ef4444" opacity={0.8} />
        <Bar dataKey="g" fill="#22c55e" opacity={0.8} />
        <Bar dataKey="b" fill="#3b82f6" opacity={0.8} />
      </BarChart>
    </ResponsiveContainer>
  );
}

function EntropyChart({
  profile,
  onJumpToHex,
}: {
  profile: EntropyProfilePoint[];
  onJumpToHex?: (offset: number) => void;
}) {
  if (profile.length < 2) return null;

  return (
    <div className="py-2">
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-muted-foreground text-xs font-medium">Perfil de Entropia ao longo do arquivo</span>
        {onJumpToHex && (
          <span className="text-[11px] text-muted-foreground">Clique em um ponto para abrir no Hex</span>
        )}
      </div>
      <div className="rounded-md border p-2 bg-muted/10">
        <ResponsiveContainer width="100%" height={130}>
          <AreaChart
            data={profile}
            margin={{ top: 6, right: 8, left: -22, bottom: 0 }}
            onClick={(state) => {
              const pt = state?.activePayload?.[0]?.payload as EntropyProfilePoint | undefined;
              if (pt && onJumpToHex) onJumpToHex(pt.offset);
            }}
          >
            <XAxis
              dataKey="offset"
              tick={{ fontSize: 9 }}
              tickFormatter={(v) => formatBytes(Number(v))}
              axisLine={false}
              tickLine={false}
            />
            <YAxis domain={[0, 8]} ticks={[0, 4, 7.5, 8]} tick={{ fontSize: 9 }} axisLine={false} tickLine={false} />
            <Tooltip
              contentStyle={{ fontSize: 11 }}
              labelFormatter={(v) => `Offset 0x${Number(v).toString(16).toUpperCase()} (${formatBytes(Number(v))})`}
              formatter={(v) => [`${Number(v).toFixed(3)} bits/byte`, "Entropia"]}
            />
            <ReferenceLine y={7.5} stroke="#ef4444" strokeDasharray="3 3" strokeOpacity={0.7} />
            <Area
              type="monotone"
              dataKey="entropy"
              stroke="#6366f1"
              fill="#6366f1"
              fillOpacity={0.2}
              strokeWidth={1.5}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export function TabGeral({
  result,
  onJumpToHex,
}: {
  result: ForensicResult;
  onJumpToHex?: (offset: number) => void;
}) {
  const { basic, imageAnalysis, entropyRegions } = result;
  const [expectedHash, setExpectedHash] = useState("");

  if (!basic) return null;

  const cleanInput = expectedHash.trim().toLowerCase().replace(/[^a-f0-9]/g, "");
  const matchedAlgo: "MD5" | "SHA-1" | "SHA-256" | null =
    cleanInput.length > 0
      ? cleanInput === basic.md5
        ? "MD5"
        : cleanInput === basic.sha1
          ? "SHA-1"
          : cleanInput === basic.sha256
            ? "SHA-256"
            : null
      : null;

  const entropyColor =
    basic.entropy > 7.2 ? "text-destructive" : basic.entropy > 5 ? "text-yellow-500" : "text-green-500";

  return (
    <div className="space-y-1">
      <SectionTitle icon={<FileText size={14} />}>Informações do Arquivo</SectionTitle>
      <Row label="Nome" value={basic.name} />
      <Row label="Tamanho" value={`${formatBytes(basic.size)} (${basic.size.toLocaleString("pt-BR")} bytes)`} />
      <Row label="Tipo MIME" value={basic.type} />
      <Row label="Extensão" value={basic.extension || "—"} />
      <Row label="Modificado em" value={basic.lastModified.toLocaleString("pt-BR")} />

      <SectionTitle icon={<Hash size={14} />}>Hashes Criptográficos</SectionTitle>
      <HashRow label="MD5" value={basic.md5} matched={matchedAlgo === "MD5"} />
      <HashRow label="SHA-1" value={basic.sha1} matched={matchedAlgo === "SHA-1"} />
      <HashRow label="SHA-256" value={basic.sha256} matched={matchedAlgo === "SHA-256"} />

      {/* Hash Verifier */}
      <div className="pt-2 pb-1">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
          <div className="relative flex-1">
            <Input
              value={expectedHash}
              onChange={(e) => setExpectedHash(e.target.value)}
              aria-label="Hash esperado para verificação"
              placeholder="Colar hash esperado (MD5, SHA-1 ou SHA-256) para verificar…"
              className="h-8 text-xs font-mono pr-7"
            />
            {expectedHash && (
              <button
                type="button"
                aria-label="Limpar hash"
                onClick={() => setExpectedHash("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground rounded p-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X size={12} />
              </button>
            )}
          </div>
          {cleanInput.length > 0 && (
            matchedAlgo ? (
              <Badge
                variant="outline"
                className="border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs shrink-0 gap-1"
              >
                <CheckCircle size={13} />
                Corresponde ({matchedAlgo})
              </Badge>
            ) : (
              <Badge variant="destructive" className="text-xs shrink-0 gap-1">
                <XCircle size={13} />
                Não corresponde
              </Badge>
            )
          )}
        </div>
      </div>

      <SectionTitle icon={<BarChart2 size={14} />}>Análise de Entropia</SectionTitle>
      <div className="flex flex-col sm:flex-row sm:items-start gap-1 py-2 border-b border-border/50">
        <span className="text-muted-foreground text-xs font-medium w-44 shrink-0 pt-0.5">Entropia de Shannon</span>
        <div className="flex items-center gap-2 flex-wrap tabular-nums">
          <span className={cn("text-sm font-mono", entropyColor)}>{basic.entropy.toFixed(3)} bits/byte</span>
          {entropyRegions && (
            <span className="text-xs text-muted-foreground">
              (pico: {entropyRegions.maxWindowEntropy.toFixed(3)} em janelas de {formatBytes(entropyRegions.windowSize)})
            </span>
          )}
        </div>
      </div>
      {entropyRegions && entropyRegions.profile.length > 1 && (
        <EntropyChart profile={entropyRegions.profile} onJumpToHex={onJumpToHex} />
      )}

      <SectionTitle icon={<Fingerprint size={14} />}>Assinatura de Arquivo</SectionTitle>
      <div className="flex flex-col sm:flex-row sm:items-center gap-1 py-2 border-b border-border/50">
        <span className="text-muted-foreground text-xs font-medium w-44 shrink-0">Magic bytes</span>
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-mono tabular-nums break-all">{basic.signature.magicBytes}</span>
          {onJumpToHex && (
            <button
              type="button"
              onClick={() => onJumpToHex(0)}
              className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline underline-offset-2 shrink-0 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Ver no Hex
              <ArrowRight size={11} />
            </button>
          )}
        </div>
      </div>
      <Row label="Tipo detectado" value={basic.signature.detectedType} />
      <Row label="Tipo declarado" value={basic.signature.declaredType} />
      <div className="flex items-center gap-2 py-2 flex-wrap">
        <span className="text-muted-foreground text-xs font-medium w-44 shrink-0">Correspondência</span>
        {basic.signature.match ? (
          <Badge
            variant="outline"
            className="border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs"
          >
            MIME Válido
          </Badge>
        ) : (
          <Badge variant="destructive" className="text-xs">MIME Incompatível</Badge>
        )}
        {basic.signature.extensionMatch ? (
          <Badge
            variant="outline"
            className="border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs"
          >
            Extensão Válida
          </Badge>
        ) : (
          <Badge variant="destructive" className="text-xs">Extensão Incompatível</Badge>
        )}
      </div>

      {imageAnalysis && (
        <>
          <SectionTitle icon={<Eye size={14} />}>Análise de Imagem</SectionTitle>
          <Row label="Dimensões" value={`${imageAnalysis.width} × ${imageAnalysis.height} px`} />
          <Row label="Canal R (médio)" value={`${imageAnalysis.rgbDistribution.r}%`} />
          <Row label="Canal G (médio)" value={`${imageAnalysis.rgbDistribution.g}%`} />
          <Row label="Canal B (médio)" value={`${imageAnalysis.rgbDistribution.b}%`} />
          <div className="py-2">
            <span className="text-muted-foreground text-xs font-medium block mb-1.5">Cores dominantes</span>
            <div className="flex gap-1.5 flex-wrap">
              {imageAnalysis.dominantColors.map((c) => (
                <div key={c} className="flex items-center gap-1">
                  <div className="w-5 h-5 rounded border border-border" style={{ background: c }} />
                  <span className="text-xs font-mono">{c}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="py-2">
            <span className="text-muted-foreground text-xs font-medium block mb-1.5">Histograma RGB</span>
            <HistogramChart histogram={imageAnalysis.histogram} />
          </div>
        </>
      )}
    </div>
  );
}
