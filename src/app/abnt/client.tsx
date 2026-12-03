"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  BookOpen,
  BookBookmark,
  Newspaper,
  Article,
  GraduationCap,
  Globe,
  PresentationChart,
  UsersThree,
  Scales,
  FilmStrip,
  Desktop,
  Calendar,
  Check,
  Code,
  Copy,
  DownloadSimple as Download,
  LinkSimple as Link2,
  SpinnerGap as Loader2,
  ArrowCounterClockwise as RotateCcw,
  MagnifyingGlass as Search,
  Sparkle as Sparkles,
  Trash as Trash2,
  UserPlus,
  MagicWand as Wand2,
  X,
  BookmarkSimple as BookmarkPlus,
  ListNumbers as ListOrdered,
  Quotes,
  CaretDown,
  CaretUp,
  PencilSimple,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useLocalStorage } from "@/hooks/use-local-storage";
import {
  AUTHOR_ROLE_LABELS,
  createEmptyAuthor,
  createEmptyFormData,
  MATERIAL_TYPES,
  type AuthorEntityType,
  type AuthorEntry,
  type AuthorRole,
  type DateFormatMode,
  type MaterialTypeId,
  type PublicationMedium,
  type ReferenceFormData,
} from "./types";
import { ABNT_EXAMPLES } from "./examples";
import {
  decodeFormFromQuery,
  encodeFormToQuery,
  formatAbntReference,
  splitFullNameForAbnt,
} from "./abnt-formatter";
import { detectLookupType, performAutoLookup } from "./auto-lookup";

interface SavedReferenceItem {
  id: string;
  typeId: MaterialTypeId;
  referenceHtml: string;
  referenceText: string;
  citationParenthetical: string;
  formData: ReferenceFormData;
  createdAt: number;
}

const MATERIAL_ICONS: Record<MaterialTypeId, React.ReactNode> = {
  book: <BookOpen size={14} />,
  "book-chapter": <BookBookmark size={14} />,
  "article-periodical": <Article size={14} />,
  "newspaper-article": <Newspaper size={14} />,
  academic: <GraduationCap size={14} />,
  website: <Globe size={14} />,
  "event-paper": <PresentationChart size={14} />,
  "event-monograph": <UsersThree size={14} />,
  legislation: <Scales size={14} />,
  video: <FilmStrip size={14} />,
  software: <Desktop size={14} />,
};

const MEDIUM_OPTIONS: { value: PublicationMedium; label: string }[] = [
  { value: "standard", label: "Impresso" },
  { value: "online", label: "Online" },
  { value: "ebook", label: "E-book" },
  { value: "cdrom", label: "CD-ROM" },
  { value: "dvd", label: "DVD" },
];

function getTodayBr(): string {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, "0");
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const yyyy = now.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

async function copyRichHtml(html: string, plainText: string, label: string) {
  try {
    if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
      const htmlBlob = new Blob([html], { type: "text/html" });
      const textBlob = new Blob([plainText], { type: "text/plain" });
      await navigator.clipboard.write([
        new ClipboardItem({
          "text/html": htmlBlob,
          "text/plain": textBlob,
        }),
      ]);
      toast.success(`${label} copiada com formatação (negrito/itálico)!`);
      return;
    }
  } catch {
    // Fallback para writeText
  }
  await navigator.clipboard.writeText(plainText);
  toast.success(`${label} copiada!`);
}

// ─── Author List Section ──────────────────────────────────────────────────────

interface AuthorSectionProps {
  title: string;
  subtitle?: string;
  authors: AuthorEntry[];
  etAl: boolean;
  allowedRoles?: AuthorRole[];
  onChangeAuthors: (authors: AuthorEntry[]) => void;
  onChangeEtAl: (val: boolean) => void;
}

