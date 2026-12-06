"use client";

import { useState, useCallback } from "react";
import {
  Copy,
  DownloadSimple as Download,
  ArrowsClockwise as RefreshCw,
  MagnifyingGlass as ScanSearch,
  GitDiff as GitCompare,
  Clock,
  ShieldSlash as ShieldOff,
  FileCode,
  FileHtml,
  FileText,
  Binary,
  CaretDown,
  SealCheck,
  LockSimple,
  ShieldWarning,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import FileDropzone from "@/components/file-dropzone";
import { Spinner } from "@/components/spinner";
import { formatBytes } from "@/lib/utils";
import type { ForensicResult, ForensicFlag } from "./forensic-types";
import { computeBasicInfo, extractStringsDetailed, analyzeEntropyRegions } from "./forensic-engine";
import { extractExif, analyzeImage } from "./forensic-exif";
import { extractPdfMeta } from "./forensic-pdf";
import { extractOfficeMeta } from "./forensic-office";
import { extractMediaMeta } from "./forensic-media";
import { listZipEntries } from "./forensic-zip";
import { checkCorruption } from "./forensic-corruption";
import { analyzeZipBomb } from "./forensic-zipbomb";
import { scanEmbeddedExecutables, detectOfficeMacros } from "./forensic-threat";
import { anonymizeFile } from "./forensic-anonymize";
import { generateMarkdownReport, generateHtmlReport } from "./forensic-report";
import { CompareView } from "./compare-view";
import {
  PrivacyBadge,
  CorruptionBadge,
  isImage,
  isPdf,
  isOffice,
  isOoxml,
  isMedia,
  isZip,
} from "./components/ui-primitives";
import { TabGeral } from "./components/tab-geral";
import { TabMetadata } from "./components/tab-metadata";
import { TabStrings } from "./components/tab-strings";
import { TabHex } from "./components/tab-hex";
import { TabLocation } from "./components/tab-location";
import { TabTimeline, buildTimeline } from "./components/tab-timeline";
import { TabForensic } from "./components/tab-forensic";
import { TabPdfSignatures } from "./components/tab-pdf-signatures";

// ─── Flags & privacy ──────────────────────────────────────────────────────────

function buildFlags(result: ForensicResult): ForensicFlag[] {
  const flags: ForensicFlag[] = [];
  const {
    basic,
    exif,
    pdfMeta,
    officeMeta,
    mediaMeta,
    imageAnalysis,
    corruption,
    zipBomb,
    polyglot,
    officeMacros,
    entropyRegions,
  } = result;

  flags.push({
    id: "corrupted",
    label: "Arquivo corrompido",
    description: "A verificação estrutural detectou inconsistências definitivas — o arquivo pode não ser legível por todos os leitores.",
    severity: "danger",
    active: corruption?.status === "corrupted",
  });

  flags.push({
    id: "integrity_warning",
    label: "Aviso de integridade",
    description: "A verificação detectou anomalias leves (ex.: marcador de fim ausente) — o arquivo pode estar incompleto.",
    severity: "warning",
    active: corruption?.status === "warning",
  });

  flags.push({
    id: "gps",
    label: "Localização GPS detectada",
    description: "O arquivo contém coordenadas GPS (EXIF ou vídeo) que revelam onde foi criado.",
    severity: "danger",
    active: !!(exif?.gps || mediaMeta?.gps),
  });

  flags.push({
    id: "pdf_active_content",
    label: "Conteúdo ativo / script em PDF",
    description: "O PDF contém JavaScript, ação automática (/OpenAction) ou comando /Launch.",
    severity: "danger",
    active: !!(pdfMeta?.threats?.javascript || pdfMeta?.threats?.openAction || pdfMeta?.threats?.launch),
  });

  flags.push({
    id: "pdf_revisions",
    label: "PDF com revisões incrementais",
    description: "Múltiplos marcadores %%EOF indicam que o PDF foi modificado após a criação original.",
    severity: "info",
    active: (pdfMeta?.threats?.incrementalUpdates ?? 0) > 1,
  });

  flags.push({
    id: "pdf_sig_tampered",
    label: "Assinatura PDF adulterada ou inválida",
    description: "O hash do ByteRange ou a verificação criptográfica de uma assinatura digital PDF falhou — possível adulteração.",
    severity: "danger",
    active: !!(pdfMeta?.signatures?.hasTampered || pdfMeta?.signatures?.hasInvalid),
  });

  flags.push({
    id: "pdf_sig_modified_after",
    label: "PDF modificado após a última assinatura",
    description: "Existem bytes adicionados após o ByteRange da última assinatura digital — alteração pós-assinatura.",
    severity: "warning",
    active: !!pdfMeta?.signatures?.hasModifiedAfterLastSig,
  });

  flags.push({
    id: "pdf_sig_weak_algo",
    label: "Assinatura PDF com hash fraco (MD5/SHA-1)",
    description: "Uma assinatura digital do PDF utiliza algoritmo criptográfico obsoleto (MD5 ou SHA-1).",
    severity: "warning",
    active: !!pdfMeta?.signatures?.hasWeakAlgo,
  });

  flags.push({
    id: "pdf_sig_self_signed",
    label: "Assinatura PDF com certificado autoassinado",
    description: "O certificado usado para assinar o PDF foi autoassinado e não emitido por uma Autoridade Certificadora.",
    severity: "warning",
    active: !!pdfMeta?.signatures?.hasSelfSigned,
  });

  flags.push({
    id: "pdf_sig_icp_pii",
    label: "Dados pessoais (CPF/CNPJ) em certificado ICP-Brasil",
    description: "O certificado digital embutido na assinatura do PDF expõe CPF, CNPJ ou data de nascimento em extensões ICP-Brasil.",
    severity: "info",
    active: !!(pdfMeta?.signatures?.signatures.some((s) => s.signerCert?.icpBrasil?.cpf || s.signerCert?.icpBrasil?.cnpj)),
  });

  flags.push({
    id: "edit",
    label: "Evidência de edição",
    description: "A data de modificação do arquivo difere em mais de 1h da data EXIF original.",
    severity: "warning",
    active: (() => {
      if (!basic || !exif?.dateTimeOriginal) return false;
      const orig = new Date(exif.dateTimeOriginal).getTime();
      const mod = basic.lastModified.getTime();
      return !isNaN(orig) && Math.abs(mod - orig) > 3_600_000;
    })(),
  });

  flags.push({
    id: "entropy",
    label: "Alta entropia (possível criptografia/compressão)",
    description: "Entropia de Shannon acima de 7.2 sugere dados cifrados ou altamente comprimidos.",
    severity: "warning",
    active: (basic?.entropy ?? 0) > 7.2,
  });

  flags.push({
    id: "thumbnail",
    label: "Miniatura EXIF embutida",
    description: "O EXIF contém uma versão miniatura da imagem que pode revelar conteúdo original antes de edições.",
    severity: "info",
    active: !!exif?.thumbnail,
  });

  flags.push({
    id: "xmp",
    label: "Metadados XMP presentes",
    description: "O arquivo contém metadados XMP que podem incluir histórico de edição e software usado.",
    severity: "info",
    active: !!exif?.xmp,
  });

  flags.push({
    id: "iptc",
    label: "Metadados IPTC presentes",
    description: "O arquivo contém metadados IPTC com informações do fotógrafo/agência.",
    severity: "info",
    active: !!exif?.iptc,
  });

  flags.push({
    id: "pdf_encrypted",
    label: "PDF protegido por senha",
    description: "O arquivo PDF possui proteção por criptografia.",
    severity: "warning",
    active: !!pdfMeta?.encrypted,
  });

  flags.push({
    id: "sig_mime_mismatch",
    label: "Assinatura de arquivo incompatível com o MIME",
    description: "Os magic bytes não correspondem ao tipo MIME declarado pelo navegador — possível disfarce de tipo.",
    severity: "warning",
    active: basic?.signature.match === false && basic.signature.detectedType !== "Unknown",
  });

  flags.push({
    id: "sig_ext_mismatch",
    label: "Assinatura de arquivo incompatível com a extensão",
    description: "Os magic bytes indicam um tipo incompatível com a extensão do arquivo — ex.: um .exe renomeado para .jpg.",
    severity: "danger",
    active: basic?.signature.extensionMatch === false && basic.signature.detectedType !== "Unknown",
  });

  flags.push({
    id: "zipbomb_warning",
    label: "Padrão suspeito de compressão",
    description: "A razão entre tamanho descomprimido e comprimido está acima do normal — pode indicar um zip bomb.",
    severity: "warning",
    active: zipBomb?.severity === "warning",
  });

  flags.push({
    id: "zipbomb_danger",
    label: "Possível zip bomb",
    description: "Padrões extremos de compressão, contagem de entradas ou arquivos aninhados foram detectados — extrair este arquivo é arriscado.",
    severity: "danger",
    active: zipBomb?.severity === "danger",
  });

  flags.push({
    id: "embedded_executable",
    label: "Assinatura de executável embutida",
    description: "Cabeçalho executável válido (PE/ELF/Mach-O) encontrado dentro de um arquivo que não deveria contê-lo — possível polyglot ou payload oculto.",
    severity: "danger",
    active: polyglot?.indicators.some((i) => i.severity === "danger") ?? false,
  });

  flags.push({
    id: "sfx_polyglot",
    label: "Dados antes da estrutura ZIP (SFX/polyglot)",
    description: "O arquivo contém uma estrutura ZIP válida que não começa no início do arquivo — padrão de autoextraível (SFX) ou polyglot.",
    severity: "warning",
    active: polyglot?.indicators.some((i) => i.id === "zip_prepended_data") ?? false,
  });

  flags.push({
    id: "macros",
    label: "Macros (VBA) detectadas",
    description: "O documento Office contém um projeto de macro VBA — macros podem executar código automaticamente ao abrir o arquivo.",
    severity: "warning",
    active: !!officeMacros?.detected,
  });

  flags.push({
    id: "entropy_region",
    label: "Região de alta entropia isolada",
    description: "Uma região localizada do arquivo tem entropia muito alta enquanto o restante é normal — possível payload cifrado/empacotado escondido.",
    severity: "warning",
    active: !!entropyRegions?.suspicious,
  });

  flags.push({
    id: "stego",
    label: "Possível esteganografia detectada",
    description: "Distribuição estatística dos bits menos significativos (pixels nativos) é suspeita.",
    severity: "warning",
    active: imageAnalysis?.steganography === "suspicious",
  });

  flags.push({
    id: "serial",
    label: "Número de série da câmera presente",
    description: "O EXIF contém o número de série do dispositivo que capturou a imagem.",
    severity: "warning",
    active: !!exif?.serialNumber,
  });

  flags.push({
    id: "author",
    label: "Autor ou organização identificado",
    description: "O arquivo contém nome de autor, câmera ou empresa em metadados EXIF, PDF ou Office.",
    severity: "info",
    active: !!(exif?.make || pdfMeta?.author || officeMeta?.creator || officeMeta?.company),
  });

  return flags;
}

function buildPrivacyScore(result: ForensicResult): number {
  const { exif, pdfMeta, officeMeta, mediaMeta } = result;
  let score = 0;
  if (exif?.gps || mediaMeta?.gps) score += 40;
  if (exif?.serialNumber) score += 15;
  if (exif?.make || exif?.model) score += 10;
  if (exif?.iptc && Object.keys(exif.iptc).length > 0) score += 10;
  if (pdfMeta?.author || officeMeta?.creator || officeMeta?.lastModifiedBy) score += 10;
  if (pdfMeta?.signatures?.signatures.some((s) => s.signerCert?.icpBrasil?.cpf || s.signerCert?.icpBrasil?.cnpj)) {
    score += 15;
  } else if (pdfMeta?.signatures && pdfMeta.signatures.count > 0) {
    score += 5;
  }
  if (officeMeta?.company) score += 5;
  if (exif?.software || mediaMeta?.encoder) score += 5;
  if (exif?.xmp && Object.keys(exif.xmp).length > 0) score += 5;
  return Math.min(100, score);
}

// ─── Processing pipeline ──────────────────────────────────────────────────────

async function processFile(
  file: File,
  onProgress: (partial: Partial<ForensicResult>) => void,
): Promise<void> {
  const buffer = await file.arrayBuffer();
  const u8 = new Uint8Array(buffer);

  const [basic, stringsData] = await Promise.all([
    computeBasicInfo(file, buffer),
    Promise.resolve(extractStringsDetailed(u8)),
  ]);
  onProgress({ basic, rawBytes: u8, strings: stringsData.ascii, stringsData, status: "processing" });

  let exif: ForensicResult["exif"] | undefined;
  let pdfMeta: ForensicResult["pdfMeta"] | undefined;
  let officeMeta: ForensicResult["officeMeta"] | undefined;
  let mediaMeta: ForensicResult["mediaMeta"] | undefined;
  let zipEntries: ForensicResult["zipEntries"] | undefined;
  let imageAnalysis: ForensicResult["imageAnalysis"] | undefined;
  let corruption: ForensicResult["corruption"] | undefined;

  const tasks: Promise<void>[] = [];

  if (isImage(file)) {
    tasks.push(
      extractExif(file).then((e) => { exif = e; }).catch(() => {}),
      analyzeImage(file).then((a) => { imageAnalysis = a; }).catch(() => {}),
    );
  }
  if (isPdf(file)) {
    tasks.push(extractPdfMeta(file).then((m) => { pdfMeta = m; }).catch(() => {}));
  }
  if (isOffice(file)) {
    tasks.push(extractOfficeMeta(file).then((m) => { officeMeta = m; }).catch(() => {}));
  }
  if (isMedia(file)) {
    tasks.push(extractMediaMeta(file, buffer).then((m) => { mediaMeta = m; }).catch(() => {}));
  }
  if (isZip(file) || isOffice(file)) {
    tasks.push(Promise.resolve().then(() => { zipEntries = listZipEntries(u8); }));
  }

  tasks.push(checkCorruption(file, u8).then((c) => { corruption = c; }).catch(() => {}));

  await Promise.allSettled(tasks);

  const zipBomb = zipEntries ? analyzeZipBomb(zipEntries, file.size) : undefined;
  const polyglot = scanEmbeddedExecutables(u8, basic.signature.detectedType);
  const entropyRegions = analyzeEntropyRegions(u8, basic.entropy);
  const officeMacros = detectOfficeMacros(zipEntries, file.name, stringsData.ascii);

  const partial: ForensicResult = {
    file,
    rawBytes: u8,
    basic,
    strings: stringsData.ascii,
    stringsData,
    exif,
    pdfMeta,
    officeMeta,
    mediaMeta,
    zipEntries,
    imageAnalysis,
    corruption,
    zipBomb,
    polyglot,
    officeMacros,
    entropyRegions,
    status: "processing",
  };
  const privacyScore = buildPrivacyScore(partial);
  const flags = buildFlags(partial);

  onProgress({
    exif,
    pdfMeta,
    officeMeta,
    mediaMeta,
    zipEntries,
    imageAnalysis,
    corruption,
    zipBomb,
    polyglot,
    officeMacros,
    entropyRegions,
    privacyScore,
    flags,
    status: "done",
  });
}

function buildExportableJson(result: ForensicResult) {
  return {
    basic: result.basic,
    corruption: result.corruption,
    exif: result.exif,
    pdfMeta: result.pdfMeta,
    officeMeta: result.officeMeta,
    mediaMeta: result.mediaMeta
      ? {
          ...result.mediaMeta,
          id3: result.mediaMeta.id3 ? { ...result.mediaMeta.id3, coverUrl: undefined } : undefined,
        }
      : undefined,
    zipEntries: result.zipEntries,
    zipBomb: result.zipBomb,
    polyglot: result.polyglot,
    officeMacros: result.officeMacros,
    entropyRegions: result.entropyRegions,
    iocs: result.stringsData?.iocs,
    privacyScore: result.privacyScore,
    flags: result.flags,
  };
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function ForenseClient() {
  const [result, setResult] = useState<ForensicResult>({ status: "idle" });
  const [compareResult, setCompareResult] = useState<ForensicResult | null>(null);
  const [compareMode, setCompareMode] = useState(false);
  const [activeTab, setActiveTab] = useState("geral");
  const [hexTargetOffset, setHexTargetOffset] = useState<number | null>(null);

  const handleUpload = useCallback(
    async (files: File[]) => {
      const file = files[0];
      if (!file) return;

      if (result.mediaMeta?.id3?.coverUrl) URL.revokeObjectURL(result.mediaMeta.id3.coverUrl);

      setResult({ status: "processing", file });
      setCompareResult(null);
      setCompareMode(false);
      setActiveTab("geral");
      setHexTargetOffset(null);

      try {
        await processFile(file, (partial) => {
          setResult((prev) => ({ ...prev, ...partial, file }));
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Erro desconhecido";
        toast.error(`Falha no processamento: ${msg}`);
        setResult({ status: "error", file, error: msg });
      }
    },
    [result.mediaMeta?.id3?.coverUrl],
  );

  const handleCompareUpload = useCallback(
    async (files: File[]) => {
      const file = files[0];
      if (!file) return;

      if (compareResult?.mediaMeta?.id3?.coverUrl) URL.revokeObjectURL(compareResult.mediaMeta.id3.coverUrl);

      setCompareResult({ status: "processing", file });

      try {
        await processFile(file, (partial) => {
          setCompareResult((prev) =>
            prev ? { ...prev, ...partial, file } : { ...partial, file, status: "processing" },
          );
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Erro desconhecido";
        toast.error(`Falha no processamento do 2º arquivo: ${msg}`);
        setCompareResult({ status: "error", file, error: msg });
      }
    },
    [compareResult?.mediaMeta?.id3?.coverUrl],
  );

  const toggleCompare = useCallback(() => {
    if (compareMode) {
      if (compareResult?.mediaMeta?.id3?.coverUrl) URL.revokeObjectURL(compareResult.mediaMeta.id3.coverUrl);
      setCompareResult(null);
      setCompareMode(false);
      if (activeTab === "comparar") setActiveTab("geral");
    } else {
      setCompareMode(true);
      setActiveTab("comparar");
    }
  }, [compareMode, compareResult, activeTab]);

  const jumpToHex = useCallback((offset: number) => {
    setHexTargetOffset(offset);
    setActiveTab("hex");
  }, []);

  const reset = useCallback(() => {
    if (result.mediaMeta?.id3?.coverUrl) URL.revokeObjectURL(result.mediaMeta.id3.coverUrl);
    if (compareResult?.mediaMeta?.id3?.coverUrl) URL.revokeObjectURL(compareResult.mediaMeta.id3.coverUrl);
    setResult({ status: "idle" });
    setCompareResult(null);
    setCompareMode(false);
    setActiveTab("geral");
    setHexTargetOffset(null);
  }, [result.mediaMeta?.id3?.coverUrl, compareResult?.mediaMeta?.id3?.coverUrl]);

  const exportJson = useCallback(() => {
    if (!result.basic) return;
    const blob = new Blob([JSON.stringify(buildExportableJson(result), null, 2)], { type: "application/json" });
    downloadBlob(blob, `forense_${result.basic.name}_${Date.now()}.json`);
    toast.success("JSON exportado!");
  }, [result]);

  const copyJson = useCallback(() => {
    if (!result.basic) return;
    navigator.clipboard.writeText(JSON.stringify(buildExportableJson(result), null, 2));
    toast.success("JSON copiado!");
  }, [result]);

  const exportMarkdown = useCallback(() => {
    if (!result.basic) return;
    const md = generateMarkdownReport(result);
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    downloadBlob(blob, `relatorio_forense_${result.basic.name}.md`);
    toast.success("Relatório Markdown exportado!");
  }, [result]);

  const exportHtmlPrint = useCallback(() => {
    if (!result.basic) return;
    const html = generateHtmlReport(result);
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const win = window.open(url, "_blank");
    if (!win) {
      downloadBlob(blob, `relatorio_forense_${result.basic.name}.html`);
      toast.success("Relatório HTML baixado!");
    } else {
      toast.success("Relatório aberto — use Imprimir para salvar em PDF!");
    }
  }, [result]);

  const handleAnonymize = useCallback(async () => {
    if (!result.file) return;
    try {
      const { blob, filename, detail } = await anonymizeFile(result.file, result.rawBytes);
      downloadBlob(blob, filename);
      toast.success(detail);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao anonimizar o arquivo.");
    }
  }, [result.file, result.rawBytes]);

  const hasGps = !!(result.exif?.gps || result.mediaMeta?.gps);
  const pdfSigCount = result.pdfMeta?.signatures?.count ?? 0;
  const hasPdfSignatures = pdfSigCount > 0;
  const timeline = buildTimeline(result);
  const hasTimeline = timeline.length >= 2;
  const compareReady = compareResult?.status === "done";

  if (result.status === "idle" || result.status === "error") {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 pb-24">
        <div className="w-full max-w-md flex flex-col gap-4">
          {result.status === "error" && (
            <div
              role="alert"
              className="rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive flex items-start justify-between gap-2"
            >
              <span>{result.error}</span>
              <button
                type="button"
                onClick={reset}
                className="text-xs underline underline-offset-2 shrink-0 hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
              >
                Limpar
              </button>
            </div>
          )}
          <FileDropzone
            onUpload={handleUpload}
            accept="*/*"
            icon={<ScanSearch size={22} className="text-muted-foreground" />}
            title="Analisador Forense"
            label="Arraste, clique ou cole (Ctrl+V) qualquer arquivo"
          />
          <div className="space-y-1.5 text-center px-2">
            <p className="text-xs text-muted-foreground leading-relaxed text-balance">
              <LockSimple size={12} className="inline-block mr-1.5 -mt-0.5 align-middle" />
              Análise 100% local — nenhum arquivo sai do navegador.
            </p>
            <p className="text-[11px] text-muted-foreground/80 leading-relaxed text-balance">
              Hashes · EXIF &amp; GPS · Assinaturas PDF (ICP-Brasil / CMS) · Strings &amp; IOCs · Hex · Comparação
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (result.status === "processing" && !result.basic) {
    return (
      <div className="max-w-4xl mx-auto pt-6 pb-24 px-4 space-y-5" aria-busy="true" aria-label="Processando arquivo">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Spinner className="size-4 shrink-0" />
            <div className="space-y-1.5 min-w-0">
              <p className="font-semibold text-sm truncate">{result.file?.name ?? "Processando arquivo…"}</p>
              <p className="text-xs text-muted-foreground">Calculando hashes, entropia e metadados…</p>
            </div>
          </div>
        </div>
        <Separator />
        <div className="flex gap-2">
          <Skeleton className="h-8 w-16" />
          <Skeleton className="h-8 w-24" />
          <Skeleton className="h-8 w-28" />
          <Skeleton className="h-8 w-16" />
          <Skeleton className="h-8 w-20" />
        </div>
        <div className="space-y-2.5 pt-2">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-3/4" />
        </div>
      </div>
    );
  }

  const file = result.file!;
  const isProcessing = result.status === "processing";
  const canAnonymize = isImage(file) || isPdf(file) || isOoxml(file);
  const activeFlagsCount = (result.flags ?? []).filter((f) => f.active).length;
  const dangerFlagsCount = (result.flags ?? []).filter((f) => f.active && f.severity === "danger").length;
  const pdfSigs = result.pdfMeta?.signatures;

  return (
    <div className="max-w-4xl mx-auto pt-6 pb-24 px-4 space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <ScanSearch size={20} className="shrink-0 text-muted-foreground" />
          <div className="min-w-0">
            <h1 className="font-semibold text-sm truncate leading-tight">{file.name}</h1>
            <p className="text-xs text-muted-foreground tabular-nums mt-0.5">
              {formatBytes(file.size)} · {file.type || "tipo desconhecido"}
            </p>
          </div>
          {isProcessing && <Spinner className="size-4 ml-1 shrink-0" />}
        </div>
        <div className="flex gap-2 flex-wrap">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm" variant="outline" disabled={!result.basic}>
                <Download size={13} />
                Exportar
                <CaretDown size={11} className="opacity-70" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={exportHtmlPrint}>
                <FileHtml size={14} />Relatório HTML / Imprimir PDF
              </DropdownMenuItem>
              <DropdownMenuItem onClick={exportMarkdown}>
                <FileText size={14} />Relatório Markdown (.md)
              </DropdownMenuItem>
              <DropdownMenuItem onClick={exportJson}>
                <FileCode size={14} />Baixar JSON bruto
              </DropdownMenuItem>
              <DropdownMenuItem onClick={copyJson}>
                <Copy size={14} />Copiar JSON
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {canAnonymize && (
            <Button size="sm" variant="outline" onClick={handleAnonymize} disabled={isProcessing}>
              <ShieldOff size={13} />Anonimizar
            </Button>
          )}
          <Button
            size="sm"
            variant={compareMode ? "default" : "outline"}
            onClick={toggleCompare}
            disabled={isProcessing}
          >
            <GitCompare size={13} />
            {compareMode ? "Fechar comparação" : "Comparar"}
          </Button>
          <Button size="sm" variant="ghost" onClick={reset}>
            <RefreshCw size={13} />Novo
          </Button>
        </div>
      </div>

      {/* Verdict summary strip */}
      {!isProcessing && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {result.corruption && <CorruptionBadge status={result.corruption.status} />}
          {result.privacyScore !== undefined && <PrivacyBadge score={result.privacyScore} />}
          {activeFlagsCount > 0 && (
            <button
              type="button"
              onClick={() => setActiveTab("forense")}
              className="inline-flex items-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Badge
                variant={dangerFlagsCount > 0 ? "destructive" : "outline"}
                className={
                  dangerFlagsCount > 0
                    ? "gap-1 tabular-nums cursor-pointer"
                    : "gap-1 tabular-nums cursor-pointer border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-300"
                }
              >
                <ShieldWarning size={11} />
                {activeFlagsCount} {activeFlagsCount === 1 ? "alerta" : "alertas"}
              </Badge>
            </button>
          )}
          {hasPdfSignatures && pdfSigs && (
            <button
              type="button"
              onClick={() => setActiveTab("assinaturas")}
              className="inline-flex items-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Badge
                variant={pdfSigs.hasTampered || pdfSigs.hasInvalid ? "destructive" : "outline"}
                className={
                  pdfSigs.hasTampered || pdfSigs.hasInvalid
                    ? "gap-1 tabular-nums cursor-pointer"
                    : pdfSigs.hasModifiedAfterLastSig
                      ? "gap-1 tabular-nums cursor-pointer border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-300"
                      : "gap-1 tabular-nums cursor-pointer border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                }
              >
                <SealCheck size={11} />
                {pdfSigs.count} {pdfSigs.count === 1 ? "assinatura PDF" : "assinaturas PDF"}
                {pdfSigs.hasTampered
                  ? " · adulterada"
                  : pdfSigs.hasInvalid
                    ? " · inválida"
                    : pdfSigs.hasModifiedAfterLastSig
                      ? " · modificado após"
                      : " · íntegra"}
              </Badge>
            </button>
          )}
        </div>
      )}

      <Separator />

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="flex-wrap h-auto gap-1">
          <TabsTrigger value="geral" className="text-xs">Geral</TabsTrigger>
          <TabsTrigger value="metadados" className="text-xs">Metadados</TabsTrigger>
          <TabsTrigger value="strings" className="text-xs">Strings & IOCs</TabsTrigger>
          <TabsTrigger value="hex" className="text-xs">
            <Binary size={11} className="mr-1" />Hex
          </TabsTrigger>
          {hasGps && <TabsTrigger value="localizacao" className="text-xs">Localização</TabsTrigger>}
          {hasPdfSignatures && (
            <TabsTrigger value="assinaturas" className="text-xs">
              <SealCheck size={11} className="mr-1" />Assinaturas ({pdfSigCount})
            </TabsTrigger>
          )}
          {hasTimeline && (
            <TabsTrigger value="timeline" className="text-xs">
              <Clock size={11} className="mr-1" />Timeline
            </TabsTrigger>
          )}
          <TabsTrigger value="forense" className="text-xs">Forense</TabsTrigger>
          {compareMode && (
            <TabsTrigger value="comparar" className="text-xs">
              <GitCompare size={11} className="mr-1" />Comparar
            </TabsTrigger>
          )}
        </TabsList>

        <TabsContent value="geral" className="mt-4">
          <TabGeral result={result} onJumpToHex={jumpToHex} />
        </TabsContent>

        <TabsContent value="metadados" className="mt-4">
          <TabMetadata result={result} />
        </TabsContent>

        <TabsContent value="strings" className="mt-4">
          {result.stringsData ? (
            <TabStrings stringsData={result.stringsData} />
          ) : (
            <p className="text-muted-foreground text-sm py-4 text-center">Extraindo strings e IOCs…</p>
          )}
        </TabsContent>

        <TabsContent value="hex" className="mt-4">
          <TabHex bytes={result.rawBytes} targetOffset={hexTargetOffset} />
        </TabsContent>

        {hasGps && (
          <TabsContent value="localizacao" className="mt-4">
            <TabLocation result={result} />
          </TabsContent>
        )}

        {hasPdfSignatures && result.pdfMeta?.signatures && (
          <TabsContent value="assinaturas" className="mt-4">
            <TabPdfSignatures
              analysis={result.pdfMeta.signatures}
              fileSize={file.size}
              onJumpToHex={jumpToHex}
            />
          </TabsContent>
        )}

        {hasTimeline && (
          <TabsContent value="timeline" className="mt-4">
            <TabTimeline result={result} />
          </TabsContent>
        )}

        <TabsContent value="forense" className="mt-4">
          <TabForensic
            result={result}
            onJumpToHex={jumpToHex}
            onOpenSignatures={hasPdfSignatures ? () => setActiveTab("assinaturas") : undefined}
          />
        </TabsContent>

        {compareMode && (
          <TabsContent value="comparar" className="mt-4">
            {!compareResult || compareResult.status === "idle" ? (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  Selecione um segundo arquivo para comparar com{" "}
                  <span className="font-medium text-foreground">{file.name}</span>.
                </p>
                <FileDropzone
                  onUpload={handleCompareUpload}
                  accept="*/*"
                  label="Arraste ou clique para selecionar o segundo arquivo"
                />
              </div>
            ) : compareResult.status === "processing" && !compareResult.basic ? (
              <div className="flex flex-col items-center gap-3 py-12">
                <Spinner />
                <p className="text-muted-foreground text-sm">Processando segundo arquivo…</p>
              </div>
            ) : compareReady ? (
              <CompareView a={result} b={compareResult} />
            ) : (
              <div className="space-y-3">
                {compareResult.status === "error" && (
                  <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
                    {compareResult.error}
                  </div>
                )}
                <FileDropzone onUpload={handleCompareUpload} accept="*/*" label="Tentar com outro arquivo" />
              </div>
            )}
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
