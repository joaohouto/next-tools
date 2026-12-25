"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowsClockwise,
  GearSix,
  MagnifyingGlass,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { ClockGreeting } from "./clock-greeting";
import { DailySaying } from "./sayings";
import { SettingsSheet } from "./settings-sheet";
import { ShortcutsGrid } from "./shortcuts-grid";
import {
  DEFAULT_NEWTAB_SETTINGS,
  STORAGE_KEYS,
  getFaviconUrl,
  getTodayKey,
  normalizeUrl,
  type CachedWallpaper,
  type NewtabLink,
  type NewtabSettings,
  type WallpaperCategory,
  type WallpaperItem,
} from "./types";
import { pickCuratedWallpaper } from "./wallpapers";

function makeLinkId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `link-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function preloadImage(url: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const img = new globalThis.Image();
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("Image load failed"));
    img.src = url;
  });
}

function parseLegacyOrCurrentLinks(raw: string | null): NewtabLink[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const result: NewtabLink[] = [];
    for (const entry of parsed) {
      if (!entry || typeof entry !== "object") continue;
      const url = typeof entry.url === "string" ? entry.url.trim() : "";
      if (!url) continue;
      const title =
        typeof entry.title === "string" && entry.title.trim()
          ? entry.title.trim()
          : url;
      const id =
        typeof entry.id === "string" && entry.id.trim()
          ? entry.id
          : makeLinkId();
      const favicon =
        typeof entry.favicon === "string" && entry.favicon.trim()
          ? entry.favicon
          : getFaviconUrl(url);
      result.push({ id, title, url, favicon });
    }
    return result;
  } catch {
    return [];
  }
}

export default function NewtabClient() {
  const [links, setLinks] = useState<NewtabLink[]>([]);
  const [settings, setSettings] = useState<NewtabSettings>(
    DEFAULT_NEWTAB_SETTINGS,
  );
  const [hydrated, setHydrated] = useState(false);

  const [wallpaper, setWallpaper] = useState<WallpaperItem | null>(null);
  const [bgLayers, setBgLayers] = useState<{ current: string; previous: string | null }>({
    current: "",
    previous: null,
  });
  const [bgVisible, setBgVisible] = useState(false);
  const [loadingWallpaper, setLoadingWallpaper] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const wallpaperRef = useRef<WallpaperItem | null>(null);
  wallpaperRef.current = wallpaper;
  const fetchTokenRef = useRef(0);

  const transitionToBackground = useCallback(async (url: string) => {
    if (!url) return;
    try {
      await preloadImage(url);
    } catch {
      // Still attempt to show if preload fails due to transient error
    }
    setBgLayers((prev) => {
      if (prev.current === url) return prev;
      return {
        current: url,
        previous: prev.current || null,
      };
    });
    setBgVisible(false);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setBgVisible(true);
      });
    });
  }, []);

  const fetchWallpaper = useCallback(
    async (
      category: WallpaperCategory,
      mode: "daily" | "random",
      excludeId?: string,
    ) => {
      const token = ++fetchTokenRef.current;
      setLoadingWallpaper(true);
      const todayKey = getTodayKey();

      try {
        const params = new URLSearchParams({
          category,
          mode,
          seed: todayKey,
        });
        if (excludeId) params.set("exclude", excludeId);

        const res = await fetch(`/api/newtab/wallpaper?${params.toString()}`, {
          cache: "no-store",
        });
        const item: WallpaperItem = res.ok
          ? ((await res.json()) as WallpaperItem)
          : pickCuratedWallpaper(category, {
              excludeId,
              dailySeed: mode === "daily" ? todayKey : undefined,
            });

        if (fetchTokenRef.current !== token) return;

        setWallpaper(item);
        const cached: CachedWallpaper = {
          item,
          dateKey: todayKey,
          category,
        };
        try {
          localStorage.setItem(STORAGE_KEYS.wallpaper, JSON.stringify(cached));
        } catch {
          /* ignore quota */
        }
        await transitionToBackground(item.url);
      } catch {
        if (fetchTokenRef.current !== token) return;
        const fallback = pickCuratedWallpaper(category, {
          excludeId,
          dailySeed: mode === "daily" ? todayKey : undefined,
        });
        setWallpaper(fallback);
        await transitionToBackground(fallback.url);
      } finally {
        if (fetchTokenRef.current === token) {
          setLoadingWallpaper(false);
        }
      }
    },
    [transitionToBackground],
  );

  // Hydrate links, settings, and initial wallpaper on mount
  useEffect(() => {
    const loadedLinks = parseLegacyOrCurrentLinks(
      localStorage.getItem(STORAGE_KEYS.links),
    );
    setLinks(loadedLinks);

    let loadedSettings = DEFAULT_NEWTAB_SETTINGS;
    try {
      const rawSettings = localStorage.getItem(STORAGE_KEYS.settings);
      if (rawSettings) {
        loadedSettings = {
          ...DEFAULT_NEWTAB_SETTINGS,
          ...(JSON.parse(rawSettings) as Partial<NewtabSettings>),
        };
      }
    } catch {
      /* keep defaults */
    }
    setSettings(loadedSettings);
    setHydrated(true);

    if (loadedSettings.customWallpaper) {
      transitionToBackground(loadedSettings.customWallpaper);
      return;
    }

    let cached: CachedWallpaper | null = null;
    try {
      const rawCache = localStorage.getItem(STORAGE_KEYS.wallpaper);
      if (rawCache) cached = JSON.parse(rawCache) as CachedWallpaper;
    } catch {
      cached = null;
    }

    const todayKey = getTodayKey();
    const cacheMatchesCategory =
      cached?.category === loadedSettings.wallpaperCategory && !!cached?.item?.url;

    if (
      cacheMatchesCategory &&
      cached &&
      (loadedSettings.wallpaperFrequency === "manual" ||
        (loadedSettings.wallpaperFrequency === "daily" &&
          cached.dateKey === todayKey))
    ) {
      setWallpaper(cached.item);
      transitionToBackground(cached.item.url);
      return;
    }

    // Show cached image immediately while fetching next one if available
    if (cached?.item?.url) {
      setWallpaper(cached.item);
      setBgLayers({ current: cached.item.url, previous: null });
      setBgVisible(true);
    }

    const mode = loadedSettings.wallpaperFrequency === "daily" ? "daily" : "random";
    fetchWallpaper(
      loadedSettings.wallpaperCategory,
      mode,
      loadedSettings.wallpaperFrequency === "tab" ? cached?.item?.id : undefined,
    );
  }, [fetchWallpaper, transitionToBackground]);

  // Persist links
  const saveLinks = useCallback((updater: (prev: NewtabLink[]) => NewtabLink[]) => {
    setLinks((prev) => {
      const next = updater(prev);
      try {
        localStorage.setItem(STORAGE_KEYS.links, JSON.stringify(next));
      } catch {
        toast.error("Não foi possível salvar os atalhos no navegador.");
      }
      return next;
    });
  }, []);

  // Persist settings & react to wallpaper changes
  const updateSettings = useCallback(
    (patch: Partial<NewtabSettings>) => {
      setSettings((prev) => {
        const next = { ...prev, ...patch };
        try {
          localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(next));
        } catch {
          toast.error(
            "Espaço insuficiente no navegador para salvar esta configuração.",
          );
          return prev;
        }

        if ("customWallpaper" in patch) {
          if (next.customWallpaper) {
            transitionToBackground(next.customWallpaper);
          } else {
            const mode = next.wallpaperFrequency === "daily" ? "daily" : "random";
            fetchWallpaper(next.wallpaperCategory, mode);
          }
        } else if (
          "wallpaperCategory" in patch &&
          patch.wallpaperCategory !== prev.wallpaperCategory &&
          !next.customWallpaper
        ) {
          const mode = next.wallpaperFrequency === "daily" ? "daily" : "random";
          fetchWallpaper(next.wallpaperCategory, mode, wallpaperRef.current?.id);
        }

        return next;
      });
    },
    [fetchWallpaper, transitionToBackground],
  );

  // Keyboard shortcut: "/" focuses search input
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.isContentEditable ||
        document.querySelector('[role="dialog"]')
      ) {
        return;
      }
      e.preventDefault();
      searchInputRef.current?.focus();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Shortcut CRUD handlers
  const handleAddLink = useCallback(
    (link: Omit<NewtabLink, "id">) => {
      saveLinks((prev) => [...prev, { ...link, id: makeLinkId() }]);
      toast.success(`"${link.title}" adicionado.`);
    },
    [saveLinks],
  );

  const handleUpdateLink = useCallback(
    (id: string, patch: Omit<NewtabLink, "id">) => {
      saveLinks((prev) =>
        prev.map((item) => (item.id === id ? { ...item, ...patch } : item)),
      );
      toast.success("Atalho atualizado.");
    },
    [saveLinks],
  );

  const handleRemoveLink = useCallback(
    (id: string) => {
      saveLinks((prev) => prev.filter((item) => item.id !== id));
    },
    [saveLinks],
  );

  const handleReorderLinks = useCallback(
    (fromIndex: number, toIndex: number) => {
      saveLinks((prev) => {
        const next = [...prev];
        const [moved] = next.splice(fromIndex, 1);
        if (!moved) return prev;
        next.splice(toIndex, 0, moved);
        return next;
      });
    },
    [saveLinks],
  );

  const handleImportHtml = useCallback(
    (file: File) => {
      const reader = new FileReader();
      reader.onload = (event) => {
        const content = event.target?.result as string;
        if (!content) return;
        const parser = new DOMParser();
        const doc = parser.parseFromString(content, "text/html");
        const anchors = doc.querySelectorAll("a");

        const imported: NewtabLink[] = [];
        for (const a of Array.from(anchors)) {
          const normalized = normalizeUrl(a.href);
          if (!normalized) continue;
          imported.push({
            id: makeLinkId(),
            url: normalized,
            title: a.textContent?.trim() || normalized,
            favicon: getFaviconUrl(normalized),
          });
        }

        if (imported.length === 0) {
          toast.error("Nenhum favorito encontrado neste arquivo.");
          return;
        }

        let addedCount = 0;
        saveLinks((prev) => {
          const existingUrls = new Set(prev.map((l) => l.url));
          const uniqueNew = imported.filter((l) => {
            if (existingUrls.has(l.url)) return false;
            existingUrls.add(l.url);
            return true;
          });
          addedCount = uniqueNew.length;
          return [...prev, ...uniqueNew];
        });

        toast.success(
          addedCount > 0
            ? `${addedCount} favorito${addedCount > 1 ? "s" : ""} importado${addedCount > 1 ? "s" : ""}!`
            : "Todos os favoritos deste arquivo já estavam salvos.",
        );
      };
      reader.readAsText(file);
    },
    [saveLinks],
  );

  const handleExportBackup = useCallback(() => {
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      settings: {
        ...settings,
        // Avoid dumping huge inline data URLs if unnecessary; keep URL wallpapers
        customWallpaper: settings.customWallpaper?.startsWith("data:")
          ? null
          : settings.customWallpaper,
      },
      links,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    Object.assign(document.createElement("a"), {
      href: url,
      download: `newtab-backup-${getTodayKey()}.json`,
    }).click();
    URL.revokeObjectURL(url);
    toast.success("Backup exportado!");
  }, [links, settings]);

  const handleImportBackup = useCallback(
    (file: File) => {
      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const parsed = JSON.parse(event.target?.result as string) as {
            settings?: Partial<NewtabSettings>;
            links?: unknown[];
          };
          if (Array.isArray(parsed.links)) {
            const restored = parseLegacyOrCurrentLinks(
              JSON.stringify(parsed.links),
            );
            saveLinks(() => restored);
          }
          if (parsed.settings && typeof parsed.settings === "object") {
            updateSettings(parsed.settings);
          }
          toast.success("Backup restaurado com sucesso!");
        } catch {
          toast.error("Arquivo de backup inválido.");
        }
      };
      reader.readAsText(file);
    },
    [saveLinks, updateSettings],
  );

  const handleRefreshWallpaper = useCallback(() => {
    fetchWallpaper(
      settings.wallpaperCategory,
      "random",
      wallpaperRef.current?.id,
    );
  }, [fetchWallpaper, settings.wallpaperCategory]);

  const showAttribution =
    !settings.customWallpaper && wallpaper && wallpaper.authorName;

  return (
    <div className="relative min-h-dvh w-full overflow-hidden bg-zinc-950 text-white flex flex-col justify-between">
      {/* ─── CAMADAS DE WALLPAPER COM CROSSFADE SUAVE ─── */}
      {bgLayers.previous && (
        <div
          aria-hidden="true"
          className="fixed inset-0 bg-cover bg-center scale-[1.01]"
          style={{ backgroundImage: `url(${bgLayers.previous})` }}
        />
      )}
      {bgLayers.current && (
        <div
          aria-hidden="true"
          className={cn(
            "fixed inset-0 bg-cover bg-center scale-[1.01] transition-opacity duration-700 ease-out",
            bgVisible ? "opacity-100" : "opacity-0",
          )}
          style={{ backgroundImage: `url(${bgLayers.current})` }}
        />
      )}

      {/* Scrim adaptável para garantir legibilidade em qualquer foto */}
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none transition-opacity duration-300"
        style={{
          background: `radial-gradient(circle at 50% 42%, rgba(0,0,0,${Math.max(0.1, settings.scrimOpacity - 0.1)}) 0%, rgba(0,0,0,${Math.min(0.85, settings.scrimOpacity + 0.25)}) 100%)`,
        }}
      />

      {/* ─── TOPO: AÇÕES DISCRETAS NO CANTO SUPERIOR DIREITO ─── */}
      <header className="relative z-10 w-full flex items-center justify-end gap-2 p-4 sm:p-5">
        {!settings.customWallpaper && (
          <button
            type="button"
            onClick={handleRefreshWallpaper}
            disabled={loadingWallpaper}
            title="Trocar papel de parede"
            aria-label="Trocar papel de parede"
            className="size-9 rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-xl border border-white/15 text-white/85 hover:text-white flex items-center justify-center transition-all active:scale-95 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
          >
            <ArrowsClockwise
              size={16}
              weight="bold"
              className={cn(loadingWallpaper && "animate-spin")}
            />
          </button>
        )}

        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          title="Ajustes da Nova Aba"
          aria-label="Ajustes da Nova Aba"
          className="size-9 rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-xl border border-white/15 text-white/85 hover:text-white flex items-center justify-center transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
        >
          <GearSix size={16} weight="bold" />
        </button>
      </header>

      {/* ─── CONTEÚDO CENTRAL: RELÓGIO + BUSCA + ATALHOS ─── */}
      <main className="relative z-10 w-full max-w-2xl mx-auto px-4 sm:px-6 my-auto flex flex-col items-center gap-7 py-6">
        <ClockGreeting
          userName={settings.userName}
          clock24h={settings.clock24h}
          showSeconds={settings.showSeconds}
          showDate={settings.showDate}
          onChangeName={(userName) => updateSettings({ userName })}
        />

        {/* Busca no Google */}
        <form
          action="https://www.google.com/search"
          method="GET"
          className="w-full max-w-xl relative group"
        >
          <MagnifyingGlass
            size={18}
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-white/65 group-focus-within:text-white transition-colors"
          />
          <input
            ref={searchInputRef}
            name="q"
            type="search"
            autoComplete="off"
            placeholder="Pesquisar no Google…"
            aria-label="Pesquisar no Google"
            className="w-full h-12 pl-11 pr-10 rounded-full bg-white/14 hover:bg-white/18 focus:bg-white/22 text-white placeholder:text-white/60 backdrop-blur-xl border border-white/20 focus:border-white/45 shadow-[0_12px_36px_rgba(0,0,0,0.22)] outline-none transition-all text-sm sm:text-base"
          />
          <kbd className="pointer-events-none hidden sm:inline-flex items-center justify-center absolute right-3.5 top-1/2 -translate-y-1/2 h-5 min-w-5 px-1.5 rounded-md bg-white/10 border border-white/15 text-[10px] font-mono text-white/60 group-focus-within:opacity-0 transition-opacity">
            /
          </kbd>
        </form>

        {/* Grade de atalhos */}
        {hydrated && (
          <ShortcutsGrid
            links={links}
            onAdd={handleAddLink}
            onUpdate={handleUpdateLink}
            onRemove={handleRemoveLink}
            onReorder={handleReorderLinks}
            onImportHtml={handleImportHtml}
          />
        )}
      </main>

      {/* ─── RODAPÉ: CRÉDITO DO FOTÓGRAFO + FRASE DO DIA ─── */}
      <footer className="relative z-10 w-full px-4 sm:px-6 pb-4 pt-2 grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-end gap-2">
        <div className="flex items-center justify-center sm:justify-start order-2 sm:order-1">
          {showAttribution && (
            <div className="text-[11px] text-white/60 hover:text-white/90 transition-colors drop-shadow-[0_1px_4px_rgba(0,0,0,0.65)]">
              Foto por{" "}
              <a
                href={wallpaper.authorUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="underline decoration-white/30 underline-offset-2 hover:decoration-white"
              >
                {wallpaper.authorName}
              </a>
              {" · "}
              <a
                href={wallpaper.unsplashUrl ?? "https://unsplash.com"}
                target="_blank"
                rel="noopener noreferrer"
                className="underline decoration-white/30 underline-offset-2 hover:decoration-white"
              >
                Unsplash
              </a>
            </div>
          )}
        </div>

        <div className="flex justify-center order-1 sm:order-2">
          {settings.showSaying && (
            <div className="max-w-lg px-4 py-2 rounded-2xl bg-black/20 backdrop-blur-md border border-white/10 text-center">
              <span className="text-xs sm:text-sm text-white/80 leading-relaxed">
                <DailySaying />
              </span>
            </div>
          )}
        </div>

        <div className="hidden sm:block order-3" />
      </footer>

      {/* ─── PAINEL LATERAL DE AJUSTES ─── */}
      <SettingsSheet
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        settings={settings}
        onUpdateSettings={updateSettings}
        isLoadingWallpaper={loadingWallpaper}
        onRefreshWallpaper={handleRefreshWallpaper}
        onImportHtml={handleImportHtml}
        onExportBackup={handleExportBackup}
        onImportBackup={handleImportBackup}
      />
    </div>
  );
}
