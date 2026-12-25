"use client";

import { useEffect, useRef, useState } from "react";
import {
  Globe,
  PencilSimple,
  Plus,
  Trash,
  UploadSimple,
} from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import {
  getFaviconUrl,
  getHostnameLabel,
  normalizeUrl,
  type NewtabLink,
} from "./types";

function FaviconIcon({
  url,
  favicon,
  title,
  className = "size-7",
}: {
  url: string;
  favicon?: string;
  title: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const src = favicon || getFaviconUrl(url);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    const initial = (title.trim()[0] || getHostnameLabel(url)[0] || "?").toUpperCase();
    return (
      <span
        className={cn(
          "rounded-lg bg-white/15 text-white font-semibold text-sm flex items-center justify-center select-none",
          className,
        )}
      >
        {initial}
      </span>
    );
  }

  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className={cn("rounded-md object-contain", className)}
    />
  );
}

interface ShortcutsGridProps {
  links: NewtabLink[];
  onAdd: (link: Omit<NewtabLink, "id">) => void;
  onUpdate: (id: string, patch: Omit<NewtabLink, "id">) => void;
  onRemove: (id: string) => void;
  onReorder: (fromIndex: number, toIndex: number) => void;
  onImportHtml: (file: File) => void;
}

export function ShortcutsGrid({
  links,
  onAdd,
  onUpdate,
  onRemove,
  onReorder,
  onImportHtml,
}: ShortcutsGridProps) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingLink, setEditingLink] = useState<NewtabLink | null>(null);
  const [urlInput, setUrlInput] = useState("");
  const [titleInput, setTitleInput] = useState("");
  const [urlError, setUrlError] = useState<string | null>(null);

  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [overIdx, setOverIdx] = useState<number | null>(null);

  const importRef = useRef<HTMLInputElement>(null);

  const openAdd = () => {
    setEditingLink(null);
    setUrlInput("");
    setTitleInput("");
    setUrlError(null);
    setDialogOpen(true);
  };

  const openEdit = (link: NewtabLink) => {
    setEditingLink(link);
    setUrlInput(link.url);
    setTitleInput(link.title);
    setUrlError(null);
    setDialogOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizeUrl(urlInput);
    if (!normalized) {
      setUrlError("Informe um endereço válido (ex.: github.com)");
      return;
    }

    const title = titleInput.trim() || getHostnameLabel(normalized);
    const payload = {
      url: normalized,
      title,
      favicon: getFaviconUrl(normalized),
    };

    if (editingLink) {
      onUpdate(editingLink.id, payload);
    } else {
      onAdd(payload);
    }
    setDialogOpen(false);
  };

  const previewNormalized = normalizeUrl(urlInput);

  return (
    <>
      <div className="w-full flex flex-wrap items-start justify-center gap-3 sm:gap-4">
        {links.map((link, index) => {
          const isDragging = dragIdx === index;
          const isDropTarget =
            dragIdx !== null && overIdx === index && dragIdx !== index;

          return (
            <div
              key={link.id}
              draggable
              onDragStart={(e) => {
                setDragIdx(index);
                setOverIdx(index);
                e.dataTransfer.effectAllowed = "move";
              }}
              onDragOver={(e) => {
                e.preventDefault();
                if (overIdx !== index) setOverIdx(index);
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (dragIdx !== null && dragIdx !== index) {
                  onReorder(dragIdx, index);
                }
                setDragIdx(null);
                setOverIdx(null);
              }}
              onDragEnd={() => {
                setDragIdx(null);
                setOverIdx(null);
              }}
              className={cn(
                "group relative flex flex-col items-center gap-1.5 w-[74px] sm:w-[80px] transition-all duration-150",
                isDragging && "opacity-40 scale-95",
                isDropTarget && "scale-105",
              )}
            >
              <Tooltip delayDuration={450}>
                <TooltipTrigger asChild>
                  <a
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={cn(
                      "size-14 sm:size-[60px] rounded-2xl bg-white/12 hover:bg-white/22 backdrop-blur-xl border border-white/15 shadow-[0_8px_24px_rgba(0,0,0,0.22)] flex items-center justify-center transition-all duration-200 hover:-translate-y-0.5 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60",
                      isDropTarget && "border-white/70 bg-white/25",
                    )}
                  >
                    <FaviconIcon
                      url={link.url}
                      favicon={link.favicon}
                      title={link.title}
                      className="size-7"
                    />
                  </a>
                </TooltipTrigger>
                <TooltipContent side="bottom">
                  <p className="font-medium">{link.title}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {getHostnameLabel(link.url)}
                  </p>
                </TooltipContent>
              </Tooltip>

              <span className="w-full text-center text-[11px] font-medium text-white/85 truncate px-0.5 drop-shadow-[0_1px_4px_rgba(0,0,0,0.65)]">
                {link.title}
              </span>

              {/* Ações rápidas no hover (editar / remover) */}
              <div className="absolute -top-1.5 -right-0.5 flex items-center gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                <button
                  type="button"
                  aria-label={`Editar ${link.title}`}
                  title="Editar"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    openEdit(link);
                  }}
                  className="size-5 rounded-full bg-zinc-900/85 hover:bg-zinc-900 text-white border border-white/25 flex items-center justify-center shadow-sm transition-colors"
                >
                  <PencilSimple size={11} weight="bold" />
                </button>
                <button
                  type="button"
                  aria-label={`Remover ${link.title}`}
                  title="Remover"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onRemove(link.id);
                  }}
                  className="size-5 rounded-full bg-zinc-900/85 hover:bg-destructive text-white border border-white/25 flex items-center justify-center shadow-sm transition-colors"
                >
                  <Trash size={11} weight="bold" />
                </button>
              </div>
            </div>
          );
        })}

        {/* Botão adicionar site */}
        <div className="flex flex-col items-center gap-1.5 w-[74px] sm:w-[80px]">
          <button
            type="button"
            onClick={openAdd}
            aria-label="Adicionar atalho"
            className="size-14 sm:size-[60px] rounded-2xl bg-white/10 hover:bg-white/20 backdrop-blur-xl border border-dashed border-white/25 hover:border-white/45 text-white/80 hover:text-white shadow-[0_8px_24px_rgba(0,0,0,0.18)] flex items-center justify-center transition-all duration-200 hover:-translate-y-0.5 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
          >
            <Plus size={22} weight="bold" />
          </button>
          <span className="text-[11px] font-medium text-white/70 drop-shadow-[0_1px_4px_rgba(0,0,0,0.65)]">
            Adicionar
          </span>
        </div>
      </div>

      {/* Modal Adicionar / Editar site */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingLink ? "Editar atalho" : "Adicionar site"}
            </DialogTitle>
            <DialogDescription>
              {editingLink
                ? "Atualize o endereço ou o nome deste atalho."
                : "Cadastre um site para acesso rápido na sua nova aba."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4 mt-1">
            {/* Preview ao vivo */}
            <div className="flex items-center gap-3 p-3 rounded-xl border bg-muted/40">
              <div className="size-11 rounded-xl bg-foreground/10 border border-border flex items-center justify-center shrink-0">
                {previewNormalized ? (
                  <FaviconIcon
                    url={previewNormalized}
                    title={titleInput || getHostnameLabel(previewNormalized)}
                    className="size-6"
                  />
                ) : (
                  <Globe size={20} className="text-muted-foreground" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium truncate">
                  {titleInput.trim() ||
                    (previewNormalized
                      ? getHostnameLabel(previewNormalized)
                      : "Nome do site")}
                </p>
                <p className="text-xs text-muted-foreground truncate">
                  {previewNormalized ?? "https://exemplo.com"}
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="newtab-link-url">URL</Label>
              <Input
                id="newtab-link-url"
                type="text"
                inputMode="url"
                placeholder="github.com"
                value={urlInput}
                autoFocus
                onChange={(e) => {
                  setUrlInput(e.target.value);
                  if (urlError) setUrlError(null);
                }}
              />
              {urlError && (
                <p className="text-xs text-destructive">{urlError}</p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="newtab-link-title">
                Nome <span className="text-muted-foreground font-normal">(opcional)</span>
              </Label>
              <Input
                id="newtab-link-title"
                type="text"
                placeholder="GitHub"
                maxLength={40}
                value={titleInput}
                onChange={(e) => setTitleInput(e.target.value)}
              />
            </div>

            <DialogFooter className="flex-col sm:flex-row gap-2 sm:items-center sm:justify-between pt-2">
              {!editingLink ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-xs text-muted-foreground justify-start sm:justify-center"
                  onClick={() => importRef.current?.click()}
                >
                  <UploadSimple size={14} />
                  Importar favoritos (.html)
                </Button>
              ) : (
                <div />
              )}
              <div className="flex items-center gap-2 justify-end">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setDialogOpen(false)}
                >
                  Cancelar
                </Button>
                <Button type="submit" size="sm">
                  {editingLink ? "Salvar" : "Adicionar"}
                </Button>
              </div>
            </DialogFooter>
          </form>

          <input
            ref={importRef}
            type="file"
            accept=".html,.htm"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                onImportHtml(file);
                setDialogOpen(false);
              }
              e.target.value = "";
            }}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
