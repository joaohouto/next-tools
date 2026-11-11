"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { Command, House, MagnifyingGlass, Moon, Sun } from "@phosphor-icons/react";
import { PAGE_LIST } from "@/config/page-list";
import { cn } from "@/lib/utils";

/**
 * Hidden SVG filter providing subtle optical refraction for Apple-style Liquid Glass elements.
 */
export function LiquidGlassFilter() {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none fixed h-0 w-0 opacity-0"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <filter
          id="liquid-glass-refraction"
          x="-10%"
          y="-10%"
          width="120%"
          height="120%"
          colorInterpolationFilters="sRGB"
        >
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.012 0.012"
            numOctaves={2}
            seed={4}
            result="noise"
          />
          <feGaussianBlur
            in="noise"
            stdDeviation="1.5"
            result="smoothedNoise"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="smoothedNoise"
            scale={4}
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </defs>
    </svg>
  );
}

/**
 * Floating Apple-style Liquid Glass navigation pill shown on internal tool pages.
 */
export function LiquidNavPill() {
  const pathname = usePathname();
  const { resolvedTheme, setTheme } = useTheme();

  if (!pathname || pathname === "/" || pathname === "/newtab") {
    return null;
  }

  const currentTool = PAGE_LIST.find((p) => p.path === pathname);

  const openCommandMenu = () => {
    window.dispatchEvent(new CustomEvent("open-command-menu"));
  };

  return (
    <div className="fixed bottom-4 right-4 z-40 flex items-center print:hidden">
      <nav
        aria-label="Navegação rápida"
        className={cn(
          "liquid-glass-pill flex items-center gap-1 px-2 py-1 text-xs transition-transform duration-200 hover:scale-[1.02]",
        )}
      >
        <Link
          href="/"
          className="h-7 inline-flex items-center gap-1.5 rounded-full px-2.5 leading-none font-medium text-foreground/85 hover:bg-foreground/10 hover:text-foreground transition-colors"
          title="Voltar para o início"
        >
          <House size={14} weight="duotone" className="shrink-0" />
          <span className="hidden sm:inline leading-none">tools</span>
          {currentTool && (
            <>
              <span className="text-muted-foreground/50 hidden sm:inline leading-none">
                /
              </span>
              <span className="text-muted-foreground hidden sm:inline truncate max-w-[120px] leading-none">
                {currentTool.title}
              </span>
            </>
          )}
        </Link>

        <div className="h-3.5 w-px bg-foreground/10 shrink-0" />

        <button
          type="button"
          onClick={openCommandMenu}
          className="h-7 inline-flex items-center justify-center gap-1.5 rounded-full px-2.5 leading-none text-muted-foreground hover:bg-foreground/10 hover:text-foreground transition-colors"
          title="Pesquisar ferramentas (Ctrl+K)"
        >
          <MagnifyingGlass size={14} className="shrink-0" />
          <kbd className="inline-flex items-center gap-0.5 text-[11px] font-mono opacity-80 leading-none">
            <Command size={12} className="shrink-0" />
            <span className="leading-none">K</span>
          </kbd>
        </button>

        <div className="h-3.5 w-px bg-foreground/10 shrink-0" />

        <button
          type="button"
          onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
          className="h-7 w-7 inline-flex items-center justify-center rounded-full text-muted-foreground hover:bg-foreground/10 hover:text-foreground transition-colors"
          title="Alternar tema (Ctrl+Shift+L)"
        >
          <Sun size={14} className="hidden dark:block shrink-0" />
          <Moon size={14} className="block dark:hidden shrink-0" />
        </button>
      </nav>
    </div>
  );
}
