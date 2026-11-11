"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  BookOpen,
  Calendar,
  Check,
  Code,
  Copy,
  FileText,
  Question as HelpCircle,
  LinkSimple as Link2,
  SpinnerGap as Loader2,
  Plus,
  ArrowCounterClockwise as RotateCcw,
  MagnifyingGlass as Search,
  Sparkle as Sparkles,
  Trash as Trash2,
  UserPlus,
  MagicWand as Wand2,
  X,
  BookmarkSimple as BookmarkPlus,
  ListNumbers as ListOrdered,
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
  const [quickFullName, setQuickFullName] = useState<Record<string, string>>(
    {}
  );

  const updateAuthor = (id: string, patch: Partial<AuthorEntry>) => {
    onChangeAuthors(
      authors.map((a) => (a.id === id ? { ...a, ...patch } : a))
    );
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
    const raw =
      quickFullName[author.id] ||
      `${author.firstName} ${author.lastName}`.trim();
    if (!raw) return;
    const { firstName, lastName } = splitFullNameForAbnt(raw);
    updateAuthor(author.id, { firstName, lastName });
    setQuickFullName((prev) => ({ ...prev, [author.id]: "" }));
    toast.success(`Separado: ${lastName.toUpperCase()}, ${firstName}`);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
            {title}
          </span>
          {subtitle && (
            <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>
          )}
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <Switch
              id={`etal-${title}`}
              checked={etAl}
              onCheckedChange={onChangeEtAl}
            />
            <Label
              htmlFor={`etal-${title}`}
              className="text-xs text-muted-foreground cursor-pointer"
            >
              Usar <i>et al.</i>
            </Label>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={addAuthor}
            className="h-7 text-xs"
          >
            <UserPlus className="size-3.5" />
            Adicionar autor
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-2.5">
        {authors.map((author, idx) => (
          <div
            key={author.id}
            className="rounded-xl border bg-background p-3 flex flex-col gap-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-1 min-w-[220px]">
                <span className="text-xs font-mono text-muted-foreground w-5">
                  #{idx + 1}
                </span>
                <Select
                  value={author.role}
                  onValueChange={(v) =>
                    updateAuthor(author.id, { role: v as AuthorRole })
                  }
                >
                  <SelectTrigger className="h-8 text-xs w-[140px]">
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

                <Select
                  value={author.entityType}
                  onValueChange={(v) =>
                    updateAuthor(author.id, {
                      entityType: v as AuthorEntityType,
                    })
                  }
                >
                  <SelectTrigger className="h-8 text-xs w-[155px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="person" className="text-xs">
                      Pessoa física
                    </SelectItem>
                    <SelectItem value="organization" className="text-xs">
                      Evento / Organização
                    </SelectItem>
                  </SelectContent>
                </Select>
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
              <div className="flex flex-col gap-1">
                <Input
                  placeholder="Nome da Organização, Instituição ou Entidade (ex: IBGE, BRASIL, ASSOCIAÇÃO BRASILEIRA DE NORMAS TÉCNICAS)"
                  value={author.lastName}
                  onChange={(e) =>
                    updateAuthor(author.id, {
                      lastName: e.target.value,
                      firstName: "",
                    })
                  }
                  className="h-9 text-sm"
                />
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 gap-2">
                <div className="flex flex-col gap-1">
                  <Label className="text-[11px] text-muted-foreground">
                    Primeiro nome e nome do meio
                  </Label>
                  <Input
                    placeholder="Ex: Maria Andrade (ou M. A.)"
                    value={author.firstName}
                    onChange={(e) => {
                      const val = e.target.value;
                      // Se o usuário colou nome completo e o sobrenome está vazio, oferece separação rápida
                      updateAuthor(author.id, { firstName: val });
                    }}
                    onBlur={() => {
                      // Se preencheu tudo no primeiro campo e deixou o último vazio, separa automaticamente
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
                      Último sobrenome (ex: Lima, Silva Filho)
                    </Label>
                    {author.firstName.trim().includes(" ") &&
                      !author.lastName.trim() && (
                        <button
                          type="button"
                          onClick={() => handleSplitFullName(author)}
                          className="text-[11px] text-primary hover:underline flex items-center gap-0.5"
                        >
                          <Wand2 className="size-3" /> Separar nome
                        </button>
                      )}
                  </div>
                  <Input
                    placeholder="Ex: Lima"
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

export default function AbntFormatterClient() {
  const [formData, setFormData] = useState<ReferenceFormData>(() =>
    ABNT_EXAMPLES.book
  );
  const [savedRefs, setSavedRefs] = useLocalStorage<SavedReferenceItem[]>(
    "abnt-saved-references",
    []
  );
  const [lookupQuery, setLookupQuery] = useState("");
  const [isLookingUp, setIsLookingUp] = useState(false);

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
    [formData.typeId]
  );

  const formatted = useMemo(() => formatAbntReference(formData), [formData]);

  const detectedQueryKind = useMemo(
    () => detectLookupType(lookupQuery),
    [lookupQuery]
  );

  const updateField = <K extends keyof ReferenceFormData>(
    key: K,
    value: ReferenceFormData[K]
  ) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
  };

  const handleSelectMaterialType = (newType: MaterialTypeId) => {
    const meta = MATERIAL_TYPES.find((t) => t.id === newType);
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
      setFormData(structuredClone(example));
      toast.success(`Exemplo de "${currentTypeMeta.shortLabel}" preenchido!`);
    }
  };

  const clearForm = () => {
    setFormData(createEmptyFormData(formData.typeId));
    toast.success("Campos limpos.");
  };

  const handleAutoLookup = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!lookupQuery.trim()) return;
    setIsLookingUp(true);
    try {
      const { data, detectedType } = await performAutoLookup(lookupQuery);
      setFormData(data);
      const labelMap = { isbn: "ISBN", doi: "DOI", url: "URL" };
      toast.success(
        `Dados preenchidos automaticamente via ${labelMap[detectedType]}!`
      );
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Não foi possível buscar os dados automaticamente."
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
    toast.success("Link com dados preenchidos copiado para a área de transferência!");
  };

  const saveToMyReferences = () => {
    if (!formatted.referenceText.trim()) {
      toast.error("Preencha os dados antes de salvar a referência.");
      return;
    }
    const newItem: SavedReferenceItem = {
      id: Date.now().toString(),
      typeId: formData.typeId,
      referenceHtml: formatted.referenceHtml,
      referenceText: formatted.referenceText,
      citationParenthetical: formatted.citations.parenthetical.replace(
        /<\/?i>/g,
        ""
      ),
      formData: structuredClone(formData),
      createdAt: Date.now(),
    };
    setSavedRefs((prev) => {
      const next = [...prev, newItem];
      return next.sort((a, b) =>
        a.referenceText.localeCompare(b.referenceText, "pt-BR")
      );
    });
    toast.success("Adicionada à sua lista de referências (em ordem alfabética)!");
  };

  const copyAllSavedReferences = async () => {
    if (savedRefs.length === 0) return;
    const sorted = [...savedRefs].sort((a, b) =>
      a.referenceText.localeCompare(b.referenceText, "pt-BR")
    );
    const htmlList = sorted.map((r) => `<p>${r.referenceHtml}</p>`).join("\n");
    const textList = sorted.map((r) => r.referenceText).join("\n\n");
    await copyRichHtml(htmlList, textList, "Lista de referências");
  };

  return (
    <div className="min-h-screen p-6">
      <div className="max-w-6xl mx-auto flex flex-col gap-5">
        {/* Top bar: Material Type + Auto-Lookup */}
        <div className="grid lg:grid-cols-[1.2fr_1fr] gap-4">
          {/* Material Type Selector */}
          <div className="rounded-2xl border bg-muted/20 p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  Tipo de Material
                </span>
                <Badge variant="secondary" className="text-[10px] font-normal">
                  NBR 6023:2018 &amp; NBR 10520:2023
                </Badge>
              </div>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={loadExampleForCurrentType}
                  className="h-7 text-xs"
                  title="Preencher com um exemplo deste tipo de material"
                >
                  <Sparkles className="size-3.5 text-primary" />
                  Ver exemplo
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={clearForm}
                  className="h-7 text-xs text-muted-foreground"
                  title="Limpar todos os campos"
                >
                  <RotateCcw className="size-3.5" />
                  Limpar
                </Button>
              </div>
            </div>

            <Select
              value={formData.typeId}
              onValueChange={(val) =>
                handleSelectMaterialType(val as MaterialTypeId)
              }
            >
              <SelectTrigger className="h-10 bg-background text-sm font-medium">
                <SelectValue placeholder="Selecione o tipo de material..." />
              </SelectTrigger>
              <SelectContent className="max-h-[340px]">
                {MATERIAL_TYPES.map((type) => (
                  <SelectItem key={type.id} value={type.id} className="py-2">
                    <div className="flex flex-col text-left">
                      <span className="font-medium text-sm">{type.label}</span>
                      <span className="text-xs text-muted-foreground line-clamp-1">
                        {type.description}
                      </span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Quick material pills */}
            <div className="flex flex-wrap gap-1.5">
              {MATERIAL_TYPES.slice(0, 7).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => handleSelectMaterialType(t.id)}
                  className={cn(
                    "px-2.5 py-1 rounded-lg text-xs border transition-all",
                    formData.typeId === t.id
                      ? "bg-primary text-primary-foreground border-primary font-medium"
                      : "bg-background text-muted-foreground hover:text-foreground border-border"
                  )}
                >
                  {t.shortLabel}
                </button>
              ))}
            </div>
          </div>

          {/* Smart Lookup (ISBN / DOI / URL) */}
          <form
            onSubmit={handleAutoLookup}
            className="rounded-2xl border bg-muted/20 p-4 flex flex-col justify-between gap-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                Preenchimento Automático (ISBN, DOI ou URL)
              </span>
              {detectedQueryKind && (
                <Badge variant="outline" className="text-[10px] uppercase">
                  {detectedQueryKind} detectado
                </Badge>
              )}
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="size-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  value={lookupQuery}
                  onChange={(e) => setLookupQuery(e.target.value)}
                  placeholder="Ex: 9788535237214, 10.1590/S1413-81232011000100002 ou https://..."
                  className="pl-9 h-10 bg-background text-sm"
                />
              </div>
              <Button
                type="submit"
                disabled={isLookingUp || !lookupQuery.trim()}
                className="h-10 shrink-0"
              >
                {isLookingUp ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Wand2 className="size-4" />
                )}
                Preencher
              </Button>
            </div>

            <p className="text-xs text-muted-foreground">
              Cole o <b>ISBN</b> de um livro, o <b>DOI</b> de um artigo científico ou o{" "}
              <b>link (URL)</b> de um site para importar os metadados.
            </p>
          </form>
        </div>

        {/* Main Grid: Form (Left) + Live Preview & Saved List (Right) */}
        <div className="grid lg:grid-cols-[1.35fr_1fr] gap-5 items-start">
          {/* Left Column: Dynamic Form */}
          <div className="flex flex-col gap-4">
            {/* 1. Part Authors & Part Title (for Chapters, Articles, Event Papers, Website subpages) */}
            {(currentTypeMeta.hasPartAuthors || currentTypeMeta.hasPartTitle) && (
              <div className="rounded-2xl border bg-muted/20 p-4 flex flex-col gap-4">
                {currentTypeMeta.hasPartAuthors && (
                  <AuthorListSection
                    title={
                      formData.typeId === "book-chapter"
                        ? "Autores do Capítulo / Parte"
                        : formData.typeId === "website"
                          ? "Autores da Página / Matéria (Opcional)"
                          : "Autores do Artigo / Trabalho"
                    }
                    subtitle={
                      formData.typeId === "website"
                        ? "Preencha caso seja uma matéria ou post específico dentro de um portal maior."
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
                  <div className="grid sm:grid-cols-2 gap-3 pt-2 border-t">
                    <div className="flex flex-col gap-1.5">
                      <Label className="text-xs font-medium">
                        {formData.typeId === "book-chapter"
                          ? "Título do capítulo ou parte"
                          : formData.typeId === "website"
                            ? "Título da matéria / página específica (opcional)"
                            : "Título do artigo ou trabalho"}
                      </Label>
                      <Input
                        placeholder={
                          formData.typeId === "book-chapter"
                            ? "Ex: Imagens da juventude na era moderna"
                            : "Ex: Notas curtas"
                        }
                        value={formData.partTitle}
                        onChange={(e) =>
                          updateField("partTitle", e.target.value)
                        }
                        className="bg-background"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <Label className="text-xs font-medium text-muted-foreground">
                        Subtítulo da parte (opcional)
                      </Label>
                      <Input
                        placeholder="Apenas nomes próprios com letra maiúscula"
                        value={formData.partSubtitle}
                        onChange={(e) =>
                          updateField("partSubtitle", e.target.value)
                        }
                        className="bg-background"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 2. Whole Work Authors (Book, Academic, Website, Video, Software) */}
            {currentTypeMeta.hasWholeAuthors && (
              <div className="rounded-2xl border bg-muted/20 p-4 flex flex-col gap-3">
                <AuthorListSection
                  title={
                    formData.typeId === "book-chapter"
                      ? "Autores / Organizadores do Livro (In:)"
                      : formData.typeId === "website"
                        ? "Autor(es) ou Organização Responsável pelo Site"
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
              <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                Dados da Publicação ({currentTypeMeta.shortLabel})
              </span>

              {/* Legislation Jurisdiction */}
              {formData.typeId === "legislation" && (
                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs font-medium">
                      Jurisdição / Órgão (Local de competência)
                    </Label>
                    <Input
                      placeholder="Ex: BRASIL, SÃO PAULO (Estado), CURITIBA"
                      value={formData.jurisdiction}
                      onChange={(e) =>
                        updateField("jurisdiction", e.target.value)
                      }
                      className="bg-background"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs font-medium">
                      Epígrafe (Tipo, número e data da norma)
                    </Label>
                    <Input
                      placeholder="Ex: Lei nº 10.406, de 10 de janeiro de 2002"
                      value={formData.title}
                      onChange={(e) => updateField("title", e.target.value)}
                      className="bg-background"
                    />
                  </div>
                  <div className="sm:col-span-2 flex flex-col gap-1.5">
                    <Label className="text-xs font-medium">
                      Ementa (Descrição da norma)
                    </Label>
                    <Input
                      placeholder="Ex: Institui o Código Civil."
                      value={formData.normDescription}
                      onChange={(e) =>
                        updateField("normDescription", e.target.value)
                      }
                      className="bg-background"
                    />
                  </div>
                  <div className="sm:col-span-2 flex flex-col gap-1.5">
                    <Label className="text-xs font-medium">
                      Título da publicação oficial (ex: Diário Oficial)
                    </Label>
                    <Input
                      placeholder="Ex: Diário Oficial da União: seção 1"
                      value={formData.officialPublication}
                      onChange={(e) =>
                        updateField("officialPublication", e.target.value)
                      }
                      className="bg-background"
                    />
                  </div>
                </div>
              )}

              {/* Event Metadata (Event Paper & Event Monograph) */}
              {(formData.typeId === "event-paper" ||
                formData.typeId === "event-monograph") && (
                <div className="grid sm:grid-cols-4 gap-3 pb-3 border-b">
                  <div className="sm:col-span-2 flex flex-col gap-1.5">
                    <Label className="text-xs font-medium">Nome do Evento</Label>
                    <Input
                      placeholder="Ex: SIMPÓSIO BRASILEIRO DE BANCO DE DADOS"
                      value={formData.eventName}
                      onChange={(e) => updateField("eventName", e.target.value)}
                      className="bg-background"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs font-medium">Nº do Evento</Label>
                    <Input
                      placeholder="Ex: 9"
                      value={formData.eventNumber}
                      onChange={(e) =>
                        updateField("eventNumber", e.target.value)
                      }
                      className="bg-background"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs font-medium">Ano do Evento</Label>
                    <Input
                      placeholder="Ex: 1994"
                      value={formData.eventYear}
                      onChange={(e) => updateField("eventYear", e.target.value)}
                      className="bg-background"
                    />
                  </div>
                  <div className="sm:col-span-2 flex flex-col gap-1.5">
                    <Label className="text-xs font-medium">
                      Cidade de realização do evento
                    </Label>
                    <Input
                      placeholder="Ex: São Paulo"
                      value={formData.eventPlace}
                      onChange={(e) =>
                        updateField("eventPlace", e.target.value)
                      }
                      className="bg-background"
                    />
                  </div>
                </div>
              )}

              {/* Title & Subtitle (for all except legislation which has Epígrafe above) */}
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
                      className="bg-background"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs font-medium text-muted-foreground">
                      Subtítulo (opcional)
                    </Label>
                    <Input
                      placeholder="Complemento do título (sem ponto inicial)"
                      value={formData.subtitle}
                      onChange={(e) => updateField("subtitle", e.target.value)}
                      className="bg-background"
                    />
                  </div>
                </div>
              )}

              {/* Academic specific fields */}
              {formData.typeId === "academic" && (
                <div className="grid sm:grid-cols-2 gap-3 pt-1">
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
                      className="bg-background"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs font-medium">Grau e curso</Label>
                    <Input
                      placeholder="Ex: Bacharelado em Engenharia Industrial Mecânica"
                      value={formData.academicDegree}
                      onChange={(e) =>
                        updateField("academicDegree", e.target.value)
                      }
                      className="bg-background"
                    />
                  </div>
                  <div className="sm:col-span-2 flex flex-col gap-1.5">
                    <Label className="text-xs font-medium">
                      Vinculação acadêmica (Instituição / Universidade)
                    </Label>
                    <Input
                      placeholder="Ex: Universidade Tecnológica Federal do Paraná"
                      value={formData.academicInstitution}
                      onChange={(e) =>
                        updateField("academicInstitution", e.target.value)
                      }
                      className="bg-background"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs font-medium text-muted-foreground">
                      Orientador(a) (opcional)
                    </Label>
                    <Input
                      placeholder="Nome completo do(a) orientador(a)"
                      value={formData.advisor}
                      onChange={(e) => updateField("advisor", e.target.value)}
                      className="bg-background"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs font-medium text-muted-foreground">
                      Ano do depósito (ex: 2008)
                    </Label>
                    <Input
                      placeholder="Ex: 2008"
                      value={formData.depositYear}
                      onChange={(e) =>
                        updateField("depositYear", e.target.value)
                      }
                      className="bg-background"
                    />
                  </div>
                </div>
              )}

              {/* Video / Software specific fields */}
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
                        className="bg-background"
                      />
                    </div>
                  )}
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs font-medium">
                      Suporte / Duração / Especificações físicas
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
                      className="bg-background"
                    />
                  </div>
                </div>
              )}

              {/* Edition (for Book, Book Chapter, Website, Periodical) */}
              {["book", "book-chapter", "website", "article-periodical"].includes(
                formData.typeId
              ) && (
                <div className="flex flex-wrap items-end gap-4">
                  <div className="flex flex-col gap-1.5 w-36">
                    <Label className="text-xs font-medium text-muted-foreground">
                      Número da edição
                    </Label>
                    <Input
                      placeholder="Ex: 2"
                      value={formData.edition}
                      onChange={(e) => updateField("edition", e.target.value)}
                      className="bg-background h-9"
                    />
                  </div>
                  {formData.typeId === "book" && (
                    <div className="flex flex-wrap items-center gap-4 pb-1.5">
                      <label className="flex items-center gap-1.5 text-xs text-muted-foreground cursor-pointer">
                        <input
                          type="checkbox"
                          checked={formData.editionRevised}
                          onChange={(e) =>
                            updateField("editionRevised", e.target.checked)
                          }
                          className="rounded border-border"
                        />
                        Revisada (rev.)
                      </label>
                      <label className="flex items-center gap-1.5 text-xs text-muted-foreground cursor-pointer">
                        <input
                          type="checkbox"
                          checked={formData.editionUpdated}
                          onChange={(e) =>
                            updateField("editionUpdated", e.target.checked)
                          }
                          className="rounded border-border"
                        />
                        Atualizada (atual.)
                      </label>
                      <label className="flex items-center gap-1.5 text-xs text-muted-foreground cursor-pointer">
                        <input
                          type="checkbox"
                          checked={formData.editionExpanded}
                          onChange={(e) =>
                            updateField("editionExpanded", e.target.checked)
                          }
                          className="rounded border-border"
                        />
                        Aumentada (aum.)
                      </label>
                    </div>
                  )}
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
                    className="bg-background"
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
                      placeholder="Ex: Elsevier (vazio gera [s. n.] em livros)"
                      value={formData.publisher}
                      onChange={(e) => updateField("publisher", e.target.value)}
                      className="bg-background"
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
                      <SelectTrigger className="bg-background">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="year">Apenas Ano</SelectItem>
                        <SelectItem value="full">Dia/Mês/Ano</SelectItem>
                        <SelectItem value="period">
                          Período/Mês + Ano
                        </SelectItem>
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
                      placeholder="Ex: 15/03/2018"
                      value={formData.fullDate}
                      onChange={(e) => updateField("fullDate", e.target.value)}
                      className="bg-background"
                    />
                  </div>
                ) : formData.dateFormat === "period" &&
                  formData.typeId !== "academic" ? (
                  <>
                    <div className="flex flex-col gap-1.5">
                      <Label className="text-xs font-medium">
                        Mês / Semestre / Período
                      </Label>
                      <Input
                        placeholder="Ex: jul./ago. ou 2. sem."
                        value={formData.periodDate}
                        onChange={(e) =>
                          updateField("periodDate", e.target.value)
                        }
                        className="bg-background"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <Label className="text-xs font-medium">Ano</Label>
                      <Input
                        placeholder="Ex: 2009"
                        value={formData.year}
                        onChange={(e) => updateField("year", e.target.value)}
                        className="bg-background"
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
                      placeholder="Ex: 2004"
                      value={formData.year}
                      onChange={(e) => updateField("year", e.target.value)}
                      className="bg-background"
                    />
                  </div>
                )}
              </div>

              {/* Volume, Issue, Pages, Sheets, ISBN */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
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
                      className="bg-background"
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
                      className="bg-background"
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
                      onChange={(e) => updateField("volume", e.target.value)}
                      className="bg-background"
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
                        Número / Fascículo (n.)
                      </Label>
                      <Input
                        placeholder="Ex: 2"
                        value={formData.issueNumber}
                        onChange={(e) =>
                          updateField("issueNumber", e.target.value)
                        }
                        className="bg-background"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <Label className="text-xs font-medium text-muted-foreground">
                        Numeração do ano
                      </Label>
                      <Input
                        placeholder="Ex: 3"
                        value={formData.yearNumber}
                        onChange={(e) =>
                          updateField("yearNumber", e.target.value)
                        }
                        className="bg-background"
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
                      className="bg-background"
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
                      Páginas inicial-final (p.)
                    </Label>
                    <Input
                      placeholder="Ex: 15-32 ou 9"
                      value={formData.pageRange}
                      onChange={(e) => updateField("pageRange", e.target.value)}
                      className="bg-background"
                    />
                  </div>
                )}

                {formData.typeId === "book" && (
                  <div className="sm:col-span-2 flex flex-col gap-1.5">
                    <Label className="text-xs font-medium text-muted-foreground">
                      ISBN (opcional)
                    </Label>
                    <Input
                      placeholder="Ex: 978-85-352-3721-4"
                      value={formData.isbn}
                      onChange={(e) => updateField("isbn", e.target.value)}
                      className="bg-background"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* 4. Publication Medium & Online Access */}
            <div className="rounded-2xl border bg-muted/20 p-4 flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  Meio de Publicação
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {MEDIUM_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => updateField("medium", opt.value)}
                      className={cn(
                        "px-3 py-1 rounded-lg text-xs border transition-all",
                        formData.medium === opt.value
                          ? "bg-primary text-primary-foreground border-primary font-medium"
                          : "bg-background text-muted-foreground hover:text-foreground border-border"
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
                      Disponível em (URL / Endereço eletrônico)
                    </Label>
                    <Input
                      placeholder="Ex: https://www.scielo.br/..."
                      value={formData.url}
                      onChange={(e) => updateField("url", e.target.value)}
                      className="bg-background"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs font-medium">
                        Acesso em (DD/MM/AAAA)
                      </Label>
                      <button
                        type="button"
                        onClick={() =>
                          updateField("accessDate", getTodayBr())
                        }
                        className="text-[11px] text-primary hover:underline flex items-center gap-1"
                      >
                        <Calendar className="size-3" /> Hoje
                      </button>
                    </div>
                    <Input
                      placeholder="Ex: 10/07/2017"
                      value={formData.accessDate}
                      onChange={(e) =>
                        updateField("accessDate", e.target.value)
                      }
                      className="bg-background"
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
                        placeholder="Ex: Versão 10.11.6"
                        value={formData.version}
                        onChange={(e) => updateField("version", e.target.value)}
                        className="bg-background"
                      />
                    ) : (
                      <Input
                        placeholder="Ex: 10.1590/S1413-81232011000100002"
                        value={formData.doi}
                        onChange={(e) => updateField("doi", e.target.value)}
                        className="bg-background"
                      />
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Sticky Live Preview & Citations & Saved List */}
          <div className="flex flex-col gap-4 lg:sticky lg:top-6">
            {/* Reference Result Card */}
            <div className="rounded-2xl border bg-muted/20 p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  Referência Bibliográfica (ABNT NBR 6023:2018)
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleShareLink}
                  className="h-7 text-xs"
                  title="Copiar link com os dados preenchidos para compartilhar"
                >
                  <Link2 className="size-3.5" />
                  Compartilhar link
                </Button>
              </div>

              <div className="rounded-xl border bg-background p-4 min-h-[84px] flex items-center">
                {formatted.referenceHtml ? (
                  <p
                    className="text-sm leading-relaxed break-words"
                    dangerouslySetInnerHTML={{
                      __html: formatted.referenceHtml,
                    }}
                  />
                ) : (
                  <p className="text-sm text-muted-foreground italic">
                    Preencha os campos ao lado para visualizar a referência formatada...
                  </p>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  className="flex-1"
                  disabled={!formatted.referenceText}
                  onClick={() =>
                    copyRichHtml(
                      formatted.referenceHtml,
                      formatted.referenceText,
                      "Referência"
                    )
                  }
                >
                  <Copy className="size-4" />
                  Copiar Formatado (Word / Docs)
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  disabled={!formatted.referenceText}
                  onClick={saveToMyReferences}
                  title="Adicionar à lista de referências abaixo"
                >
                  <BookmarkPlus className="size-4" />
                  Salvar na Lista
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  disabled={!formatted.referenceHtml}
                  title="Copiar como código HTML (com <b> e <i>)"
                  onClick={async () => {
                    await navigator.clipboard.writeText(
                      formatted.referenceHtml
                    );
                    toast.success("HTML da referência copiado!");
                  }}
                >
                  <Code className="size-4" />
                </Button>
              </div>
            </div>

            {/* In-Text Citations Card */}
            <div className="rounded-2xl border bg-muted/20 p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  Citação no Texto (ABNT NBR 10520:2023)
                </span>
              </div>

              <div className="flex flex-col gap-2">
                {[
                  {
                    label: "Indireta no texto (narrativa)",
                    prefix: "... conforme ",
                    html: formatted.citations.narrative,
                  },
                  {
                    label: "Indireta entre parênteses",
                    prefix: "... ",
                    html: formatted.citations.parenthetical,
                  },
                  {
                    label: "Citação direta (com página)",
                    prefix: "... ",
                    html: formatted.citations.directWithPage,
                  },
                ].map((cit, i) => {
                  const plain = cit.html.replace(/<\/?i>/g, "");
                  return (
                    <div
                      key={i}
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
                        onClick={() =>
                          copyRichHtml(cit.html, plain, "Citação")
                        }
                      >
                        <Copy className="size-3.5" />
                        Copiar
                      </Button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Saved References List ("Minhas Referências") */}
            <div className="rounded-2xl border bg-muted/20 p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <ListOrdered className="size-4 text-muted-foreground" />
                  <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    Minhas Referências ({savedRefs.length})
                  </span>
                </div>
                {savedRefs.length > 0 && (
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      className="h-7 text-xs"
                      onClick={copyAllSavedReferences}
                    >
                      <Copy className="size-3.5" />
                      Copiar todas (A–Z)
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs text-destructive hover:text-destructive"
                      onClick={() => setSavedRefs([])}
                      title="Limpar lista"
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                )}
              </div>

              {savedRefs.length === 0 ? (
                <p className="text-xs text-muted-foreground py-3 text-center">
                  Clique em <b>Salvar na Lista</b> para montar sua bibliografia ordenada alfabeticamente.
                </p>
              ) : (
                <div className="flex flex-col gap-2 max-h-72 overflow-y-auto pr-1">
                  {savedRefs.map((item) => (
                    <div
                      key={item.id}
                      className="group rounded-xl border bg-background p-3 flex flex-col gap-2 hover:border-foreground/20 transition-colors"
                    >
                      <p
                        className="text-xs leading-relaxed break-words"
                        dangerouslySetInnerHTML={{
                          __html: item.referenceHtml,
                        }}
                      />
                      <div className="flex items-center justify-between gap-2 pt-1 border-t border-border/60">
                        <span className="text-[10px] text-muted-foreground font-mono">
                          {item.citationParenthetical}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setFormData(structuredClone(item.formData));
                              toast.success("Referência carregada no editor.");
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
                                "Referência"
                              )
                            }
                            className="text-[11px] px-2 py-0.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                          >
                            Copiar
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setSavedRefs((prev) =>
                                prev.filter((r) => r.id !== item.id)
                              )
                            }
                            className="p-1 rounded hover:bg-destructive/10 text-destructive transition-colors"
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
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
