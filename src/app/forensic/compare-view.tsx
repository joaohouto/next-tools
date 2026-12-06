"use client";

import { useState, useEffect } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { formatBytes, cn } from "@/lib/utils";
import type { ForensicResult } from "./forensic-types";
import { isImage, useObjectURL } from "./components/ui-primitives";

// ─── field extraction ─────────────────────────────────────────────────────────

interface FieldGroup {
  label: string;
  fields: Array<{ key: string; a: string | undefined; b: string | undefined }>;
}

function val(v: unknown): string | undefined {
  if (v === undefined || v === null || v === "") return undefined;
  return String(v);
}

function extractGroups(a: ForensicResult, b: ForensicResult): FieldGroup[] {
  const groups: FieldGroup[] = [];

  // ── Identificação ──
  const id: FieldGroup = { label: "Identificação", fields: [] };
  const add = (key: string, va: unknown, vb: unknown) =>
    id.fields.push({ key, a: val(va), b: val(vb) });

  add("Nome", a.basic?.name, b.basic?.name);
  add("Tamanho", a.basic ? formatBytes(a.basic.size) : undefined, b.basic ? formatBytes(b.basic.size) : undefined);
  add("Tipo MIME", a.basic?.type, b.basic?.type);
  add("Extensão", a.basic?.extension, b.basic?.extension);
  add("Modificado em", a.basic?.lastModified.toLocaleString("pt-BR"), b.basic?.lastModified.toLocaleString("pt-BR"));
  groups.push(id);

  // ── Hashes ──
  const hashes: FieldGroup = { label: "Hashes", fields: [] };
  const addH = (key: string, va: unknown, vb: unknown) =>
    hashes.fields.push({ key, a: val(va), b: val(vb) });

  addH("MD5", a.basic?.md5, b.basic?.md5);
  addH("SHA-1", a.basic?.sha1, b.basic?.sha1);
  addH("SHA-256", a.basic?.sha256, b.basic?.sha256);
  addH("Entropia", a.basic?.entropy.toFixed(3), b.basic?.entropy.toFixed(3));
  groups.push(hashes);

  // ── Integridade & Forense ──
  const integrity: FieldGroup = { label: "Integridade & Forense", fields: [] };
  integrity.fields.push({
    key: "Assinatura",
    a: a.basic?.signature.detectedType,
    b: b.basic?.signature.detectedType,
  });
  integrity.fields.push({
    key: "Status",
    a: a.corruption?.status,
    b: b.corruption?.status,
  });
  integrity.fields.push({
    key: "Zip bomb",
    a: a.zipBomb?.severity,
    b: b.zipBomb?.severity,
  });
  integrity.fields.push({
    key: "Score de Privacidade",
    a: a.privacyScore !== undefined ? `${a.privacyScore}/100` : undefined,
    b: b.privacyScore !== undefined ? `${b.privacyScore}/100` : undefined,
  });
  const activeFlagsA = (a.flags ?? []).filter((f) => f.active).map((f) => f.label).join(", ");
  const activeFlagsB = (b.flags ?? []).filter((f) => f.active).map((f) => f.label).join(", ");
  integrity.fields.push({
    key: "Flags ativas",
    a: activeFlagsA || "Nenhuma",
    b: activeFlagsB || "Nenhuma",
  });
  const iocsA = a.stringsData
    ? a.stringsData.iocs.urls.length + a.stringsData.iocs.emails.length + a.stringsData.iocs.ips.length
    : undefined;
  const iocsB = b.stringsData
    ? b.stringsData.iocs.urls.length + b.stringsData.iocs.emails.length + b.stringsData.iocs.ips.length
    : undefined;
  integrity.fields.push({
    key: "IOCs (URL/Email/IP)",
    a: val(iocsA),
    b: val(iocsB),
  });
  groups.push(integrity);

  // ── EXIF ──
  if (a.exif || b.exif) {
    const exif: FieldGroup = { label: "EXIF", fields: [] };
    const addE = (key: string, va: unknown, vb: unknown) =>
      exif.fields.push({ key, a: val(va), b: val(vb) });

    addE("Câmera", a.exif?.make, b.exif?.make);
    addE("Modelo", a.exif?.model, b.exif?.model);
    addE("Lente", a.exif?.lensModel, b.exif?.lensModel);
    addE("Nº de série", a.exif?.serialNumber, b.exif?.serialNumber);
    addE("ISO", a.exif?.iso, b.exif?.iso);
    addE("Abertura", a.exif?.aperture !== undefined ? `f/${a.exif.aperture}` : undefined, b.exif?.aperture !== undefined ? `f/${b.exif.aperture}` : undefined);
    addE("Vel. obturador", a.exif?.shutterSpeed, b.exif?.shutterSpeed);
    addE("Distância focal", a.exif?.focalLength !== undefined ? `${a.exif.focalLength}mm` : undefined, b.exif?.focalLength !== undefined ? `${b.exif.focalLength}mm` : undefined);
    addE("Data original", a.exif?.dateTimeOriginal, b.exif?.dateTimeOriginal);
    addE("Software", a.exif?.software, b.exif?.software);
    addE("Perfil ICC", a.exif?.iccProfile, b.exif?.iccProfile);
    addE("Orientação", val(a.exif?.orientation), val(b.exif?.orientation));
    addE(
      "GPS",
      a.exif?.gps ? `${a.exif.gps.latitude.toFixed(5)}, ${a.exif.gps.longitude.toFixed(5)}` : undefined,
      b.exif?.gps ? `${b.exif.gps.latitude.toFixed(5)}, ${b.exif.gps.longitude.toFixed(5)}` : undefined,
    );
    groups.push(exif);
  }

  // ── PDF ──
  if (a.pdfMeta || b.pdfMeta) {
    const pdf: FieldGroup = { label: "PDF", fields: [] };
    const addP = (key: string, va: unknown, vb: unknown) =>
      pdf.fields.push({ key, a: val(va), b: val(vb) });

    addP("Título", a.pdfMeta?.title, b.pdfMeta?.title);
    addP("Autor", a.pdfMeta?.author, b.pdfMeta?.author);
    addP("Criador", a.pdfMeta?.creator, b.pdfMeta?.creator);
    addP("Produtor", a.pdfMeta?.producer, b.pdfMeta?.producer);
    addP("Data de criação", a.pdfMeta?.creationDate, b.pdfMeta?.creationDate);
    addP("Última modificação", a.pdfMeta?.modDate, b.pdfMeta?.modDate);
    addP("Páginas", a.pdfMeta?.pageCount, b.pdfMeta?.pageCount);
    addP("Versão PDF", a.pdfMeta?.version, b.pdfMeta?.version);
    addP("Criptografado", val(a.pdfMeta?.encrypted), val(b.pdfMeta?.encrypted));
    addP("Revisões (%%EOF)", a.pdfMeta?.threats?.incrementalUpdates, b.pdfMeta?.threats?.incrementalUpdates);
    groups.push(pdf);
  }

  // ── Office ──
  if (a.officeMeta || b.officeMeta) {
    const office: FieldGroup = { label: "Documento Office", fields: [] };
    const addO = (key: string, va: unknown, vb: unknown) =>
      office.fields.push({ key, a: val(va), b: val(vb) });

    addO("Título", a.officeMeta?.title, b.officeMeta?.title);
    addO("Criador", a.officeMeta?.creator, b.officeMeta?.creator);
    addO("Último editor", a.officeMeta?.lastModifiedBy, b.officeMeta?.lastModifiedBy);
    addO("Empresa", a.officeMeta?.company, b.officeMeta?.company);
    addO("Aplicação", a.officeMeta?.application, b.officeMeta?.application);
    addO("Revisão", a.officeMeta?.revision, b.officeMeta?.revision);
    addO("Criado em", a.officeMeta?.created, b.officeMeta?.created);
    addO("Modificado em", a.officeMeta?.modified, b.officeMeta?.modified);
    groups.push(office);
  }

  // ── Mídia ──
  if (a.mediaMeta || b.mediaMeta) {
    const media: FieldGroup = { label: "Mídia", fields: [] };
    const addM = (key: string, va: unknown, vb: unknown) =>
      media.fields.push({ key, a: val(va), b: val(vb) });

    addM("Container", a.mediaMeta?.container, b.mediaMeta?.container);
    addM("Duração (s)", a.mediaMeta?.duration, b.mediaMeta?.duration);
    addM("Encoder", a.mediaMeta?.encoder, b.mediaMeta?.encoder);
    addM("Criação", a.mediaMeta?.creationDate, b.mediaMeta?.creationDate);
    groups.push(media);
  }

  return groups
    .map((g) => ({ ...g, fields: g.fields.filter((f) => f.a !== undefined || f.b !== undefined) }))
    .filter((g) => g.fields.length > 0);
}

