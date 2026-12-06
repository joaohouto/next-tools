"use client";

import { useState, useEffect, useMemo } from "react";
import { MagnifyingGlass as Search, CaretLeft, CaretRight } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { formatBytes, cn } from "@/lib/utils";

const BYTES_PER_ROW = 16;
const ROWS_PER_PAGE = 128; // 2 KB per page
const BYTES_PER_PAGE = BYTES_PER_ROW * ROWS_PER_PAGE;

function parseHexQuery(input: string): Uint8Array | null {
  const clean = input.replace(/\s+/g, "");
  if (clean.length < 2 || clean.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(clean)) return null;
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function findSequence(buf: Uint8Array, needle: Uint8Array, startAt: number): number {
  if (needle.length === 0 || needle.length > buf.length) return -1;
  const limit = buf.length - needle.length;
  for (let i = Math.max(0, startAt); i <= limit; i++) {
    let ok = true;
    for (let j = 0; j < needle.length; j++) {
      if (buf[i + j] !== needle[j]) {
        ok = false;
        break;
      }
    }
    if (ok) return i;
  }
  return -1;
}

export function TabHex({
  bytes,
  targetOffset,
}: {
  bytes?: Uint8Array;
  targetOffset?: number | null;
}) {
  const [page, setPage] = useState(0);
  const [highlightOffset, setHighlightOffset] = useState<number | null>(null);
  const [highlightLen, setHighlightLen] = useState(1);
  const [offsetInput, setOffsetInput] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [searchMode, setSearchMode] = useState<"ascii" | "hex">("ascii");
  const [searchStatus, setSearchStatus] = useState<string | null>(null);

  // Sync with external jumpToHex requests
  useEffect(() => {
    if (targetOffset !== undefined && targetOffset !== null && bytes && targetOffset >= 0 && targetOffset < bytes.length) {
      setPage(Math.floor(targetOffset / BYTES_PER_PAGE));
      setHighlightOffset(targetOffset);
      setHighlightLen(4);
    }
  }, [targetOffset, bytes]);

  const totalPages = bytes ? Math.max(1, Math.ceil(bytes.length / BYTES_PER_PAGE)) : 1;

  const rows = useMemo(() => {
    if (!bytes) return [];
    const start = page * BYTES_PER_PAGE;
    const end = Math.min(bytes.length, start + BYTES_PER_PAGE);
    const out: { offset: number; slice: Uint8Array }[] = [];
    for (let off = start; off < end; off += BYTES_PER_ROW) {
      out.push({ offset: off, slice: bytes.subarray(off, Math.min(end, off + BYTES_PER_ROW)) });
    }
    return out;
  }, [bytes, page]);

  if (!bytes || bytes.length === 0) {
    return <p className="text-muted-foreground text-sm py-4 text-center">Nenhum dado binário disponível.</p>;
  }

  const handleJump = () => {
    const raw = offsetInput.trim();
    if (!raw) return;
    const parsed = raw.startsWith("0x") || raw.startsWith("0X") ? parseInt(raw, 16) : parseInt(raw, 10);
    if (isNaN(parsed) || parsed < 0 || parsed >= bytes.length) {
      setSearchStatus(`Offset fora do intervalo (0 – ${bytes.length - 1})`);
      return;
    }
    setPage(Math.floor(parsed / BYTES_PER_PAGE));
    setHighlightOffset(parsed);
    setHighlightLen(1);
    setSearchStatus(null);
  };

  const handleSearch = (fromNext = false) => {
    const q = searchInput.trim();
    if (!q) return;
    const needle = searchMode === "hex" ? parseHexQuery(q) : new TextEncoder().encode(q);
    if (!needle) {
      setSearchStatus("Sequência hex inválida (ex.: 50 4B 03 04)");
      return;
    }
    const startAt = fromNext && highlightOffset !== null ? highlightOffset + 1 : 0;
    const found = findSequence(bytes, needle, startAt);
    if (found < 0) {
      setSearchStatus("Nenhuma ocorrência encontrada" + (fromNext ? " adiante" : ""));
      return;
    }
    setPage(Math.floor(found / BYTES_PER_PAGE));
    setHighlightOffset(found);
    setHighlightLen(needle.length);
    setSearchStatus(`Encontrado em 0x${found.toString(16).toUpperCase()} (${found})`);
  };

  return (
    <div className="space-y-3">
      {/* Controls */}
      <div className="flex flex-wrap gap-2 items-center">
        <div className="flex items-center gap-1.5">
          <Input
            value={offsetInput}
            onChange={(e) => setOffsetInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleJump()}
            placeholder="Offset (ex: 0x100)"
            className="h-8 w-36 text-xs font-mono"
          />
          <Button size="sm" variant="outline" className="h-8 text-xs" onClick={handleJump}>
            Ir
          </Button>
        </div>

        <div className="flex items-center gap-1.5 flex-1 min-w-[220px]">
          <div className="flex rounded-md border overflow-hidden h-8 shrink-0">
            <button
              type="button"
              aria-pressed={searchMode === "ascii"}
              onClick={() => setSearchMode("ascii")}
              className={cn(
                "px-2.5 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                searchMode === "ascii" ? "bg-primary text-primary-foreground" : "bg-background text-muted-foreground hover:text-foreground",
              )}
            >
              ASCII
            </button>
            <button
              type="button"
              aria-pressed={searchMode === "hex"}
              onClick={() => setSearchMode("hex")}
              className={cn(
                "px-2.5 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                searchMode === "hex" ? "bg-primary text-primary-foreground" : "bg-background text-muted-foreground hover:text-foreground",
              )}
            >
              HEX
            </button>
          </div>
          <Input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSearch(false)}
            placeholder={searchMode === "hex" ? "Buscar hex (ex: FF D8 FF)" : "Buscar texto…"}
            className="h-8 text-xs font-mono"
          />
          <Button size="sm" variant="outline" className="h-8 text-xs shrink-0" onClick={() => handleSearch(false)}>
            <Search size={13} />Buscar
          </Button>
          {highlightOffset !== null && searchInput.trim() && (
            <Button size="sm" variant="ghost" className="h-8 text-xs shrink-0" onClick={() => handleSearch(true)}>
              Próximo
            </Button>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-muted-foreground flex-wrap gap-2">
        <span>
          Total: {formatBytes(bytes.length)} ({bytes.length.toLocaleString("pt-BR")} bytes)
          {highlightOffset !== null && (
            <> · Destaque em <Badge variant="outline" className="text-[10px] font-mono ml-1">0x{highlightOffset.toString(16).toUpperCase()}</Badge></>
          )}
        </span>
        {searchStatus && <span className="text-foreground font-mono">{searchStatus}</span>}
      </div>

      {/* Hex grid */}
      <ScrollArea className="h-96 rounded-md border bg-muted/10">
        <div className="p-2.5 font-mono text-[11px] leading-5 min-w-[600px]">
          <div className="grid grid-cols-[76px_1fr_140px] gap-3 text-muted-foreground/70 border-b pb-1 mb-1 select-none">
            <span>OFFSET</span>
            <span>00 01 02 03 04 05 06 07  08 09 0A 0B 0C 0D 0E 0F</span>
            <span>ASCII</span>
          </div>
          {rows.map(({ offset, slice }) => (
            <div key={offset} className="grid grid-cols-[76px_1fr_140px] gap-3 hover:bg-muted/50 rounded px-0.5">
              <span className="text-muted-foreground select-none">
                {offset.toString(16).toUpperCase().padStart(8, "0")}
              </span>
              <span className="whitespace-pre">
                {Array.from(slice).map((b, idx) => {
                  const abs = offset + idx;
                  const isMagic = abs < 8;
                  const isHighlighted =
                    highlightOffset !== null && abs >= highlightOffset && abs < highlightOffset + highlightLen;
                  return (
                    <span
                      key={idx}
                      className={cn(
                        idx === 7 ? "mr-2" : "mr-1",
                        isHighlighted
                          ? "bg-destructive text-destructive-foreground rounded px-0.5"
                          : isMagic
                            ? "text-primary font-semibold"
                            : b === 0
                              ? "text-muted-foreground/40"
                              : "text-foreground",
                      )}
                    >
                      {b.toString(16).toUpperCase().padStart(2, "0")}
                    </span>
                  );
                })}
              </span>
              <span className="whitespace-pre text-muted-foreground">
                {Array.from(slice).map((b, idx) => {
                  const abs = offset + idx;
                  const isHighlighted =
                    highlightOffset !== null && abs >= highlightOffset && abs < highlightOffset + highlightLen;
                  const ch = b >= 0x20 && b <= 0x7e ? String.fromCharCode(b) : "·";
                  return (
                    <span
                      key={idx}
                      className={cn(isHighlighted && "bg-destructive text-destructive-foreground rounded")}
                    >
                      {ch}
                    </span>
                  );
                })}
              </span>
            </div>
          ))}
        </div>
      </ScrollArea>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-muted-foreground tabular-nums">
          <Button size="sm" variant="ghost" className="gap-1" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
            <CaretLeft size={13} />
            Anterior
          </Button>
          <span>
            Página {page + 1} / {totalPages.toLocaleString("pt-BR")} (0x{(page * BYTES_PER_PAGE).toString(16).toUpperCase()})
          </span>
          <Button size="sm" variant="ghost" className="gap-1" disabled={page >= totalPages - 1} onClick={() => setPage((p) => p + 1)}>
            Próxima
            <CaretRight size={13} />
          </Button>
        </div>
      )}
    </div>
  );
}
