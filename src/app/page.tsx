"use client";

import React from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";

import { useIsMobile } from "@/hooks/use-mobile";
import { useToolUsage } from "@/hooks/use-tool-usage";
import { getSortedByUsage, CATEGORY_ORDER } from "@/config/page-list";

import { BadgeRotateBorder } from "@/components/badge-rotate-border";
import { accentFilter } from "@/lib/search";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";

export default function Home() {
  const router = useRouter();
  const isMobile = useIsMobile();
  const { usage, trackUsage } = useToolUsage();

  const sortedList = getSortedByUsage(usage);

  return (
    <div className="relative min-h-screen flex flex-col items-center justify-center p-6 gap-5 overflow-hidden">
      {/* Ambient background glow for Liquid Glass refraction */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      >
        <div className="absolute -top-24 left-1/2 -translate-x-1/2 h-80 w-80 rounded-full bg-primary/5 blur-3xl" />
        <div className="absolute bottom-12 left-1/3 h-64 w-64 rounded-full bg-muted-foreground/5 blur-3xl" />
      </div>

      <div className="flex flex-col items-center gap-3">
        <Image src="/icon.png" width={64} height={64} alt="tools" />
        <BadgeRotateBorder>tools</BadgeRotateBorder>
      </div>

      <Command
        filter={accentFilter}
        className="liquid-glass w-full max-w-md rounded-2xl overflow-hidden [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted-foreground [&_[cmdk-group]:not([hidden])_~[cmdk-group]]:pt-0 [&_[cmdk-group]]:px-2 [&_[cmdk-input-wrapper]_svg]:h-5 [&_[cmdk-input-wrapper]_svg]:w-5 [&_[cmdk-input]]:h-12 [&_[cmdk-item]]:px-2.5 [&_[cmdk-item]]:py-3 [&_[cmdk-item]]:rounded-lg [&_[cmdk-item]_svg]:h-5 [&_[cmdk-item]_svg]:w-5"
      >
        <CommandInput autoFocus={!isMobile} placeholder="Pesquisar ferramentas..." />
        <CommandList className="max-h-[65vh]">
          <CommandEmpty>Nenhum resultado</CommandEmpty>
          {CATEGORY_ORDER.map((category, i) => (
            <React.Fragment key={category}>
              {i > 0 && <CommandSeparator />}
              <CommandGroup heading={category}>
                {sortedList
                  .filter((p) => p.category === category)
                  .map((page) => (
                    <CommandItem
                      key={page.path}
                      onSelect={() => {
                        trackUsage(page.path);
                        router.push(page.path);
                      }}
                    >
                      {page.icon}
                      <span>{page.title}</span>
                    </CommandItem>
                  ))}
              </CommandGroup>
            </React.Fragment>
          ))}
        </CommandList>
      </Command>

      <a
        className="text-xs text-muted-foreground opacity-40 hover:opacity-80 transition-opacity"
        href="https://github.com/joaohouto/next-tools"
      >
        github/joaohouto/next-tools
      </a>
    </div>
  );
}