// ─── Visual Image Diff ────────────────────────────────────────────────────────

function VisualImageDiff({ fileA, fileB }: { fileA: File; fileB: File }) {
  const urlA = useObjectURL(fileA);
  const urlB = useObjectURL(fileB);
  const [mode, setMode] = useState<"slider" | "diff">("slider");
  const [split, setSplit] = useState(50);
  const [diffUrl, setDiffUrl] = useState<string | null>(null);
  const [diffPct, setDiffPct] = useState<number | null>(null);

  useEffect(() => {
    if (mode !== "diff" || !urlA || !urlB) return;
    let cancelled = false;
    const imgA = new Image();
    const imgB = new Image();
    let loaded = 0;

    const onBothLoaded = () => {
      loaded++;
      if (loaded < 2 || cancelled) return;
      const maxSide = 1200;
      const w = Math.max(1, Math.min(maxSide, Math.max(imgA.naturalWidth, imgB.naturalWidth)));
      const h = Math.max(1, Math.min(maxSide, Math.max(imgA.naturalHeight, imgB.naturalHeight)));

      const cA = document.createElement("canvas");
      cA.width = w; cA.height = h;
      cA.getContext("2d")!.drawImage(imgA, 0, 0, w, h);
      const dA = cA.getContext("2d")!.getImageData(0, 0, w, h).data;

      const cB = document.createElement("canvas");
      cB.width = w; cB.height = h;
      cB.getContext("2d")!.drawImage(imgB, 0, 0, w, h);
      const dB = cB.getContext("2d")!.getImageData(0, 0, w, h).data;

      const cDiff = document.createElement("canvas");
      cDiff.width = w; cDiff.height = h;
      const ctx = cDiff.getContext("2d")!;
      const out = ctx.createImageData(w, h);

      let changedPixels = 0;
      for (let i = 0; i < dA.length; i += 4) {
        const dr = Math.abs(dA[i] - dB[i]);
        const dg = Math.abs(dA[i + 1] - dB[i + 1]);
        const db = Math.abs(dA[i + 2] - dB[i + 2]);
        const delta = dr + dg + db;
        if (delta > 6) changedPixels++;
        out.data[i] = Math.min(255, dr * 4);
        out.data[i + 1] = Math.min(255, dg * 4);
        out.data[i + 2] = Math.min(255, db * 4);
        out.data[i + 3] = 255;
      }

      ctx.putImageData(out, 0, 0);
      if (!cancelled) {
        setDiffUrl(cDiff.toDataURL("image/png"));
        setDiffPct(Math.round((changedPixels / (w * h)) * 10000) / 100);
      }
    };

    imgA.onload = onBothLoaded;
    imgB.onload = onBothLoaded;
    imgA.src = urlA;
    imgB.src = urlB;
    return () => {
      cancelled = true;
    };
  }, [mode, urlA, urlB]);

  if (!urlA || !urlB) return null;

  return (
    <div className="rounded-lg border overflow-hidden">
      <div className="flex items-center justify-between px-3 py-2 bg-muted/30 border-b flex-wrap gap-2">
        <span className="text-xs font-semibold">Comparação Visual</span>
        <div className="flex items-center gap-1.5">
          {mode === "diff" && diffPct !== null && (
            <Badge variant="outline" className="text-[10px]">
              {diffPct}% dos pixels diferem
            </Badge>
          )}
          <Button
            size="sm"
            variant={mode === "slider" ? "secondary" : "ghost"}
            className="h-6 px-2 text-xs"
            onClick={() => setMode("slider")}
          >
            Slider
          </Button>
          <Button
            size="sm"
            variant={mode === "diff" ? "secondary" : "ghost"}
            className="h-6 px-2 text-xs"
            onClick={() => setMode("diff")}
          >
            Mapa de Diferença
          </Button>
        </div>
      </div>

      {mode === "slider" ? (
        <div className="relative select-none overflow-hidden bg-black">
          <img src={urlB} alt="Arquivo B" className="w-full max-h-80 object-contain block mx-auto" />
          <div
            className="absolute inset-0 overflow-hidden"
            style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
          >
            <img src={urlA} alt="Arquivo A" className="w-full h-full max-h-80 object-contain block mx-auto" />
          </div>
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-white shadow-[0_0_6px_rgba(0,0,0,0.8)] pointer-events-none"
            style={{ left: `${split}%` }}
          />
          <span className="absolute top-2 left-2 text-[10px] px-1.5 py-0.5 rounded bg-black/70 text-white">A</span>
          <span className="absolute top-2 right-2 text-[10px] px-1.5 py-0.5 rounded bg-black/70 text-white">B</span>
          <input
            type="range"
            min={0}
            max={100}
            value={split}
            onChange={(e) => setSplit(Number(e.target.value))}
            aria-label="Comparar imagem A e B"
            className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize"
          />
        </div>
      ) : (
        <div className="bg-black flex items-center justify-center min-h-[160px]">
          {diffUrl ? (
            <img src={diffUrl} alt="Diferença de pixels" className="w-full max-h-80 object-contain" />
          ) : (
            <span className="text-xs text-white/70 py-8">Calculando diferença de pixels…</span>
          )}
        </div>
      )}
    </div>
  );
}