function AuthorListSection({
  title,
  subtitle,
  authors,
  etAl,
  allowedRoles = [
    "author",
    "organizer",
    "coordinator",
    "editor",
    "translator",
    "illustrator",
  ],
  onChangeAuthors,
  onChangeEtAl,
}: AuthorSectionProps) {
  const updateAuthor = (id: string, patch: Partial<AuthorEntry>) => {
    onChangeAuthors(authors.map((a) => (a.id === id ? { ...a, ...patch } : a)));
  };

  const addAuthor = () => {
    const lastRole = authors[authors.length - 1]?.role ?? "author";
    onChangeAuthors([...authors, createEmptyAuthor(lastRole)]);
  };

  const removeAuthor = (id: string) => {
    if (authors.length <= 1) {
      onChangeAuthors([createEmptyAuthor("author")]);
      return;
    }
    onChangeAuthors(authors.filter((a) => a.id !== id));
  };

  const handleSplitFullName = (author: AuthorEntry) => {
    const raw = `${author.firstName} ${author.lastName}`.trim();
    if (!raw) return;
    const { firstName, lastName } = splitFullNameForAbnt(raw);
    updateAuthor(author.id, { firstName, lastName });
    toast.success(`Separado: ${lastName.toUpperCase()}, ${firstName}`);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
            {title}
          </span>
          {subtitle && (
            <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>
          )}
        </div>
        <div className="flex items-center gap-3">
          <label
            htmlFor={`etal-${title}`}
            className="flex items-center gap-1.5 text-xs text-muted-foreground cursor-pointer select-none"
          >
            <Switch
              id={`etal-${title}`}
              checked={etAl}
              onCheckedChange={onChangeEtAl}
            />
            <span>
              Usar <i>et al.</i>
            </span>
          </label>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={addAuthor}
            className="h-7 text-xs"
          >
            <UserPlus className="size-3.5" />
            Adicionar
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        {authors.map((author, idx) => (
          <div
            key={author.id}
            className="rounded-xl border bg-background p-3 flex flex-col gap-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-mono text-muted-foreground">
                  #{idx + 1}
                </span>

                {/* Segmented Pessoa / Organização */}
                <div className="flex rounded-lg border overflow-hidden h-7">
                  {(
                    [
                      { value: "person", label: "Pessoa" },
                      { value: "organization", label: "Organização" },
                    ] as { value: AuthorEntityType; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() =>
                        updateAuthor(author.id, { entityType: opt.value })
                      }
                      className={cn(
                        "px-2.5 text-[11px] font-medium transition-colors border-r last:border-r-0",
                        author.entityType === opt.value
                          ? "bg-primary text-primary-foreground"
                          : "bg-background text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {allowedRoles.length > 1 && (
                  <Select
                    value={author.role}
                    onValueChange={(v) =>
                      updateAuthor(author.id, { role: v as AuthorRole })
                    }
                  >
                    <SelectTrigger className="h-7 text-xs w-[132px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {allowedRoles.map((role) => (
                        <SelectItem key={role} value={role} className="text-xs">
                          {AUTHOR_ROLE_LABELS[role]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>

              <button
                type="button"
                onClick={() => removeAuthor(author.id)}
                title="Limpar ou remover autor"
                className="p-1 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-md transition-colors"
              >
                <X className="size-3.5" />
              </button>
            </div>

            {author.entityType === "organization" ? (
              <Input
                placeholder="Nome da Organização ou Entidade (ex: IBGE, BRASIL, ABNT)"
                value={author.lastName}
                onChange={(e) =>
                  updateAuthor(author.id, {
                    lastName: e.target.value,
                    firstName: "",
                  })
                }
                className="h-9 text-sm"
              />
            ) : (
              <div className="grid sm:grid-cols-2 gap-2">
                <div className="flex flex-col gap-1">
                  <Label className="text-[11px] text-muted-foreground">
                    Nome e nome do meio
                  </Label>
                  <Input
                    placeholder="Ex: Maria Andrade (ou cole nome completo)"
                    value={author.firstName}
                    onChange={(e) =>
                      updateAuthor(author.id, { firstName: e.target.value })
                    }
                    onBlur={() => {
                      if (
                        author.firstName.trim().includes(" ") &&
                        !author.lastName.trim()
                      ) {
                        handleSplitFullName(author);
                      }
                    }}
                    className="h-9 text-sm"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between">
                    <Label className="text-[11px] text-muted-foreground">
                      Último sobrenome
                    </Label>
                    {author.firstName.trim().includes(" ") &&
                      !author.lastName.trim() && (
                        <button
                          type="button"
                          onClick={() => handleSplitFullName(author)}
                          className="text-[11px] text-primary hover:underline flex items-center gap-0.5"
                        >
                          <Wand2 className="size-3" /> Separar
                        </button>
                      )}
                  </div>
                  <Input
                    placeholder="Ex: Lima, Silva Filho"
                    value={author.lastName}
                    onChange={(e) =>
                      updateAuthor(author.id, { lastName: e.target.value })
                    }
                    className="h-9 text-sm"
                  />
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function AbntFormatterClient() {
  const [formData, setFormData] = useState<ReferenceFormData>(
    () => ABNT_EXAMPLES.book,
  );
  const [savedRefs, setSavedRefs] = useLocalStorage<SavedReferenceItem[]>(
    "abnt-saved-references",
    [],
  );
  const [editingId, setEditingId] = useState<string | null>(null);
  const [lookupQuery, setLookupQuery] = useState("");
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [showOptional, setShowOptional] = useState(false);
  const [rightTab, setRightTab] = useState<"citations" | "saved">("citations");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Carregar estado compartilhado via URL (?ref=...) na inicialização
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const decoded = decodeFormFromQuery(params);
    if (decoded) {
      setFormData(decoded);
      toast.success("Referência carregada a partir do link compartilhado!");
      return;
    }
    const typeParam = params.get("type") as MaterialTypeId | null;
    if (typeParam && MATERIAL_TYPES.some((t) => t.id === typeParam)) {
      setFormData(ABNT_EXAMPLES[typeParam] ?? createEmptyFormData(typeParam));
    }
  }, []);

  const currentTypeMeta = useMemo(
    () =>
      MATERIAL_TYPES.find((t) => t.id === formData.typeId) ?? MATERIAL_TYPES[0],
    [formData.typeId],
  );

  const formatted = useMemo(() => formatAbntReference(formData), [formData]);

  const detectedQueryKind = useMemo(
    () => detectLookupType(lookupQuery),
    [lookupQuery],
  );

  const flashCopied = (key: string) => {
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((c) => (c === key ? null : c)), 1400);
  };

  const updateField = <K extends keyof ReferenceFormData>(
    key: K,
    value: ReferenceFormData[K],
  ) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
  };

  const handleSelectMaterialType = (newType: MaterialTypeId) => {
    const meta = MATERIAL_TYPES.find((t) => t.id === newType);
    setEditingId(null);
    setFormData((prev) => ({
      ...prev,
      typeId: newType,
      medium: meta?.defaultMedium ?? prev.medium,
      dateFormat:
        newType === "newspaper-article" && prev.dateFormat === "year"
          ? "full"
          : prev.dateFormat,
    }));
  };

  const loadExampleForCurrentType = () => {
    const example = ABNT_EXAMPLES[formData.typeId];
    if (example) {
      setEditingId(null);
      setFormData(structuredClone(example));
      toast.success(`Exemplo de "${currentTypeMeta.shortLabel}" preenchido!`);
    }
  };

  const clearForm = () => {
    setEditingId(null);
    setFormData(createEmptyFormData(formData.typeId));
    toast.success("Campos limpos.");
  };

  const handleAutoLookup = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!lookupQuery.trim()) return;
    setIsLookingUp(true);
    try {
      const { data, detectedType } = await performAutoLookup(lookupQuery);
      setEditingId(null);
      setFormData(data);
      const labelMap = { isbn: "ISBN", doi: "DOI", url: "URL" };
      toast.success(
        `Dados preenchidos automaticamente via ${labelMap[detectedType]}!`,
      );
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Não foi possível buscar os dados automaticamente.",
      );
    } finally {
      setIsLookingUp(false);
    }
  };

  const handleShareLink = async () => {
    const query = encodeFormToQuery(formData);
    if (!query || typeof window === "undefined") return;
    const url = `${window.location.origin}${window.location.pathname}?${query}`;
    window.history.replaceState(null, "", `?${query}`);
    await navigator.clipboard.writeText(url);
    flashCopied("share");
    toast.success("Link compartilhável copiado!");
  };

  const saveToMyReferences = () => {
    if (!formatted.referenceText.trim()) {
      toast.error("Preencha os dados antes de salvar a referência.");
      return;
    }
    const payload: SavedReferenceItem = {
      id: editingId ?? Date.now().toString(),
      typeId: formData.typeId,
      referenceHtml: formatted.referenceHtml,
      referenceText: formatted.referenceText,
      citationParenthetical: formatted.citations.parenthetical.replace(
        /<\/?i>/g,
        "",
      ),
      formData: structuredClone(formData),
      createdAt: Date.now(),
    };

    setSavedRefs((prev) => {
      const without = editingId ? prev.filter((r) => r.id !== editingId) : prev;
      return [...without, payload].sort((a, b) =>
        a.referenceText.localeCompare(b.referenceText, "pt-BR"),
      );
    });

    toast.success(
      editingId
        ? "Referência atualizada na sua lista!"
        : "Adicionada à sua lista (ordem alfabética)!",
    );
    setEditingId(null);
    setRightTab("saved");
  };

  const copyAllSavedReferences = async () => {
    if (savedRefs.length === 0) return;
    const sorted = [...savedRefs].sort((a, b) =>
      a.referenceText.localeCompare(b.referenceText, "pt-BR"),
    );
    const htmlList = sorted.map((r) => `<p>${r.referenceHtml}</p>`).join("\n");
    const textList = sorted.map((r) => r.referenceText).join("\n\n");
    await copyRichHtml(htmlList, textList, "Lista de referências");
    flashCopied("all-saved");
  };

  const exportSavedTxt = () => {
    if (savedRefs.length === 0) return;
    const sorted = [...savedRefs].sort((a, b) =>
      a.referenceText.localeCompare(b.referenceText, "pt-BR"),
    );
    const content = `REFERÊNCIAS\n\n${sorted.map((r) => r.referenceText).join("\n\n")}\n`;
    const url = URL.createObjectURL(
      new Blob([content], { type: "text/plain;charset=utf-8" }),
    );
    Object.assign(document.createElement("a"), {
      href: url,
      download: "referencias-abnt.txt",
    }).click();
    URL.revokeObjectURL(url);
    toast.success("Lista exportada em .txt!");
  };

  // Count filled optional fields so user sees when extras are populated even if collapsed
  const filledOptionalCount = [
    formData.edition,
    formData.totalPages,
    formData.totalSheets,
    formData.volume,
    formData.issueNumber,
    formData.yearNumber,
    formData.sectionOrCaderno,
    formData.pageRange,
    formData.isbn,
  ].filter((v) => v.trim().length > 0).length;

  const hasOptionalFields = [
    "book",
    "book-chapter",
    "article-periodical",
    "newspaper-article",
    "academic",
    "website",
    "event-paper",
    "legislation",
  ].includes(formData.typeId);

  return (
    <div className="min-h-screen px-4 py-6 sm:px-6">
      <div className="max-w-6xl mx-auto flex flex-col gap-5">
        {/* Compact Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-lg font-semibold tracking-tight">
              Formatador ABNT
            </h1>
            <Badge variant="secondary" className="text-[11px] font-normal">
              NBR 6023:2018 · NBR 10520:2023
            </Badge>
          </div>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={loadExampleForCurrentType}
              className="h-8 text-xs"
            >
              <Sparkles className="size-3.5 text-primary" />
              Ver exemplo
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={clearForm}
              className="h-8 text-xs text-muted-foreground"
            >
              <RotateCcw className="size-3.5" />
              Limpar
            </Button>
          </div>
        </div>

        {/* Smart Auto-Lookup Bar (ISBN / DOI / URL) */}
        <form
          onSubmit={handleAutoLookup}
          className="rounded-2xl border bg-muted/20 p-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
        >
          <div className="relative flex-1 flex items-center">
            <Search className="size-4 text-muted-foreground absolute left-3 pointer-events-none" />
            <Input
              value={lookupQuery}
              onChange={(e) => setLookupQuery(e.target.value)}
              placeholder="Cole um ISBN, DOI ou URL para preencher automaticamente…"
              className="pl-9 pr-24 h-10 bg-background text-sm rounded-xl"
            />
            {detectedQueryKind && (
              <Badge
                variant="secondary"
                className="absolute right-2.5 text-[10px] uppercase pointer-events-none"
              >
                {detectedQueryKind}
              </Badge>
            )}
          </div>
          <Button
            type="submit"
            disabled={isLookingUp || !lookupQuery.trim()}
            className="h-10 shrink-0 rounded-xl"
          >
            {isLookingUp ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Wand2 className="size-4" />
            )}
            Importar dados
          </Button>
        </form>

        {/* Material Type Horizontal Selector (All 11 types visible, no redundant Select) */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {MATERIAL_TYPES.map((t) => {
              const active = formData.typeId === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => handleSelectMaterialType(t.id)}
                  className={cn(
                    "flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs border whitespace-nowrap transition-all shrink-0",
                    active
                      ? "bg-primary text-primary-foreground border-primary font-medium shadow-sm"
                      : "bg-background text-muted-foreground hover:text-foreground hover:border-foreground/30 border-border",
                  )}
                >
                  {MATERIAL_ICONS[t.id]}
                  <span>{t.shortLabel}</span>
                </button>
              );
            })}
          </div>
          <p className="text-xs text-muted-foreground px-0.5">
            {currentTypeMeta.description}
          </p>
        </div>

        {/* Editing saved reference indicator */}
        {editingId && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-primary/40 bg-primary/5 px-3.5 py-2 text-xs">
            <span className="flex items-center gap-1.5 text-foreground">
              <PencilSimple size={14} className="text-primary" />
              Editando referência salva — clique em <b>Atualizar na Lista</b> para salvar as alterações.
            </span>
            <button
              type="button"
              onClick={() => setEditingId(null)}
              className="text-muted-foreground hover:text-foreground underline"
            >
              Cancelar edição
            </button>
          </div>
        )}

        {/* Main Grid: Form (Left) + Sticky Preview & Tabs (Right) */}
        <div className="grid lg:grid-cols-[1.35fr_1fr] gap-5 items-start">
          {/* Left Column: Dynamic Form */}
          <div className="flex flex-col gap-4">
            {/* 1. Part Authors & Part Title */}
            {(currentTypeMeta.hasPartAuthors || currentTypeMeta.hasPartTitle) && (
              <div className="rounded-2xl border bg-muted/20 p-4 flex flex-col gap-4">
                {currentTypeMeta.hasPartAuthors && (
                  <AuthorListSection
                    title={
                      formData.typeId === "book-chapter"
                        ? "Autores do Capítulo / Parte"
                        : formData.typeId === "website"
                          ? "Autores da Página (Opcional)"
                          : "Autores do Artigo / Trabalho"
                    }
                    subtitle={
                      formData.typeId === "website"
                        ? "Preencha caso seja uma matéria ou post específico dentro de um portal."
                        : undefined
                    }
                    authors={formData.partAuthors}
                    etAl={formData.partAuthorsEtAl}
                    allowedRoles={
                      formData.typeId === "website"
                        ? ["author", "editor"]
                        : ["author"]
                    }
                    onChangeAuthors={(a) => updateField("partAuthors", a)}
                    onChangeEtAl={(v) => updateField("partAuthorsEtAl", v)}
                  />
                )}

                {currentTypeMeta.hasPartTitle && (
                  <div className="grid sm:grid-cols-2 gap-3 pt-3 border-t">
                    <div className="flex flex-col gap-1.5">
                      <Label className="text-xs font-medium">
                        {formData.typeId === "book-chapter"
                          ? "Título do capítulo ou parte"
                          : formData.typeId === "website"
                            ? "Título da matéria / página (opcional)"
                            : "Título do artigo ou trabalho"}
                      </Label>
                      <Input
                        placeholder={
                          formData.typeId === "book-chapter"
                            ? "Ex: Imagens da juventude na era moderna"
                            : "Ex: Notas curtas"
                        }
                        value={formData.partTitle}
                        onChange={(e) => updateField("partTitle", e.target.value)}
                        className="h-9 bg-background text-sm"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <Label className="text-xs font-medium text-muted-foreground">
                        Subtítulo da parte (opcional)
                      </Label>
                      <Input
                        placeholder="Complemento do título"
                        value={formData.partSubtitle}
                        onChange={(e) =>
                          updateField("partSubtitle", e.target.value)
                        }
                        className="h-9 bg-background text-sm"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 2. Whole Work Authors */}
            {currentTypeMeta.hasWholeAuthors && (
              <div className="rounded-2xl border bg-muted/20 p-4 flex flex-col gap-3">
                <AuthorListSection
                  title={
                    formData.typeId === "book-chapter"
                      ? "Autores / Organizadores do Livro (In:)"
                      : formData.typeId === "website"
                        ? "Autor(es) ou Organização do Site"
                        : "Autores / Contribuidores"
                  }
                  authors={formData.authors}
                  etAl={formData.authorsEtAl}
                  onChangeAuthors={(a) => updateField("authors", a)}
                  onChangeEtAl={(v) => updateField("authorsEtAl", v)}
                />
              </div>
            )}

            {/* 3. Core Publication Data */}
            <div className="rounded-2xl border bg-muted/20 p-4 flex flex-col gap-4">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                Dados da Publicação ({currentTypeMeta.shortLabel})
              </span>

              {/* Legislation */}
              {formData.typeId === "legislation" && (
                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs font-medium">
                      Jurisdição / Órgão
                    </Label>
                    <Input
                      placeholder="Ex: BRASIL, SÃO PAULO (Estado)"
                      value={formData.jurisdiction}
                      onChange={(e) =>
                        updateField("jurisdiction", e.target.value)
                      }
                      className="h-9 bg-background text-sm"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs font-medium">
                      Epígrafe (Tipo, nº e data)
                    </Label>
                    <Input
                      placeholder="Ex: Lei nº 10.406, de 10 de janeiro de 2002"
                      value={formData.title}
                      onChange={(e) => updateField("title", e.target.value)}
                      className="h-9 bg-background text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2 flex flex-col gap-1.5">
                    <Label className="text-xs font-medium">Ementa</Label>
                    <Input
                      placeholder="Ex: Institui o Código Civil."
                      value={formData.normDescription}
                      onChange={(e) =>
                        updateField("normDescription", e.target.value)
                      }
                      className="h-9 bg-background text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2 flex flex-col gap-1.5">
                    <Label className="text-xs font-medium">
                      Publicação oficial
                    </Label>
                    <Input
                      placeholder="Ex: Diário Oficial da União: seção 1"
                      value={formData.officialPublication}
                      onChange={(e) =>
                        updateField("officialPublication", e.target.value)
                      }
                      className="h-9 bg-background text-sm"
                    />
                  </div>
                </div>
              )}

              {/* Event Metadata */}
              {(formData.typeId === "event-paper" ||
                formData.typeId === "event-monograph") && (
                <div className="grid sm:grid-cols-4 gap-3 pb-3 border-b">
                  <div className="sm:col-span-2 flex flex-col gap-1.5">
                    <Label className="text-xs font-medium">Nome do Evento</Label>
                    <Input
                      placeholder="Ex: SIMPÓSIO BRASILEIRO DE BANCO DE DADOS"
                      value={formData.eventName}
                      onChange={(e) => updateField("eventName", e.target.value)}
                      className="h-9 bg-background text-sm"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs font-medium">Nº</Label>
                    <Input
                      placeholder="Ex: 9"
                      value={formData.eventNumber}
                      onChange={(e) =>
                        updateField("eventNumber", e.target.value)
                      }
                      className="h-9 bg-background text-sm"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs font-medium">Ano</Label>
                    <Input
                      placeholder="Ex: 2024"
                      value={formData.eventYear}
                      onChange={(e) => updateField("eventYear", e.target.value)}
                      className="h-9 bg-background text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2 flex flex-col gap-1.5">
                    <Label className="text-xs font-medium">
                      Cidade do evento
                    </Label>
                    <Input
                      placeholder="Ex: São Paulo"
                      value={formData.eventPlace}
                      onChange={(e) => updateField("eventPlace", e.target.value)}
                      className="h-9 bg-background text-sm"
                    />
                  </div>
                </div>
              )}

              {/* Title & Subtitle */}
              {formData.typeId !== "legislation" && (
                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs font-medium">
                      {formData.typeId === "article-periodical"
                        ? "Título do periódico / revista"
                        : formData.typeId === "newspaper-article"
                          ? "Título do jornal"
                          : formData.typeId === "book-chapter"
                            ? "Título do livro"
                            : formData.typeId === "event-paper" ||
                                formData.typeId === "event-monograph"
                              ? "Título dos anais / proceedings"
                              : formData.typeId === "website"
                                ? "Título do site ou página"
                                : "Título"}
                    </Label>
                    <Input
                      placeholder={
                        formData.typeId === "article-periodical"
                          ? "Ex: Revista de Saúde Pública"
                          : formData.typeId === "event-paper" ||
                              formData.typeId === "event-monograph"
                            ? "Ex: Anais [...]"
                            : "Ex: Gestão de pessoas"
                      }
                      value={formData.title}
                      onChange={(e) => updateField("title", e.target.value)}
                      className="h-9 bg-background text-sm"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs font-medium text-muted-foreground">
                      Subtítulo (opcional)
                    </Label>
                    <Input
                      placeholder="Complemento do título"
                      value={formData.subtitle}
                      onChange={(e) => updateField("subtitle", e.target.value)}
                      className="h-9 bg-background text-sm"
                    />
                  </div>
                </div>
              )}

              {/* Academic specific fields */}
              {formData.typeId === "academic" && (
                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs font-medium">
                      Tipo do trabalho
                    </Label>
                    <Input
                      placeholder="Ex: Trabalho de Conclusão de Curso, Dissertação, Tese"
                      value={formData.academicType}
                      onChange={(e) =>
                        updateField("academicType", e.target.value)
                      }
                      className="h-9 bg-background text-sm"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs font-medium">Grau e curso</Label>
                    <Input
                      placeholder="Ex: Bacharelado em Engenharia Mecânica"
                      value={formData.academicDegree}
                      onChange={(e) =>
                        updateField("academicDegree", e.target.value)
                      }
                      className="h-9 bg-background text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2 flex flex-col gap-1.5">
                    <Label className="text-xs font-medium">
                      Instituição / Universidade
                    </Label>
                    <Input
                      placeholder="Ex: Universidade Federal de Mato Grosso do Sul"
                      value={formData.academicInstitution}
                      onChange={(e) =>
                        updateField("academicInstitution", e.target.value)
                      }
                      className="h-9 bg-background text-sm"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs font-medium text-muted-foreground">
                      Orientador(a) (opcional)
                    </Label>
                    <Input
                      placeholder="Nome completo"
                      value={formData.advisor}
                      onChange={(e) => updateField("advisor", e.target.value)}
                      className="h-9 bg-background text-sm"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs font-medium text-muted-foreground">
                      Ano do depósito (opcional)
                    </Label>
                    <Input
                      placeholder="Ex: 2024"
                      value={formData.depositYear}
                      onChange={(e) =>
                        updateField("depositYear", e.target.value)
                      }
                      className="h-9 bg-background text-sm"
                    />
                  </div>
                </div>
              )}

              {/* Video / Software */}
              {(formData.typeId === "video" ||
                formData.typeId === "software") && (
                <div className="grid sm:grid-cols-2 gap-3">
                  {formData.typeId === "video" && (
                    <div className="flex flex-col gap-1.5">
                      <Label className="text-xs font-medium">
                        Direção / Produção / Criador
                      </Label>
                      <Input
                        placeholder="Ex: Direção de Fernando Meirelles"
                        value={formData.directorOrCreator}
                        onChange={(e) =>
                          updateField("directorOrCreator", e.target.value)
                        }
                        className="h-9 bg-background text-sm"
                      />
                    </div>
                  )}
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs font-medium">
                      Suporte / Duração / Especificações
                    </Label>
                    <Input
                      placeholder={
                        formData.typeId === "video"
                          ? "Ex: 1 vídeo (15 min), son., color."
                          : "Ex: 1 CD-ROM"
                      }
                      value={formData.durationOrSpecs}
                      onChange={(e) =>
                        updateField("durationOrSpecs", e.target.value)
                      }
                      className="h-9 bg-background text-sm"
                    />
                  </div>
                </div>
              )}

              {/* Place & Publisher */}
              <div className="grid sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <Label className="text-xs font-medium">
                    Local de publicação (Cidade)
                  </Label>
                  <Input
                    placeholder="Ex: São Paulo (vazio gera [S. l.])"
                    value={formData.place}
                    onChange={(e) => updateField("place", e.target.value)}
                    className="h-9 bg-background text-sm"
                  />
                </div>

                {![
                  "article-periodical",
                  "newspaper-article",
                  "academic",
                  "legislation",
                ].includes(formData.typeId) && (
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs font-medium">
                      Editora / Produtor
                    </Label>
                    <Input
                      placeholder="Ex: Elsevier (vazio gera [s. n.])"
                      value={formData.publisher}
                      onChange={(e) => updateField("publisher", e.target.value)}
                      className="h-9 bg-background text-sm"
                    />
                  </div>
                )}
              </div>

              {/* Date of Publication */}
              <div className="grid sm:grid-cols-3 gap-3">
                {formData.typeId !== "academic" && (
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs font-medium">
                      Formato da data
                    </Label>
                    <Select
                      value={formData.dateFormat}
                      onValueChange={(v) =>
                        updateField("dateFormat", v as DateFormatMode)
                      }
                    >
                      <SelectTrigger className="h-9 bg-background text-sm">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="year">Apenas Ano</SelectItem>
                        <SelectItem value="full">Dia/Mês/Ano</SelectItem>
                        <SelectItem value="period">Período + Ano</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {formData.dateFormat === "full" &&
                formData.typeId !== "academic" ? (
                  <div className="sm:col-span-2 flex flex-col gap-1.5">
                    <Label className="text-xs font-medium">
                      Data de publicação (DD/MM/AAAA)
                    </Label>
                    <Input
                      placeholder="Ex: 15/03/2024"
                      value={formData.fullDate}
                      onChange={(e) => updateField("fullDate", e.target.value)}
                      className="h-9 bg-background text-sm"
                    />
                  </div>
                ) : formData.dateFormat === "period" &&
                  formData.typeId !== "academic" ? (
                  <>
                    <div className="flex flex-col gap-1.5">
                      <Label className="text-xs font-medium">Período</Label>
                      <Input
                        placeholder="Ex: jul./ago."
                        value={formData.periodDate}
                        onChange={(e) =>
                          updateField("periodDate", e.target.value)
                        }
                        className="h-9 bg-background text-sm"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <Label className="text-xs font-medium">Ano</Label>
                      <Input
                        placeholder="Ex: 2024"
                        value={formData.year}
                        onChange={(e) => updateField("year", e.target.value)}
                        className="h-9 bg-background text-sm"
                      />
                    </div>
                  </>
                ) : (
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs font-medium">
                      {formData.typeId === "academic"
                        ? "Ano de apresentação / defesa"
                        : "Ano de publicação"}
                    </Label>
                    <Input
                      placeholder="Ex: 2024"
                      value={formData.year}
                      onChange={(e) => updateField("year", e.target.value)}
                      className="h-9 bg-background text-sm"
                    />
                  </div>
                )}
              </div>

              {/* Collapsible Optional Details (Edition, Pages, Volume, Issue, ISBN) */}
              {hasOptionalFields && (
                <div className="border-t pt-3 flex flex-col gap-3">
                  <button
                    type="button"
                    onClick={() => setShowOptional((s) => !s)}
                    className="flex items-center justify-between text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      Detalhes opcionais (edição, páginas, volume, ISBN)
                      {filledOptionalCount > 0 && (
                        <Badge variant="secondary" className="text-[10px] px-1.5 py-0 h-4">
                          {filledOptionalCount} preenchido{filledOptionalCount !== 1 ? "s" : ""}
                        </Badge>
                      )}
                    </span>
                    {showOptional ? <CaretUp size={14} /> : <CaretDown size={14} />}
                  </button>

                  {showOptional && (
                    <div className="flex flex-col gap-3 pt-1">
                      {["book", "book-chapter", "website", "article-periodical"].includes(
                        formData.typeId,
                      ) && (
                        <div className="flex flex-wrap items-end gap-4">
                          <div className="flex flex-col gap-1.5 w-32">
                            <Label className="text-xs font-medium text-muted-foreground">
                              Edição
                            </Label>
                            <Input
                              placeholder="Ex: 2"
                              value={formData.edition}
                              onChange={(e) =>
                                updateField("edition", e.target.value)
                              }
                              className="h-9 bg-background text-sm"
                            />
                          </div>
                          {formData.typeId === "book" && (
                            <div className="flex flex-wrap items-center gap-4 pb-2">
                              {(
                                [
                                  ["editionRevised", "Revisada (rev.)"],
                                  ["editionUpdated", "Atualizada (atual.)"],
                                  ["editionExpanded", "Aumentada (aum.)"],
                                ] as const
                              ).map(([field, label]) => (
                                <label
                                  key={field}
                                  className="flex items-center gap-1.5 text-xs text-muted-foreground cursor-pointer select-none"
                                >
                                  <Checkbox
                                    checked={formData[field]}
                                    onCheckedChange={(checked) =>
                                      updateField(field, checked === true)
                                    }
                                  />
                                  <span>{label}</span>
                                </label>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {["book", "academic"].includes(formData.typeId) && (
                          <div className="flex flex-col gap-1.5">
                            <Label className="text-xs font-medium text-muted-foreground">
                              Nº de páginas
                            </Label>
                            <Input
                              placeholder="Ex: 529"
                              value={formData.totalPages}
                              onChange={(e) =>
                                updateField("totalPages", e.target.value)
                              }
                              className="h-9 bg-background text-sm"
                            />
                          </div>
                        )}

                        {formData.typeId === "academic" && (
                          <div className="flex flex-col gap-1.5">
                            <Label className="text-xs font-medium text-muted-foreground">
                              ou Nº de folhas
                            </Label>
                            <Input
                              placeholder="Ex: 120"
                              value={formData.totalSheets}
                              onChange={(e) =>
                                updateField("totalSheets", e.target.value)
                              }
                              className="h-9 bg-background text-sm"
                            />
                          </div>
                        )}

                        {[
                          "book",
                          "book-chapter",
                          "article-periodical",
                          "legislation",
                        ].includes(formData.typeId) && (
                          <div className="flex flex-col gap-1.5">
                            <Label className="text-xs font-medium text-muted-foreground">
                              Volume (v.)
                            </Label>
                            <Input
                              placeholder="Ex: 4"
                              value={formData.volume}
                              onChange={(e) =>
                                updateField("volume", e.target.value)
                              }
                              className="h-9 bg-background text-sm"
                            />
                          </div>
                        )}

                        {[
                          "article-periodical",
                          "newspaper-article",
                          "legislation",
                        ].includes(formData.typeId) && (
                          <>
                            <div className="flex flex-col gap-1.5">
                              <Label className="text-xs font-medium text-muted-foreground">
                                Número (n.)
                              </Label>
                              <Input
                                placeholder="Ex: 2"
                                value={formData.issueNumber}
                                onChange={(e) =>
                                  updateField("issueNumber", e.target.value)
                                }
                                className="h-9 bg-background text-sm"
                              />
                            </div>
                            <div className="flex flex-col gap-1.5">
                              <Label className="text-xs font-medium text-muted-foreground">
                                Ano (num.)
                              </Label>
                              <Input
                                placeholder="Ex: 3"
                                value={formData.yearNumber}
                                onChange={(e) =>
                                  updateField("yearNumber", e.target.value)
                                }
                                className="h-9 bg-background text-sm"
                              />
                            </div>
                          </>
                        )}

                        {formData.typeId === "newspaper-article" && (
                          <div className="flex flex-col gap-1.5">
                            <Label className="text-xs font-medium text-muted-foreground">
                              Seção / Caderno
                            </Label>
                            <Input
                              placeholder="Ex: Caderno 2"
                              value={formData.sectionOrCaderno}
                              onChange={(e) =>
                                updateField("sectionOrCaderno", e.target.value)
                              }
                              className="h-9 bg-background text-sm"
                            />
                          </div>
                        )}

                        {[
                          "book-chapter",
                          "article-periodical",
                          "newspaper-article",
                          "event-paper",
                          "legislation",
                        ].includes(formData.typeId) && (
                          <div className="flex flex-col gap-1.5">
                            <Label className="text-xs font-medium text-muted-foreground">
                              Páginas (p.)
                            </Label>
                            <Input
                              placeholder="Ex: 15-32"
                              value={formData.pageRange}
                              onChange={(e) =>
                                updateField("pageRange", e.target.value)
                              }
                              className="h-9 bg-background text-sm"
                            />
                          </div>
                        )}

                        {formData.typeId === "book" && (
                          <div className="sm:col-span-2 flex flex-col gap-1.5">
                            <Label className="text-xs font-medium text-muted-foreground">
                              ISBN
                            </Label>
                            <Input
                              placeholder="Ex: 978-85-352-3721-4"
                              value={formData.isbn}
                              onChange={(e) =>
                                updateField("isbn", e.target.value)
                              }
                              className="h-9 bg-background text-sm"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* 4. Publication Medium & Online Access */}
            <div className="rounded-2xl border bg-muted/20 p-4 flex flex-col gap-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                  Meio de Publicação
                </span>
                <div className="flex rounded-lg border overflow-hidden h-8">
                  {MEDIUM_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => updateField("medium", opt.value)}
                      className={cn(
                        "px-2.5 text-xs font-medium transition-colors border-r last:border-r-0",
                        formData.medium === opt.value
                          ? "bg-primary text-primary-foreground"
                          : "bg-background text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {(formData.medium === "online" ||
                formData.medium === "ebook" ||
                formData.typeId === "article-periodical" ||
                formData.typeId === "software") && (
                <div className="grid sm:grid-cols-2 gap-3 pt-1">
                  <div className="sm:col-span-2 flex flex-col gap-1.5">
                    <Label className="text-xs font-medium">
                      Disponível em (URL)
                    </Label>
                    <Input
                      placeholder="Ex: https://www.scielo.br/..."
                      value={formData.url}
                      onChange={(e) => updateField("url", e.target.value)}
                      className="h-9 bg-background text-sm"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs font-medium">
                        Acesso em (DD/MM/AAAA)
                      </Label>
                      <button
                        type="button"
                        onClick={() => updateField("accessDate", getTodayBr())}
                        className="text-[11px] text-primary hover:underline flex items-center gap-1"
                      >
                        <Calendar className="size-3" /> Hoje
                      </button>
                    </div>
                    <Input
                      placeholder="Ex: 10/07/2025"
                      value={formData.accessDate}
                      onChange={(e) =>
                        updateField("accessDate", e.target.value)
                      }
                      className="h-9 bg-background text-sm"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs font-medium text-muted-foreground">
                      {formData.typeId === "software" ||
                      formData.typeId === "website"
                        ? "Versão (opcional)"
                        : "DOI (opcional)"}
                    </Label>
                    {formData.typeId === "software" ||
                    formData.typeId === "website" ? (
                      <Input
                        placeholder="Ex: Versão 2.1.0"
                        value={formData.version}
                        onChange={(e) => updateField("version", e.target.value)}
                        className="h-9 bg-background text-sm"
                      />
                    ) : (
                      <Input
                        placeholder="Ex: 10.1590/S1413-81232011000100002"
                        value={formData.doi}
                        onChange={(e) => updateField("doi", e.target.value)}
                        className="h-9 bg-background text-sm"
                      />
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Sticky Live Preview + Tabbed Citations / Saved List */}
          <div className="flex flex-col gap-4 lg:sticky lg:top-6">
            {/* Reference Result Card */}
            <div className="rounded-2xl border bg-muted/20 p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                  Referência (NBR 6023)
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleShareLink}
                  className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
                  title="Copiar link com os dados preenchidos"
                >
                  {copiedKey === "share" ? (
                    <Check className="size-3.5 text-green-500" />
                  ) : (
                    <Link2 className="size-3.5" />
                  )}
                  Compartilhar
                </Button>
              </div>

              <div className="rounded-xl border bg-background p-4 min-h-[88px] flex items-center">
                {formatted.referenceHtml ? (
                  <p
                    className="text-sm leading-relaxed break-words text-left select-all"
                    dangerouslySetInnerHTML={{
                      __html: formatted.referenceHtml,
                    }}
                  />
                ) : (
                  <p className="text-sm text-muted-foreground italic">
                    Preencha os campos ao lado para visualizar a referência formatada…
                  </p>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  className="flex-1 h-9"
                  disabled={!formatted.referenceText}
                  onClick={async () => {
                    await copyRichHtml(
                      formatted.referenceHtml,
                      formatted.referenceText,
                      "Referência",
                    );
                    flashCopied("ref");
                  }}
                >
                  {copiedKey === "ref" ? (
                    <Check className="size-4" />
                  ) : (
                    <Copy className="size-4" />
                  )}
                  Copiar Formatado
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  className="h-9"
                  disabled={!formatted.referenceText}
                  onClick={saveToMyReferences}
                >
                  <BookmarkPlus className="size-4" />
                  {editingId ? "Atualizar" : "Salvar"}
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-9 w-9 shrink-0"
                  disabled={!formatted.referenceHtml}
                  title="Copiar código HTML (com <b> e <i>)"
                  onClick={async () => {
                    await navigator.clipboard.writeText(
                      formatted.referenceHtml,
                    );
                    flashCopied("html");
                    toast.success("HTML da referência copiado!");
                  }}
                >
                  {copiedKey === "html" ? (
                    <Check className="size-4 text-green-500" />
                  ) : (
                    <Code className="size-4" />
                  )}
                </Button>
              </div>
            </div>

            {/* Tabbed Card: Citations (NBR 10520) & Saved Bibliography */}
            <div className="rounded-2xl border bg-muted/20 p-4 flex flex-col gap-3">
              <Tabs
                value={rightTab}
                onValueChange={(v) => setRightTab(v as "citations" | "saved")}
              >
                <TabsList className="grid grid-cols-2 w-full h-9">
                  <TabsTrigger value="citations" className="text-xs gap-1.5">
                    <Quotes size={13} />
                    Citações
                  </TabsTrigger>
                  <TabsTrigger value="saved" className="text-xs gap-1.5">
                    <ListOrdered size={13} />
                    Minha Lista
                    {savedRefs.length > 0 && (
                      <Badge
                        variant="secondary"
                        className="text-[10px] px-1.5 py-0 h-4 ml-0.5"
                      >
                        {savedRefs.length}
                      </Badge>
                    )}
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="citations" className="mt-3 flex flex-col gap-2">
                  {[
                    {
                      key: "cit-nar",
                      label: "Indireta no texto (narrativa)",
                      prefix: "… conforme ",
                      html: formatted.citations.narrative,
                    },
                    {
                      key: "cit-par",
                      label: "Indireta entre parênteses",
                      prefix: "… ",
                      html: formatted.citations.parenthetical,
                    },
                    {
                      key: "cit-dir",
                      label: "Direta (com página)",
                      prefix: "… ",
                      html: formatted.citations.directWithPage,
                    },
                  ].map((cit) => {
                    const plain = cit.html.replace(/<\/?i>/g, "");
                    const isCopied = copiedKey === cit.key;
                    return (
                      <div
                        key={cit.key}
                        className="rounded-xl border bg-background px-3 py-2.5 flex items-center justify-between gap-2"
                      >
                        <div className="flex flex-col gap-0.5 min-w-0">
                          <span className="text-[11px] text-muted-foreground">
                            {cit.label}
                          </span>
                          <p className="text-sm font-medium truncate">
                            <span className="text-muted-foreground font-normal">
                              {cit.prefix}
                            </span>
                            <span
                              dangerouslySetInnerHTML={{ __html: cit.html }}
                            />
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-xs shrink-0"
                          onClick={async () => {
                            await copyRichHtml(cit.html, plain, "Citação");
                            flashCopied(cit.key);
                          }}
                        >
                          {isCopied ? (
                            <Check className="size-3.5 text-green-500" />
                          ) : (
                            <Copy className="size-3.5" />
                          )}
                          Copiar
                        </Button>
                      </div>
                    );
                  })}
                </TabsContent>

                <TabsContent value="saved" className="mt-3 flex flex-col gap-3">
                  {savedRefs.length > 0 && (
                    <div className="flex items-center justify-between gap-1.5">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        className="h-7 text-xs flex-1"
                        onClick={copyAllSavedReferences}
                      >
                        {copiedKey === "all-saved" ? (
                          <Check className="size-3.5 text-green-500" />
                        ) : (
                          <Copy className="size-3.5" />
                        )}
                        Copiar todas (A–Z)
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 text-xs"
                        onClick={exportSavedTxt}
                        title="Baixar lista em .txt"
                      >
                        <Download className="size-3.5" />
                        .txt
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-destructive"
                        onClick={() => {
                          setSavedRefs([]);
                          setEditingId(null);
                        }}
                        title="Limpar lista"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  )}

                  {savedRefs.length === 0 ? (
                    <div className="rounded-xl border border-dashed py-8 px-4 text-center flex flex-col items-center gap-1.5">
                      <BookmarkPlus
                        size={20}
                        className="text-muted-foreground/50"
                      />
                      <p className="text-xs text-muted-foreground">
                        Clique em <b>Salvar</b> para montar sua bibliografia em
                        ordem alfabética.
                      </p>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2 max-h-80 overflow-y-auto pr-0.5">
                      {savedRefs.map((item) => (
                        <div
                          key={item.id}
                          className={cn(
                            "rounded-xl border bg-background p-3 flex flex-col gap-2 transition-colors",
                            editingId === item.id
                              ? "border-primary"
                              : "hover:border-foreground/20",
                          )}
                        >
                          <p
                            className="text-xs leading-relaxed break-words"
                            dangerouslySetInnerHTML={{
                              __html: item.referenceHtml,
                            }}
                          />
                          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-border/60">
                            <span className="text-[10px] text-muted-foreground font-mono truncate">
                              {item.citationParenthetical}
                            </span>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  setFormData(structuredClone(item.formData));
                                  setEditingId(item.id);
                                  toast.success(
                                    "Referência carregada para edição.",
                                  );
                                }}
                                className="text-[11px] px-2 py-0.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                              >
                                Editar
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  copyRichHtml(
                                    item.referenceHtml,
                                    item.referenceText,
                                    "Referência",
                                  )
                                }
                                className="text-[11px] px-2 py-0.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                              >
                                Copiar
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setSavedRefs((prev) =>
                                    prev.filter((r) => r.id !== item.id),
                                  );
                                  if (editingId === item.id) setEditingId(null);
                                }}
                                className="p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                                title="Remover"
                              >
                                <X className="size-3" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </TabsContent>
              </Tabs>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
