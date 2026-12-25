"use client";

import { useRef, useState } from "react";
import {
  ArrowsClockwise,
  DownloadSimple,
  Image as ImageIcon,
  LinkSimple,
  Trash,
  UploadSimple,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Spinner } from "@/components/spinner";
import { cn } from "@/lib/utils";
import {
  WALLPAPER_CATEGORIES,
  normalizeUrl,
  type NewtabSettings,
  type WallpaperFrequency,
} from "./types";

const FREQUENCY_OPTIONS: { value: WallpaperFrequency; label: string }[] = [
  { value: "daily", label: "Diário" },
  { value: "tab", label: "A cada aba" },
  { value: "manual", label: "Fixo" },
];

function resizeImageToDataUrl(file: File, maxDim = 1920): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new globalThis.Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight, 1));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas indisponível"));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
        resolve(dataUrl);
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Não foi possível ler a imagem"));
    };
    img.src = objectUrl;
  });
}

interface SettingsSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  settings: NewtabSettings;
  onUpdateSettings: (patch: Partial<NewtabSettings>) => void;
  isLoadingWallpaper: boolean;
  onRefreshWallpaper: () => void;
  onImportHtml: (file: File) => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
}

export function SettingsSheet({
  open,
  onOpenChange,
  settings,
  onUpdateSettings,
  isLoadingWallpaper,
  onRefreshWallpaper,
  onImportHtml,
  onExportBackup,
  onImportBackup,
}: SettingsSheetProps) {
  const [customUrlInput, setCustomUrlInput] = useState("");
  const [uploadingImage, setUploadingImage] = useState(false);

  const imageInputRef = useRef<HTMLInputElement>(null);
  const htmlInputRef = useRef<HTMLInputElement>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);

  const handleApplyCustomUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizeUrl(customUrlInput);
    if (!normalized) {
      toast.error("Informe uma URL de imagem válida.");
      return;
    }
    onUpdateSettings({ customWallpaper: normalized });
    setCustomUrlInput("");
    toast.success("Papel de parede personalizado aplicado.");
  };

  const handleUploadImage = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      toast.error("Selecione um arquivo de imagem.");
      return;
    }
    setUploadingImage(true);
    try {
      const dataUrl = await resizeImageToDataUrl(file);
      onUpdateSettings({ customWallpaper: dataUrl });
      toast.success("Imagem aplicada como papel de parede.");
    } catch {
      toast.error("Erro ao processar a imagem.");
    } finally {
      setUploadingImage(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-md overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Ajustes da Nova Aba</SheetTitle>
          <SheetDescription>
            Personalize o papel de parede, o relógio e seus atalhos.
          </SheetDescription>
        </SheetHeader>

        <div className="mt-6 flex flex-col gap-6 pb-6">
          {/* ─── PAPEL DE PAREDE ─── */}
          <section className="flex flex-col gap-3.5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Papel de parede
              </h2>
              {settings.customWallpaper ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
                  onClick={() => onUpdateSettings({ customWallpaper: null })}
                >
                  <Trash size={13} />
                  Voltar ao Unsplash
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 px-2.5 text-xs"
                  disabled={isLoadingWallpaper}
                  onClick={onRefreshWallpaper}
                >
                  {isLoadingWallpaper ? (
                    <Spinner className="size-3" />
                  ) : (
                    <ArrowsClockwise size={13} />
                  )}
                  Trocar agora
                </Button>
              )}
            </div>

            {!settings.customWallpaper && (
              <>
                <div className="flex flex-col gap-1.5">
                  <Label className="text-xs text-muted-foreground">
                    Categoria (Unsplash)
                  </Label>
                  <div className="flex flex-wrap gap-1.5">
                    {WALLPAPER_CATEGORIES.map((cat) => (
                      <button
                        key={cat.value}
                        type="button"
                        onClick={() =>
                          onUpdateSettings({ wallpaperCategory: cat.value })
                        }
                        className={cn(
                          "px-2.5 py-1 rounded-full text-xs font-medium border transition-colors",
                          settings.wallpaperCategory === cat.value
                            ? "bg-primary text-primary-foreground border-primary"
                            : "bg-muted/40 text-muted-foreground border-border hover:text-foreground",
                        )}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label className="text-xs text-muted-foreground">
                    Frequência de troca
                  </Label>
                  <div className="grid grid-cols-3 rounded-lg border overflow-hidden h-8">
                    {FREQUENCY_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() =>
                          onUpdateSettings({ wallpaperFrequency: opt.value })
                        }
                        className={cn(
                          "text-xs font-medium transition-colors border-r last:border-r-0",
                          settings.wallpaperFrequency === opt.value
                            ? "bg-primary text-primary-foreground"
                            : "bg-background text-muted-foreground hover:text-foreground",
                        )}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* Imagem própria (URL ou upload) */}
            <div className="flex flex-col gap-2 pt-1">
              <Label className="text-xs text-muted-foreground">
                Imagem própria
              </Label>
              <form onSubmit={handleApplyCustomUrl} className="flex gap-1.5">
                <Input
                  type="text"
                  inputMode="url"
                  placeholder="Colar URL da imagem…"
                  value={customUrlInput}
                  onChange={(e) => setCustomUrlInput(e.target.value)}
                  className="h-8 text-xs"
                />
                <Button type="submit" variant="secondary" size="sm" className="h-8 px-2.5 shrink-0">
                  <LinkSimple size={13} />
                  Usar
                </Button>
              </form>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={uploadingImage}
                onClick={() => imageInputRef.current?.click()}
                className="w-full h-8 text-xs"
              >
                {uploadingImage ? (
                  <Spinner className="size-3.5" />
                ) : (
                  <ImageIcon size={14} />
                )}
                Enviar imagem do computador
              </Button>
              <input
                ref={imageInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleUploadImage(file);
                  e.target.value = "";
                }}
              />
            </div>

            {/* Escurecimento do fundo */}
            <div className="flex flex-col gap-2 pt-1">
              <div className="flex items-center justify-between">
                <Label className="text-xs text-muted-foreground">
                  Escurecimento do fundo
                </Label>
                <span className="text-xs font-mono tabular-nums text-muted-foreground">
                  {Math.round(settings.scrimOpacity * 100)}%
                </span>
              </div>
              <Slider
                min={15}
                max={70}
                step={5}
                value={[Math.round(settings.scrimOpacity * 100)]}
                onValueChange={([val]) =>
                  onUpdateSettings({ scrimOpacity: val / 100 })
                }
              />
            </div>
          </section>

          <hr className="border-border" />

          {/* ─── RELÓGIO & SAUDAÇÃO ─── */}
          <section className="flex flex-col gap-3.5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Relógio &amp; Saudação
            </h2>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="settings-username" className="text-xs text-muted-foreground">
                Seu nome
              </Label>
              <Input
                id="settings-username"
                type="text"
                maxLength={32}
                value={settings.userName}
                onChange={(e) => onUpdateSettings({ userName: e.target.value })}
                className="h-8 text-sm"
              />
            </div>

            <div className="flex items-center justify-between">
              <Label htmlFor="toggle-24h" className="text-sm font-normal">
                Formato 24 horas
              </Label>
              <Switch
                id="toggle-24h"
                checked={settings.clock24h}
                onCheckedChange={(checked) =>
                  onUpdateSettings({ clock24h: checked })
                }
              />
            </div>

            <div className="flex items-center justify-between">
              <Label htmlFor="toggle-seconds" className="text-sm font-normal">
                Mostrar segundos
              </Label>
              <Switch
                id="toggle-seconds"
                checked={settings.showSeconds}
                onCheckedChange={(checked) =>
                  onUpdateSettings({ showSeconds: checked })
                }
              />
            </div>

            <div className="flex items-center justify-between">
              <Label htmlFor="toggle-date" className="text-sm font-normal">
                Mostrar data
              </Label>
              <Switch
                id="toggle-date"
                checked={settings.showDate}
                onCheckedChange={(checked) =>
                  onUpdateSettings({ showDate: checked })
                }
              />
            </div>

            <div className="flex items-center justify-between">
              <Label htmlFor="toggle-saying" className="text-sm font-normal">
                Mostrar frase do dia
              </Label>
              <Switch
                id="toggle-saying"
                checked={settings.showSaying}
                onCheckedChange={(checked) =>
                  onUpdateSettings({ showSaying: checked })
                }
              />
            </div>
          </section>

          <hr className="border-border" />

          {/* ─── ATALHOS & BACKUP ─── */}
          <section className="flex flex-col gap-2.5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Atalhos &amp; Backup
            </h2>

            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full justify-start h-8 text-xs"
              onClick={() => htmlInputRef.current?.click()}
            >
              <UploadSimple size={14} />
              Importar favoritos do navegador (.html)
            </Button>

            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 text-xs"
                onClick={onExportBackup}
              >
                <DownloadSimple size={14} />
                Exportar backup
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 text-xs"
                onClick={() => backupInputRef.current?.click()}
              >
                <UploadSimple size={14} />
                Restaurar backup
              </Button>
            </div>

            <input
              ref={htmlInputRef}
              type="file"
              accept=".html,.htm"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImportHtml(file);
                e.target.value = "";
              }}
            />
            <input
              ref={backupInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImportBackup(file);
                e.target.value = "";
              }}
            />
          </section>
        </div>
      </SheetContent>
    </Sheet>
  );
}
