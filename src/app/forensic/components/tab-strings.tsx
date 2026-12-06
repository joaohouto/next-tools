"use client";

import { useState, useMemo } from "react";
import { Copy, Globe, EnvelopeSimple, Desktop, FolderOpen, Link as LinkIcon, CaretLeft, CaretRight } from "@phosphor-icons/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import type { StringsData, IocResult } from "../forensic-types";

function IocSection({ iocs }: { iocs: IocResult }) {
  const categories = [
    { key: "urls", label: "URLs", items: iocs.urls, icon: <LinkIcon size={12} /> },
    { key: "emails", label: "E-mails", items: iocs.emails, icon: <EnvelopeSimple size={12} /> },
    { key: "ips", label: "IPs (IPv4)", items: iocs.ips, icon: <Desktop size={12} /> },
    { key: "domains", label: "Domínios", items: iocs.domains, icon: <Globe size={12} /> },
    { key: "paths", label: "Caminhos", items: iocs.paths, icon: <FolderOpen size={12} /> },
  ].filter((c) => c.items.length > 0);

  if (categories.length === 0) return null;

  return (
    <div className="rounded-lg border p-3 bg-muted/15 space-y-2.5 mb-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold">IOCs Detectados Automaticamente</span>
        <Badge variant="secondary" className="text-[10px]">
          {categories.reduce((s, c) => s + c.items.length, 0)} encontrados
        </Badge>
      </div>
      <div className="space-y-2">
        {categories.map((cat) => (
          <div key={cat.key} className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-muted-foreground flex items-center gap-1">
                {cat.icon}
                {cat.label} ({cat.items.length})
              </span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(cat.items.join("\n"));
                  toast.success(`${cat.label} copiados!`);
                }}
                className="text-[11px] text-muted-foreground hover:text-foreground flex items-center gap-1 rounded px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Copy size={11} />Copiar
              </button>
            </div>
            <div className="flex flex-wrap gap-1">
              {cat.items.slice(0, 15).map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(item);
                    toast.success("Copiado!");
                  }}
                  title="Clique para copiar"
                  className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-background border hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring truncate max-w-xs"
                >
                  {item}
                </button>
              ))}
              {cat.items.length > 15 && (
                <span className="text-[11px] text-muted-foreground self-center">
                  +{cat.items.length - 15} mais
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function TabStrings({ stringsData }: { stringsData: StringsData }) {
  const [encoding, setEncoding] = useState<"all" | "ascii" | "utf16">("all");
  const [minLen, setMinLen] = useState(4);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const PER_PAGE = 60;

  const filtered = useMemo(() => {
    const base =
      encoding === "ascii"
        ? stringsData.ascii
        : encoding === "utf16"
          ? stringsData.utf16
          : [...stringsData.ascii, ...stringsData.utf16];
    const q = query.trim().toLowerCase();
    return base.filter((s) => s.length >= minLen && (!q || s.toLowerCase().includes(q)));
  }, [stringsData, encoding, minLen, query]);

  const pages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const safePage = Math.min(page, pages - 1);
  const visible = filtered.slice(safePage * PER_PAGE, (safePage + 1) * PER_PAGE);

  const copyAll = () => {
    navigator.clipboard.writeText(filtered.join("\n"));
    toast.success(`${filtered.length} strings copiadas!`);
  };

  return (
    <div>
      <IocSection iocs={stringsData.iocs} />

      <div className="flex flex-wrap items-center gap-2 mb-2.5">
        <Input
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(0);
          }}
          placeholder="Filtrar strings…"
          className="h-8 text-xs flex-1 min-w-[160px]"
        />
        <div className="flex rounded-md border overflow-hidden h-8">
          {(["all", "ascii", "utf16"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              aria-pressed={encoding === mode}
              onClick={() => {
                setEncoding(mode);
                setPage(0);
              }}
              className={cn(
                "px-2.5 text-[11px] font-medium tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                encoding === mode ? "bg-primary text-primary-foreground" : "bg-background text-muted-foreground hover:text-foreground",
              )}
            >
              {mode === "all" ? "Todos" : mode === "ascii" ? `ASCII (${stringsData.ascii.length})` : `UTF-16 (${stringsData.utf16.length})`}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <span>Min:</span>
          {[4, 6, 8, 12].map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={minLen === n}
              onClick={() => {
                setMinLen(n);
                setPage(0);
              }}
              className={cn(
                "px-1.5 py-0.5 rounded text-[11px] tabular-nums border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                minLen === n ? "bg-primary text-primary-foreground border-primary" : "bg-background hover:text-foreground",
              )}
            >
              {n}
            </button>
          ))}
        </div>
        <Button size="sm" variant="outline" className="h-8 text-xs" onClick={copyAll} disabled={filtered.length === 0}>
          <Copy size={13} />Copiar ({filtered.length})
        </Button>
      </div>

      <ScrollArea className="h-72 rounded-md border">
        <div className="p-2 space-y-px">
          {visible.length === 0 ? (
            <p className="text-xs text-muted-foreground text-center py-8">Nenhuma string corresponde ao filtro.</p>
          ) : (
            visible.map((s, i) => (
              <p key={i} className="text-xs font-mono py-0.5 px-1 rounded hover:bg-muted truncate" title={s}>
                {s}
              </p>
            ))
          )}
        </div>
      </ScrollArea>

      {pages > 1 && (
        <div className="flex items-center justify-between mt-2 text-xs text-muted-foreground tabular-nums">
          <Button size="sm" variant="ghost" className="gap-1" disabled={safePage === 0} onClick={() => setPage((p) => Math.max(0, p - 1))}>
            <CaretLeft size={13} />
            Anterior
          </Button>
          <span>
            Página {safePage + 1}/{pages} ({filtered.length} strings)
          </span>
          <Button size="sm" variant="ghost" className="gap-1" disabled={safePage >= pages - 1} onClick={() => setPage((p) => p + 1)}>
            Próxima
            <CaretRight size={13} />
          </Button>
        </div>
      )}
    </div>
  );
}
