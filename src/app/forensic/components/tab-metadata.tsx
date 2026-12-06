"use client";

import { useState, useCallback, useEffect } from "react";
import {
  FileText,
  Image as ImageIcon,
  MusicNotes as Music,
  FileArchive as Archive,
  ArrowsClockwise as RefreshCw,
  Lightning as Zap,
  Warning,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ResizablePanelGroup, ResizablePanel, ResizableHandle } from "@/components/ui/resizable";
import { Spinner } from "@/components/spinner";
import { formatBytes } from "@/lib/utils";
import type { ForensicResult } from "../forensic-types";
import { computeEla, type ElaResult } from "../forensic-ela";
import { Row, SectionTitle, isImage, isJpeg, useObjectURL } from "./ui-primitives";

function fmtDuration(secs: number): string {
  if (!isFinite(secs) || secs <= 0) return "—";
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = Math.floor(secs % 60);
  if (h > 0) return `${h}h ${m}m ${s}s`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

function orientationLabel(o?: number): string {
  const labels: Record<number, string> = {
    1: "Normal", 2: "Espelhado H", 3: "180°",
    4: "Espelhado V", 5: "90° + espelho", 6: "90° direita",
    7: "270° + espelho", 8: "270° direita",
  };
  return o !== undefined ? (labels[o] ?? String(o)) : "—";
}

function orientationTransform(o?: number): string {
  const transforms: Record<number, string> = {
    2: "scaleX(-1)", 3: "rotate(180deg)", 4: "scaleY(-1)",
    5: "rotate(90deg) scaleX(-1)", 6: "rotate(90deg)",
    7: "rotate(270deg) scaleX(-1)", 8: "rotate(270deg)",
  };
  return o !== undefined ? (transforms[o] ?? "none") : "none";
}

function MetadataRecordBlock({ title, data }: { title: string; data: Record<string, unknown> }) {
  const [filter, setFilter] = useState("");
  const [expanded, setExpanded] = useState(false);

  const entries = Object.entries(data).filter(([k, v]) => {
    if (!filter.trim()) return true;
    const q = filter.toLowerCase();
    return k.toLowerCase().includes(q) || String(v).toLowerCase().includes(q);
  });

  const shown = expanded ? entries : entries.slice(0, 15);

  return (
    <div className="mt-3">
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <SectionTitle>{title} ({entries.length})</SectionTitle>
        {Object.keys(data).length > 8 && (
          <Input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder={`Filtrar ${title}…`}
            className="h-7 w-44 text-xs"
          />
        )}
      </div>
      {shown.map(([k, v]) => (
        <Row key={k} label={k} value={typeof v === "object" ? JSON.stringify(v) : String(v)} />
      ))}
      {entries.length > 15 && (
        <Button
          size="sm"
          variant="ghost"
          className="h-7 text-xs mt-1"
          onClick={() => setExpanded((e) => !e)}
        >
          {expanded ? "Mostrar menos" : `Mostrar todos (${entries.length})`}
        </Button>
      )}
    </div>
  );
}

export function TabMetadata({ result }: { result: ForensicResult }) {
  const { exif, pdfMeta, officeMeta, mediaMeta, zipEntries, zipBomb, officeMacros, file } = result;
  const suspiciousByName = new Map((zipBomb?.suspiciousEntries ?? []).map((s) => [s.name, s]));
  const imageUrl = useObjectURL(file && isImage(file) ? file : undefined);

  const [elaResult, setElaResult] = useState<ElaResult | null>(null);
  const [elaLoading, setElaLoading] = useState(false);
  const [elaQuality, setElaQuality] = useState(75);
  const [elaScale, setElaScale] = useState(10);
  const [elaCompare, setElaCompare] = useState(true);
  const [elaSplit, setElaSplit] = useState(50);

  const runEla = useCallback(
    async (q = elaQuality, s = elaScale) => {
      if (!file) return;
      setElaLoading(true);
      try {
        const r = await computeEla(file, q / 100, s);
        setElaResult(r);
      } catch {
        toast.error("Falha ao computar ELA");
      } finally {
        setElaLoading(false);
      }
    },
    [file, elaQuality, elaScale],
  );

  // Reset ELA when file changes
  useEffect(() => {
    setElaResult(null);
    setElaQuality(75);
    setElaScale(10);
    setElaSplit(50);
  }, [file]);

  return (
    <div className="space-y-1">
      {/* Image preview with resizable split */}
      {file && isImage(file) && imageUrl && (
        <div className="mb-4 space-y-3">
          <ResizablePanelGroup direction="horizontal" className="min-h-[180px] rounded-lg border overflow-hidden">
            <ResizablePanel defaultSize={45} minSize={20}>
              <div className="flex items-center justify-center h-full p-2 bg-muted/20">
                <img
                  src={imageUrl}
                  alt="Preview"
                  className="max-h-52 max-w-full rounded object-contain"
                  style={{ transform: orientationTransform(exif?.orientation) }}
                />
              </div>
            </ResizablePanel>
            <ResizableHandle withHandle />
            <ResizablePanel defaultSize={55} minSize={25}>
              <div className="p-3 h-full overflow-auto space-y-2">
                <div className="flex flex-wrap gap-1.5">
                  {exif?.width && exif?.height && (
                    <Badge variant="outline" className="text-xs">{exif.width}×{exif.height}</Badge>
                  )}
                  {exif?.make && <Badge variant="outline" className="text-xs">{exif.make}</Badge>}
                  {exif?.iccProfile && <Badge variant="outline" className="text-xs">{exif.iccProfile}</Badge>}
                </div>

                {exif?.thumbnail && (
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Miniatura EXIF</p>
                    <img src={exif.thumbnail} alt="EXIF thumbnail" className="max-h-16 rounded border" />
                  </div>
                )}

                {/* ELA trigger (JPEG only) */}
                {isJpeg(file) && !elaResult && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-xs w-full"
                    onClick={() => runEla(elaQuality, elaScale)}
                    disabled={elaLoading}
                  >
                    {elaLoading ? (
                      <>
                        <Spinner className="size-3" />Computando ELA…
                      </>
                    ) : (
                      <>
                        <Zap size={12} />Analisar com ELA
                      </>
                    )}
                  </Button>
                )}
              </div>
            </ResizablePanel>
          </ResizablePanelGroup>

          {/* Interactive ELA result */}
          {elaResult && (
            <div className="rounded-lg border overflow-hidden">
              <div className="flex items-center justify-between px-3 py-2 bg-muted/30 border-b flex-wrap gap-2">
                <p className="text-xs font-semibold">Error Level Analysis (ELA)</p>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs text-muted-foreground">
                    Erro máx. {elaResult.maxError}/255
                  </span>
                  <Button
                    size="sm"
                    variant={elaCompare ? "secondary" : "ghost"}
                    className="h-6 px-2 text-xs"
                    onClick={() => setElaCompare((c) => !c)}
                  >
                    {elaCompare ? "Comparador: ON" : "Comparador: OFF"}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-6 px-2 text-xs"
                    onClick={() => runEla(elaQuality, elaScale)}
                    disabled={elaLoading}
                  >
                    <RefreshCw size={11} />Atualizar
                  </Button>
                </div>
              </div>

              {/* Interactive Sliders */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 px-3 py-2.5 bg-muted/10 border-b text-xs">
                <div className="space-y-1">
                  <div className="flex justify-between text-muted-foreground">
                    <span>Qualidade de recompressão</span>
                    <span className="font-mono text-foreground">{elaQuality}%</span>
                  </div>
                  <Slider
                    min={50}
                    max={98}
                    step={1}
                    value={[elaQuality]}
                    onValueChange={([v]) => setElaQuality(v)}
                    onValueCommit={([v]) => runEla(v, elaScale)}
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-muted-foreground">
                    <span>Amplificação (escala)</span>
                    <span className="font-mono text-foreground">×{elaScale}</span>
                  </div>
                  <Slider
                    min={1}
                    max={30}
                    step={1}
                    value={[elaScale]}
                    onValueChange={([v]) => setElaScale(v)}
                    onValueCommit={([v]) => runEla(elaQuality, v)}
                  />
                </div>
              </div>

              {/* ELA image or Before/After overlay */}
              {elaCompare ? (
                <div className="relative select-none overflow-hidden bg-black">
                  <img src={elaResult.dataUrl} alt="ELA" className="w-full block" />
                  <div
                    className="absolute inset-0 overflow-hidden"
                    style={{ clipPath: `inset(0 ${100 - elaSplit}% 0 0)` }}
                  >
                    <img src={imageUrl} alt="Original" className="w-full h-full object-cover block" />
                  </div>
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-white shadow-[0_0_6px_rgba(0,0,0,0.8)] pointer-events-none"
                    style={{ left: `${elaSplit}%` }}
                  />
                  <span className="absolute top-2 left-2 text-[10px] px-1.5 py-0.5 rounded bg-black/70 text-white">
                    Original
                  </span>
                  <span className="absolute top-2 right-2 text-[10px] px-1.5 py-0.5 rounded bg-black/70 text-white">
                    ELA
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={elaSplit}
                    onChange={(e) => setElaSplit(Number(e.target.value))}
                    aria-label="Comparar original e ELA"
                    className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize"
                  />
                </div>
              ) : (
                <img src={elaResult.dataUrl} alt="ELA" className="w-full block" />
              )}

              <p className="px-3 py-2 text-xs text-muted-foreground bg-muted/10">
                Regiões mais brilhantes indicam maior discrepância após recompressão — possível evidência de edição. Arraste sobre a imagem para comparar.
              </p>
            </div>
          )}
        </div>
      )}

      {/* EXIF fields */}
      {exif && Object.keys(exif).length > 0 && (
        <>
          <SectionTitle icon={<ImageIcon size={14} />}>EXIF</SectionTitle>
          <Row label="Câmera (marca)" value={exif.make} />
          <Row label="Câmera (modelo)" value={exif.model} />
          <Row label="Lente" value={exif.lensModel} />
          <Row label="Nº de série" value={exif.serialNumber} />
          <Row label="ISO" value={exif.iso} />
          <Row label="Abertura" value={exif.aperture !== undefined ? `f/${exif.aperture}` : undefined} />
          <Row label="Vel. obturador" value={exif.shutterSpeed} />
          <Row label="Distância focal" value={exif.focalLength !== undefined ? `${exif.focalLength}mm` : undefined} />
          <Row label="Flash" value={exif.flash} />
          <Row label="Data original" value={exif.dateTimeOriginal} />
          <Row label="Fuso horário original" value={exif.offsetTimeOriginal} />
          <Row label="Data digitalização" value={exif.dateTimeDigitized} />
          <Row label="Data de modificação" value={exif.dateTime} />
          <Row label="Orientação" value={exif.orientation !== undefined ? orientationLabel(exif.orientation) : undefined} />
          <Row label="Resolução" value={exif.xResolution && exif.yResolution ? `${exif.xResolution} × ${exif.yResolution} DPI` : undefined} />
          <Row label="Espaço de cor" value={exif.colorSpace} />
          <Row label="Perfil ICC" value={exif.iccProfile} />
          <Row label="Software" value={exif.software} />

          {exif.xmp && <MetadataRecordBlock title="XMP" data={exif.xmp} />}
          {exif.iptc && <MetadataRecordBlock title="IPTC" data={exif.iptc} />}
        </>
      )}

      {/* PDF */}
      {pdfMeta && (
        <>
          <SectionTitle icon={<FileText size={14} />}>Metadados PDF</SectionTitle>
          <Row label="Título" value={pdfMeta.title} />
          <Row label="Autor" value={pdfMeta.author} />
          <Row label="Criador" value={pdfMeta.creator} />
          <Row label="Produtor" value={pdfMeta.producer} />
          <Row label="Assunto" value={pdfMeta.subject} />
          <Row label="Palavras-chave" value={pdfMeta.keywords} />
          <Row label="Data de criação" value={pdfMeta.creationDate} />
          <Row label="Última modificação" value={pdfMeta.modDate} />
          <Row label="Nº de páginas" value={pdfMeta.pageCount} />
          <Row label="Versão PDF" value={pdfMeta.version} />
          {pdfMeta.threats && (
            <>
              <Row label="Revisões (%%EOF)" value={pdfMeta.threats.incrementalUpdates || undefined} />
              <Row label="Arquivos anexos" value={pdfMeta.threats.embeddedFiles > 0 ? pdfMeta.threats.embeddedFiles : undefined} />
              <Row
                label="Assinatura digital"
                value={
                  pdfMeta.signatures && pdfMeta.signatures.count > 0
                    ? `${pdfMeta.signatures.count} ${pdfMeta.signatures.count === 1 ? "assinatura" : "assinaturas"} (${
                        pdfMeta.signatures.hasTampered
                          ? "adulterada"
                          : pdfMeta.signatures.hasInvalid
                            ? "inválida"
                            : pdfMeta.signatures.hasModifiedAfterLastSig
                              ? "modificado após assinatura"
                              : "íntegra"
                      })`
                    : pdfMeta.threats.hasSignature
                      ? "Presente"
                      : undefined
                }
              />
            </>
          )}
          <div className="flex items-center gap-1 py-2 border-b border-border/50">
            <span className="text-muted-foreground text-xs font-medium w-44 shrink-0">Criptografado</span>
            {pdfMeta.encrypted ? (
              <Badge variant="destructive" className="text-xs">Sim</Badge>
            ) : (
              <Badge
                variant="outline"
                className="border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs"
              >
                Não
              </Badge>
            )}
          </div>
        </>
      )}

      {/* Office */}
      {officeMeta && Object.values(officeMeta).some((v) => v !== undefined) && (
        <>
          <SectionTitle icon={<FileText size={14} />}>Metadados do Documento</SectionTitle>
          <Row label="Título" value={officeMeta.title} />
          <Row label="Criador" value={officeMeta.creator} />
          <Row label="Último editor" value={officeMeta.lastModifiedBy} />
          <Row label="Empresa" value={officeMeta.company} />
          <Row label="Aplicação" value={[officeMeta.application, officeMeta.appVersion].filter(Boolean).join(" ") || undefined} />
          <Row label="Modelo (Template)" value={officeMeta.template} />
          <Row label="Revisão" value={officeMeta.revision} />
          <Row label="Tempo de edição" value={officeMeta.totalTimeMinutes !== undefined ? `${officeMeta.totalTimeMinutes} min` : undefined} />
          <Row label="Páginas / Slides" value={officeMeta.pages} />
          <Row label="Palavras" value={officeMeta.words?.toLocaleString("pt-BR")} />
          <Row label="Criado em" value={officeMeta.created} />
          <Row label="Modificado em" value={officeMeta.modified} />
          <Row label="Descrição" value={officeMeta.description} />
          <Row label="Palavras-chave" value={officeMeta.keywords} />
          {officeMacros?.detected && (
            <div className="flex items-center gap-1 py-2">
              <span className="text-muted-foreground text-xs font-medium w-44 shrink-0">Macros</span>
              <Badge variant="destructive" className="text-xs" title={officeMacros.source}>
                Contém macros VBA {officeMacros.confidence === "low" ? "(indício)" : ""}
              </Badge>
            </div>
          )}
        </>
      )}

      {/* Audio/Video */}
      {mediaMeta && (
        <>
          <SectionTitle icon={<Music size={14} />}>Áudio / Vídeo</SectionTitle>
          <Row label="Container" value={mediaMeta.container} />
          <Row label="Duração" value={fmtDuration(mediaMeta.duration ?? 0)} />
          {mediaMeta.width && mediaMeta.height && (
            <Row label="Resolução" value={`${mediaMeta.width} × ${mediaMeta.height}`} />
          )}
          <Row label="Data de criação" value={mediaMeta.creationDate} />
          <Row label="Encoder / Software" value={mediaMeta.encoder} />
          {mediaMeta.id3 && (
            <>
              <SectionTitle>Tags ID3</SectionTitle>
              {mediaMeta.id3.coverUrl && (
                <div className="py-2">
                  <p className="text-xs text-muted-foreground mb-1">Capa do álbum</p>
                  <img src={mediaMeta.id3.coverUrl} alt="Cover" className="max-h-24 rounded border" />
                </div>
              )}
              <Row label="Título" value={mediaMeta.id3.title} />
              <Row label="Artista" value={mediaMeta.id3.artist} />
              <Row label="Álbum" value={mediaMeta.id3.album} />
              <Row label="Ano" value={mediaMeta.id3.year} />
            </>
          )}
          {mediaMeta.vorbis && Object.keys(mediaMeta.vorbis).length > 0 && (
            <>
              <SectionTitle>Vorbis Comments</SectionTitle>
              {Object.entries(mediaMeta.vorbis).map(([k, v]) => (
                <Row key={k} label={k} value={v} />
              ))}
            </>
          )}
          {mediaMeta.tags && Object.keys(mediaMeta.tags).length > 0 && (
            <>
              <SectionTitle>Tags do Container</SectionTitle>
              {Object.entries(mediaMeta.tags).map(([k, v]) => (
                <Row key={k} label={k} value={v} />
              ))}
            </>
          )}
        </>
      )}

      {/* ZIP entries */}
      {zipEntries && zipEntries.length > 0 && (
        <>
          <SectionTitle icon={<Archive size={14} />}>
            Conteúdo do ZIP ({zipEntries.length} {zipEntries.length === 1 ? "arquivo" : "arquivos"})
          </SectionTitle>
          <div className="rounded-md border overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-xs">Nome</TableHead>
                  <TableHead className="text-xs text-right">Tamanho</TableHead>
                  <TableHead className="text-xs text-right">Comprimido</TableHead>
                  <TableHead className="text-xs">Método</TableHead>
                  <TableHead className="text-xs">Data</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {zipEntries.slice(0, 200).map((e, i) => {
                  const suspicious = suspiciousByName.get(e.name);
                  return (
                    <TableRow key={i} className={suspicious ? "bg-destructive/5" : undefined}>
                      <TableCell className="text-xs font-mono max-w-48 truncate">
                        <span className="flex items-center gap-1.5">
                          {e.name}
                          {suspicious && (
                            <Badge variant="destructive" className="text-[10px] px-1 py-0 shrink-0 gap-0.5 tabular-nums">
                              <Warning size={10} />
                              {suspicious.ratio === Infinity ? "∞" : `${Math.round(suspicious.ratio).toLocaleString("pt-BR")}:1`}
                            </Badge>
                          )}
                        </span>
                      </TableCell>
                      <TableCell className="text-xs text-right">{formatBytes(e.size)}</TableCell>
                      <TableCell className="text-xs text-right">{formatBytes(e.compressedSize)}</TableCell>
                      <TableCell className="text-xs">
                        {e.method === 0 ? "Stored" : e.method === 8 ? "Deflate" : String(e.method)}
                      </TableCell>
                      <TableCell className="text-xs">{e.date}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </>
      )}

      {!exif && !pdfMeta && !officeMeta && !mediaMeta && (!zipEntries || zipEntries.length === 0) && (
        <p className="text-muted-foreground text-sm py-4 text-center">
          Nenhum metadado específico extraído para este tipo de arquivo.
        </p>
      )}
    </div>
  );
}
