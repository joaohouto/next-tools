export interface NewtabLink {
  id: string;
  title: string;
  url: string;
  favicon?: string;
}

export type WallpaperCategory =
  | "all"
  | "nature"
  | "architecture"
  | "minimal"
  | "night";

export type WallpaperFrequency = "daily" | "tab" | "manual";

export interface WallpaperItem {
  id: string;
  url: string;
  thumbUrl?: string;
  authorName: string;
  authorUrl: string;
  unsplashUrl?: string;
  category: Exclude<WallpaperCategory, "all">;
  source: "curated" | "unsplash" | "custom";
}

export interface NewtabSettings {
  userName: string;
  clock24h: boolean;
  showSeconds: boolean;
  showDate: boolean;
  showSaying: boolean;
  wallpaperCategory: WallpaperCategory;
  wallpaperFrequency: WallpaperFrequency;
  scrimOpacity: number;
  customWallpaper: string | null;
}

export interface CachedWallpaper {
  item: WallpaperItem;
  dateKey: string;
  category: WallpaperCategory;
}

export const DEFAULT_NEWTAB_SETTINGS: NewtabSettings = {
  userName: "João",
  clock24h: true,
  showSeconds: false,
  showDate: true,
  showSaying: true,
  wallpaperCategory: "all",
  wallpaperFrequency: "daily",
  scrimOpacity: 0.35,
  customWallpaper: null,
};

export const STORAGE_KEYS = {
  links: "userLinks",
  settings: "newtab:settings",
  wallpaper: "newtab:wallpaper",
} as const;

export const WALLPAPER_CATEGORIES: {
  value: WallpaperCategory;
  label: string;
  query: string;
}[] = [
  { value: "all", label: "Todas", query: "landscape scenic minimal wallpaper" },
  { value: "nature", label: "Natureza", query: "nature landscape mountains forest" },
  { value: "architecture", label: "Arquitetura", query: "modern architecture cityscape" },
  { value: "minimal", label: "Minimalista", query: "minimalist calm abstract landscape" },
  { value: "night", label: "Noturno", query: "night sky stars dark landscape" },
];

export function normalizeUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const withProto = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  try {
    const parsed = new URL(withProto);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function getHostnameLabel(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./i, "");
  } catch {
    return url;
  }
}

export function getFaviconUrl(url: string): string {
  try {
    const hostname = new URL(url).hostname;
    return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(hostname)}&sz=64`;
  } catch {
    return "";
  }
}

export function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
