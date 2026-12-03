import { NextResponse } from "next/server";
import {
  vectorize,
  optimize,
  ColorMode,
  Hierarchical,
  PathSimplifyMode,
  OptimizePreset,
  type Config,
} from "@neplex/vectorizer";

export const runtime = "nodejs";

const MAX_FILE_BYTES = 15 * 1024 * 1024; // 15 MB

function clampInt(val: FormDataEntryValue | null, fallback: number, min: number, max: number): number {
  if (typeof val !== "string" || val.trim() === "") return fallback;
  const n = Math.round(Number(val));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function ensureSvgViewBox(svg: string): string {
  return svg.replace(/<svg\b([^>]*)>/i, (full, attrs: string) => {
    if (/\bviewBox\s*=/i.test(attrs)) return full;
    const wMatch = attrs.match(/\bwidth\s*=\s*["']([\d.]+)(?:px)?["']/i);
    const hMatch = attrs.match(/\bheight\s*=\s*["']([\d.]+)(?:px)?["']/i);
    if (!wMatch || !hMatch) return full;
    return `<svg${attrs} viewBox="0 0 ${wMatch[1]} ${hMatch[1]}">`;
  });
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Nenhuma imagem enviada." }, { status: 400 });
    }
    if (file.size === 0) {
      return NextResponse.json({ error: "Arquivo vazio." }, { status: 400 });
    }
    if (file.size > MAX_FILE_BYTES) {
      return NextResponse.json(
        { error: "Imagem muito grande (máximo 15 MB)." },
        { status: 413 },
      );
    }

    const colorModeStr = String(formData.get("colorMode") ?? "color");
    const hierarchicalStr = String(formData.get("hierarchical") ?? "stacked");
    const modeStr = String(formData.get("mode") ?? "spline");
    const shouldOptimize = formData.get("optimize") !== "false";

    const config: Config = {
      colorMode: colorModeStr === "binary" ? ColorMode.Binary : ColorMode.Color,
      hierarchical: hierarchicalStr === "cutout" ? Hierarchical.Cutout : Hierarchical.Stacked,
      mode:
        modeStr === "polygon"
          ? PathSimplifyMode.Polygon
          : modeStr === "none"
            ? PathSimplifyMode.None
            : PathSimplifyMode.Spline,
      filterSpeckle: clampInt(formData.get("filterSpeckle"), 4, 0, 64),
      colorPrecision: clampInt(formData.get("colorPrecision"), 6, 1, 8),
      layerDifference: clampInt(formData.get("layerDifference"), 16, 1, 128),
      cornerThreshold: clampInt(formData.get("cornerThreshold"), 60, 0, 180),
      lengthThreshold: clampInt(formData.get("lengthThreshold"), 4, 1, 10),
      maxIterations: 10,
      spliceThreshold: 45,
      pathPrecision: clampInt(formData.get("pathPrecision"), 2, 1, 8),
    };

    const buffer = Buffer.from(await file.arrayBuffer());
    let svg = await vectorize(buffer, config);

    if (shouldOptimize) {
      try {
        svg = await optimize(svg, { preset: OptimizePreset.Default });
      } catch {
        // Fallback to unoptimized SVG if OXVG optimizer fails on edge-case output
      }
    }

    svg = ensureSvgViewBox(svg);

    return NextResponse.json({
      svg,
      size: Buffer.byteLength(svg, "utf8"),
    });
  } catch (err) {
    console.error("[api/vectorize]", err);
    const message = err instanceof Error ? err.message : "Erro ao vetorizar imagem.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
