"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import emojiListRaw from "./emoji-list.json";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  MagnifyingGlass as Search,
  X,
  Check,
  ClockCounterClockwise as Clock,
  Trash as Trash2,
} from "@phosphor-icons/react";
import { useLocalStorage } from "@/hooks/use-local-storage";
import { cn } from "@/lib/utils";

interface EmojiItem {
  name: string;
  label?: string;
  emoji: string;
  keywords?: string[];
  group?: number;
}

const CATEGORIES: Array<{ id: number | "all"; label: string; icon: string }> = [
  { id: "all", label: "Todos",      icon: "✨" },
  { id: 0,     label: "Rostos",     icon: "😀" },
  { id: 1,     label: "Pessoas",    icon: "👋" },
  { id: 3,     label: "Natureza",   icon: "🌿" },
  { id: 4,     label: "Comida",     icon: "🍕" },
  { id: 5,     label: "Viagem",     icon: "✈️" },
  { id: 6,     label: "Atividades", icon: "⚽" },
  { id: 7,     label: "Objetos",    icon: "💡" },
  { id: 8,     label: "Símbolos",   icon: "❤️" },
  { id: 9,     label: "Bandeiras",  icon: "🇧🇷" },
];

const PAGE_SIZE = 240;

function normalizeText(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function toCodepoints(emoji: string): string {
  return Array.from(emoji)
    .map((ch) => `U+${(ch.codePointAt(0) ?? 0).toString(16).toUpperCase().padStart(4, "0")}`)
    .join(" ");
}

function displayLabel(item: EmojiItem): string {
  if (item.label) return item.label;
  return item.name.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

// Pre-compute normalized search haystack once at module load for instant filtering
const INDEXED_EMOJIS = (emojiListRaw as EmojiItem[]).map((item) => ({
  item,
  haystack: normalizeText(
    [item.label ?? "", item.name.replace(/_/g, " "), ...(item.keywords ?? [])].join(" "),
  ),
}));

const EMOJI_BY_CHAR = new Map<string, EmojiItem>(
  INDEXED_EMOJIS.map(({ item }) => [item.emoji, item]),
);

export default function EmojiSearch() {
  const [searchTerm, setSearchTerm] = useState("");
  const [activeGroup, setActiveGroup] = useState<number | "all">("all");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [copied, setCopied] = useState<string | null>(null);
  const [hovered, setHovered] = useState<EmojiItem | null>(null);
  const [recent, setRecent] = useLocalStorage<string[]>("emoji-recent-v1", []);
  const inputRef = useRef<HTMLInputElement>(null);

  const normalizedQuery = useMemo(() => normalizeText(searchTerm.trim()), [searchTerm]);

  const filtered = useMemo(() => {
    const terms = normalizedQuery ? normalizedQuery.split(/\s+/).filter(Boolean) : [];
    const results: EmojiItem[] = [];
    for (const { item, haystack } of INDEXED_EMOJIS) {
      if (activeGroup !== "all" && item.group !== activeGroup) continue;
      if (terms.length > 0) {
        if (item.emoji === searchTerm.trim()) {
          results.push(item);
          continue;
        }
        const ok = terms.every((t) => haystack.includes(t));
        if (!ok) continue;
      }
      results.push(item);
    }
    return results;
  }, [normalizedQuery, activeGroup, searchTerm]);

  // Reset pagination whenever filter changes
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [normalizedQuery, activeGroup]);

  // Global "/" shortcut to focus search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === "/" &&
        document.activeElement !== inputRef.current &&
        !(document.activeElement instanceof HTMLInputElement) &&
        !(document.activeElement instanceof HTMLTextAreaElement)
      ) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const copyEmoji = (item: EmojiItem) => {
    navigator.clipboard.writeText(item.emoji);
    setCopied(item.emoji);
    setRecent((prev) => [item.emoji, ...prev.filter((e) => e !== item.emoji)].slice(0, 16));
    toast.success(`${item.emoji} copiado!`);
    setTimeout(() => setCopied((c) => (c === item.emoji ? null : c)), 1200);
  };

  const clearSearch = () => {
    setSearchTerm("");
    inputRef.current?.focus();
  };

  const recentItems = useMemo(
    () => recent.map((ch) => EMOJI_BY_CHAR.get(ch)).filter((x): x is EmojiItem => !!x),
    [recent],
  );

  const shown = filtered.slice(0, visibleCount);
  const remaining = filtered.length - shown.length;

  return (
    <div className="min-h-screen flex flex-col items-center px-4 py-6 pb-28 gap-5">
      {/* Sticky header: search + categories */}
      <div className="w-full max-w-3xl sticky top-3 z-20 flex flex-col gap-2.5 backdrop-blur-md bg-background/85 rounded-2xl p-3 border border-border/60 shadow-sm">
        <div className="relative flex items-center">
          <Search className="absolute left-3 size-4 text-muted-foreground pointer-events-none" />
          <Input
            ref={inputRef}
            type="text"
            aria-label="Pesquisar emoji"
            placeholder="Pesquisar emoji (ex: fogo, coração, cafe)…"
            className="pl-9 pr-10 sm:pr-12 h-10 rounded-xl bg-muted/40 border-border/50 focus-visible:ring-2 focus-visible:ring-ring"
            autoFocus
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape" && searchTerm) {
                clearSearch();
              } else if (e.key === "Enter" && filtered.length > 0) {
                copyEmoji(filtered[0]);
              }
            }}
          />
          <div className="absolute right-2.5 flex items-center gap-1.5">
            {searchTerm ? (
              <button
                type="button"
                aria-label="Limpar busca"
                onClick={clearSearch}
                title="Limpar busca (Esc)"
                className="p-1 rounded-md text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors"
              >
                <X className="size-4" />
              </button>
            ) : (
              <kbd className="hidden sm:inline-flex items-center rounded border bg-background px-1.5 py-0.5 text-[10px] font-mono text-muted-foreground">
                /
              </kbd>
            )}
          </div>
        </div>

        {/* Category pills: scroll horizontally on mobile with fade mask, wrap cleanly on sm+ */}
        <div className="relative">
          <div className="flex items-center gap-1.5 overflow-x-auto sm:flex-wrap sm:overflow-visible pb-0.5 no-scrollbar pr-6 sm:pr-0">
            {CATEGORIES.map((cat) => {
              const active = activeGroup === cat.id;
              return (
                <button
                  key={String(cat.id)}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setActiveGroup(cat.id)}
                  className={cn(
                    "flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-colors border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    active
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-background/60 text-muted-foreground border-border/60 hover:text-foreground hover:border-foreground/30",
                  )}
                >
                  <span className="text-sm leading-none" aria-hidden="true">{cat.icon}</span>
                  <span>{cat.label}</span>
                </button>
              );
            })}
          </div>
          <div className="pointer-events-none sm:hidden absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-background/95 to-transparent" />
        </div>
      </div>

      {/* Recents strip (when not searching) */}
      {!normalizedQuery && activeGroup === "all" && recentItems.length > 0 && (
        <div className="w-full max-w-3xl rounded-xl border bg-muted/20 p-3 flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
              <Clock size={13} /> Recentes
            </span>
            <button
              type="button"
              onClick={() => setRecent([])}
              className="text-[11px] text-muted-foreground hover:text-destructive flex items-center gap-1 rounded px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors"
            >
              <Trash2 size={11} /> Limpar
            </button>
          </div>
          <div className="flex flex-wrap gap-1">
            {recentItems.map((item) => (
              <button
                key={`recent-${item.name}`}
                type="button"
                aria-label={displayLabel(item)}
                onClick={() => copyEmoji(item)}
                onMouseEnter={() => setHovered(item)}
                onFocus={() => setHovered(item)}
                title={displayLabel(item)}
                className={cn(
                  "size-10 rounded-lg flex items-center justify-center text-2xl transition-all active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  copied === item.emoji ? "bg-primary/15 ring-1 ring-primary" : "hover:bg-muted",
                )}
              >
                {item.emoji}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Results count */}
      <div className="w-full max-w-3xl flex items-center justify-between px-1 text-xs text-muted-foreground tabular-nums">
        <span>
          {filtered.length.toLocaleString("pt-BR")}{" "}
          {filtered.length === 1 ? "emoji" : "emojis"}
          {normalizedQuery && ` para "${searchTerm.trim()}"`}
        </span>
        {normalizedQuery && filtered.length > 0 && (
          <span className="hidden sm:inline text-[11px]">
            Enter copia o primeiro resultado
          </span>
        )}
      </div>

      {/* Grid */}
      {shown.length > 0 ? (
        <div className="w-full max-w-3xl flex flex-col gap-4">
          <div className="grid grid-cols-[repeat(auto-fill,minmax(56px,1fr))] sm:grid-cols-[repeat(auto-fill,minmax(64px,1fr))] gap-1.5">
            {shown.map((item) => {
              const isCopied = copied === item.emoji;
              return (
                <button
                  key={item.name}
                  type="button"
                  aria-label={displayLabel(item)}
                  onClick={() => copyEmoji(item)}
                  onMouseEnter={() => setHovered(item)}
                  onFocus={() => setHovered(item)}
                  title={displayLabel(item)}
                  className={cn(
                    "group relative aspect-square flex flex-col items-center justify-center rounded-xl transition-all active:scale-90 border border-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isCopied
                      ? "bg-primary/15 border-primary/50 scale-95"
                      : "hover:bg-muted hover:border-border/60",
                  )}
                >
                  <span className="text-3xl leading-none select-none">{item.emoji}</span>
                  {isCopied && (
                    <span className="absolute top-1 right-1 size-4 rounded-full bg-primary text-primary-foreground flex items-center justify-center">
                      <Check size={10} weight="bold" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {remaining > 0 && (
            <div className="flex justify-center pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
              >
                Mostrar mais ({Math.min(PAGE_SIZE, remaining)} de {remaining.toLocaleString("pt-BR")} restantes)
              </Button>
            </div>
          )}
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3 py-16 text-muted-foreground">
          <span className="text-5xl">🤔</span>
          <p className="text-sm">Nenhum emoji encontrado para &ldquo;{searchTerm}&rdquo;</p>
          <Button variant="outline" size="sm" onClick={clearSearch}>
            Limpar busca
          </Button>
        </div>
      )}

      {/* Floating bottom inspector bar — elevated on mobile to clear the global nav pill */}
      {hovered && (
        <div className="fixed bottom-20 sm:bottom-4 left-1/2 -translate-x-1/2 z-20 w-[calc(100%-2rem)] max-w-sm rounded-2xl border bg-background/95 backdrop-blur-md px-4 py-2.5 shadow-lg flex items-center gap-3 pointer-events-none">
          <span className="text-3xl leading-none shrink-0" aria-hidden="true">{hovered.emoji}</span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium truncate">{displayLabel(hovered)}</p>
            {hovered.keywords && hovered.keywords.length > 0 && (
              <p className="text-[11px] text-muted-foreground truncate">
                {hovered.keywords.slice(0, 6).join(" · ")}
              </p>
            )}
          </div>
          <span className="text-[10px] font-mono tabular-nums text-muted-foreground shrink-0 hidden sm:inline">
            {toCodepoints(hovered.emoji)}
          </span>
        </div>
      )}
    </div>
  );
}