// ─── UI ───────────────────────────────────────────────────────────────────────

function CellValue({ value, differ }: { value?: string; differ: boolean }) {
  if (!value) return <span className="text-muted-foreground/50 text-xs italic">—</span>;
  return (
    <span
      className={cn(
        "text-xs break-all font-mono",
        differ ? "text-foreground" : "text-muted-foreground",
      )}
    >
      {value}
    </span>
  );
}

function MatchBadge({ differ }: { differ: boolean }) {
  if (!differ)
    return (
      <Badge
        variant="outline"
        className="text-[10px] px-1.5 py-0 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35"
      >
        igual
      </Badge>
    );
  return <Badge variant="destructive" className="text-[10px] px-1.5 py-0">dif.</Badge>;
}

export function CompareView({ a, b }: { a: ForensicResult; b: ForensicResult }) {
  const groups = extractGroups(a, b);
  const bothImages = !!(a.file && b.file && isImage(a.file) && isImage(b.file));

  const totalFields = groups.reduce((s, g) => s + g.fields.length, 0);
  const diffFields = groups.reduce(
    (s, g) => s + g.fields.filter((f) => f.a !== f.b).length,
    0,
  );

  return (
    <div className="space-y-4">
      {/* Summary */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="text-sm tabular-nums">
          <span className="font-medium">{diffFields}</span>
          <span className="text-muted-foreground"> campo{diffFields !== 1 ? "s" : ""} diferentes</span>
          <span className="text-muted-foreground"> de {totalFields}</span>
        </div>
        {diffFields === 0 ? (
          <Badge
            variant="outline"
            className="border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
          >
            Arquivos idênticos nos metadados
          </Badge>
        ) : (
          <Badge variant="destructive">Diferenças detectadas</Badge>
        )}
      </div>

      {bothImages && a.file && b.file && <VisualImageDiff fileA={a.file} fileB={b.file} />}

      <Separator />

      {/* Column headers (desktop) */}
      <div className="hidden sm:grid grid-cols-[1fr_1fr_1fr_auto] gap-x-3 px-1 text-xs font-semibold text-muted-foreground">
        <span>Campo</span>
        <span className="truncate" title={a.basic?.name}>{a.basic?.name ?? "Arquivo A"}</span>
        <span className="truncate" title={b.basic?.name}>{b.basic?.name ?? "Arquivo B"}</span>
        <span />
      </div>

      {groups.map((group) => (
        <div key={group.label}>
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5 mt-4 first:mt-0">
            {group.label}
          </p>
          <div className="rounded-md border overflow-hidden divide-y divide-border/50">
            {group.fields.map((field, idx) => {
              const differ = field.a !== field.b;
              return (
                <div
                  key={field.key}
                  className={cn(
                    "grid grid-cols-1 sm:grid-cols-[1fr_1fr_1fr_auto] gap-y-1.5 sm:gap-x-3 px-3 py-2.5 text-xs items-start",
                    idx % 2 === 0 ? "bg-background" : "bg-muted/20",
                    differ && "bg-destructive/5",
                  )}
                >
                  <div className="flex items-center justify-between gap-2 sm:block">
                    <span className="text-muted-foreground font-medium pt-0.5">{field.key}</span>
                    <span className="sm:hidden">
                      <MatchBadge differ={differ} />
                    </span>
                  </div>
                  <div className="flex items-start gap-1.5 sm:block">
                    <span className="sm:hidden text-[10px] font-semibold text-muted-foreground shrink-0 pt-0.5">A:</span>
                    <CellValue value={field.a} differ={differ} />
                  </div>
                  <div className="flex items-start gap-1.5 sm:block">
                    <span className="sm:hidden text-[10px] font-semibold text-muted-foreground shrink-0 pt-0.5">B:</span>
                    <CellValue value={field.b} differ={differ} />
                  </div>
                  <div className="hidden sm:block">
                    <MatchBadge differ={differ} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
