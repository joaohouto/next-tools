"use client";

import { useState, useEffect, useRef } from "react";
import {
  FileArrowDown as ImageDown,
  ArrowsOut as Scaling,
  ArrowsClockwise as Repeat2,
  SelectionBackground,
  Eraser,
  PenNib as PenTool,
  Palette as PaletteIcon,
  PencilSimpleLine,
  SquaresFour,
  Plus,
  Trash as Trash2,
  X,
} from "@phosphor-icons/react";
import { type ImageMode } from "../types";
import { fmt } from "../helpers";
import { ActionCard } from "../shared";

interface ActionDef {
  mode: ImageMode;
  icon: React.ReactNode;
  title: string;
  desc: string;
  minFiles?: number;
  maxFiles?: number;
}

const ACTIONS: ActionDef[] = [
  { mode: "edit",         icon: <PencilSimpleLine size={20} />,    title: "Edição Rápida", desc: "Recorte, marca-texto, caixas e setas", maxFiles: 1 },
  { mode: "compress",     icon: <ImageDown size={20} />,           title: "Comprimir",     desc: "Reduza o tamanho dos arquivos",        minFiles: 1 },
  { mode: "resize",       icon: <Scaling size={20} />,             title: "Redimensionar", desc: "Altere largura e altura",              maxFiles: 1 },
  { mode: "convert",      icon: <Repeat2 size={20} />,             title: "Converter",     desc: "Mude o formato dos arquivos",          minFiles: 1 },
  { mode: "mosaic",       icon: <SquaresFour size={20} />,         title: "Mosaico",       desc: "Monte colagens e grades de fotos",     minFiles: 2 },
  { mode: "remove-bg",    icon: <SelectionBackground size={20} />, title: "Remover Fundo", desc: "IA — processado no dispositivo",       minFiles: 1 },
  { mode: "remove-color", icon: <Eraser size={20} />,              title: "Remover Cor",   desc: "Remove uma cor específica",            maxFiles: 1 },
  { mode: "vectorize",    icon: <PenTool size={20} />,             title: "Vetorizar",     desc: "Converta para SVG colorido ou P&B",    maxFiles: 1 },
  { mode: "palette",      icon: <PaletteIcon size={20} />,         title: "Paleta",        desc: "Extraia as cores dominantes",          maxFiles: 1 },
];

export function ChoosingView({
  files,
  onSelect,
  onAddFiles,
  onRemoveFile,
  onClear,
}: {
  files: File[];
  onSelect: (mode: ImageMode) => void;
  onAddFiles: (added: File[]) => void;
  onRemoveFile: (index: number) => void;
  onClear: () => void;
}) {
  const [previews, setPreviews] = useState<string[]>([]);
  const addInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const urls = files.map((f) => URL.createObjectURL(f));
    setPreviews(urls);
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, [files]);

  const totalSize = files.reduce((s, f) => s + f.size, 0);
  const count = files.length;

  const handleAdd = (list: FileList | null) => {
    const imgs = Array.from(list ?? []).filter((f) => f.type.startsWith("image/"));
    if (imgs.length) onAddFiles(imgs);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="p-3.5 border rounded-xl bg-muted/30 flex flex-col gap-3">
        {count === 1 ? (
          <div className="flex items-center gap-3">
            {previews[0] ? (
              <img src={previews[0]} alt="" className="h-14 w-14 object-cover rounded-lg border shrink-0" />
            ) : (
              <div className="h-14 w-14 rounded-lg border shrink-0 bg-muted" />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium truncate">{files[0].name}</p>
              <p className="text-xs text-muted-foreground tabular-nums">{fmt(files[0].size)}</p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => addInputRef.current?.click()}
                className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground border rounded-lg px-2.5 py-1.5 hover:border-foreground/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors"
              >
                <Plus size={13} /> Adicionar
              </button>
              <button
                type="button"
                aria-label="Remover imagem"
                onClick={() => onRemoveFile(0)}
                title="Remover imagem"
                className="flex items-center justify-center h-7 w-7 text-muted-foreground hover:text-destructive border rounded-lg hover:border-destructive/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors"
              >
                <Trash2 size={13} />
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-sm font-medium tabular-nums">{count} imagens selecionadas</p>
                <p className="text-xs text-muted-foreground tabular-nums">Total: {fmt(totalSize)}</p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => addInputRef.current?.click()}
                  className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground border rounded-lg px-2.5 py-1.5 hover:border-foreground/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors"
                >
                  <Plus size={13} /> Adicionar
                </button>
                <button
                  type="button"
                  aria-label="Remover todas as imagens"
                  onClick={onClear}
                  title="Remover todas"
                  className="flex items-center gap-1 text-xs text-muted-foreground hover:text-destructive border rounded-lg px-2 py-1.5 hover:border-destructive/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
            <div className="flex gap-2.5 overflow-x-auto pt-2 pr-2 pb-1">
              {files.map((f, idx) => (
                <div key={`${f.name}-${idx}`} className="relative group shrink-0">
                  {previews[idx] ? (
                    <img
                      src={previews[idx]}
                      alt={f.name}
                      className="h-12 w-12 object-cover rounded-lg border"
                    />
                  ) : (
                    <div className="h-12 w-12 rounded-lg border bg-muted" />
                  )}
                  <button
                    type="button"
                    aria-label={`Remover ${f.name}`}
                    onClick={() => onRemoveFile(idx)}
                    title="Remover imagem"
                    className="absolute -top-1.5 -right-1.5 size-4 rounded-full bg-zinc-900 text-white border border-white/20 flex items-center justify-center opacity-85 group-hover:opacity-100 hover:bg-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-all"
                  >
                    <X size={10} />
                  </button>
                </div>
              ))}
            </div>
          </>
        )}
        <input
          ref={addInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            handleAdd(e.target.files);
            e.target.value = "";
          }}
        />
      </div>

      <p className="text-xs text-muted-foreground">O que deseja fazer?</p>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {ACTIONS.map(({ mode, icon, title, desc, minFiles, maxFiles }) => {
          const tooFew = minFiles !== undefined && count < minFiles;
          const tooMany = maxFiles !== undefined && count > maxFiles;
          const disabled = tooFew || tooMany;
          const requirement = tooFew ? `${minFiles}+ imagens` : tooMany ? "1 imagem" : undefined;

          return (
            <ActionCard
              key={mode}
              icon={icon}
              title={title}
              desc={desc}
              disabled={disabled}
              requirement={requirement}
              onClick={() => !disabled && onSelect(mode)}
            />
          );
        })}
      </div>
    </div>
  );
}
