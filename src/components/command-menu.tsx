"use client";

import * as React from "react";
import { useRouter, usePathname } from "next/navigation";
import { useHotkeys } from "react-hotkeys-hook";
import { Circle } from "@phosphor-icons/react";

import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";
import { useTheme } from "next-themes";
import { getSortedByUsage, CATEGORY_ORDER } from "@/config/page-list";
import { useToolUsage } from "@/hooks/use-tool-usage";
import { accentFilter } from "@/lib/search";

export function CommandMenu() {
  const [open, setOpen] = React.useState(false);

  const router = useRouter();
  const pathname = usePathname();
  const { theme, setTheme } = useTheme();
  const { usage, trackUsage } = useToolUsage();

  React.useEffect(() => {
    const handleOpen = () => setOpen(true);
    window.addEventListener("open-command-menu", handleOpen);
    return () => window.removeEventListener("open-command-menu", handleOpen);
  }, []);

  const hotKeysOptions = {
    preventDefault: true,
    enableOnFormTags: true,
    enableOnContentEditable: true,
  };

  useHotkeys(
    "ctrl+k, meta+k",
    () => {
      if (pathname === "/") return;
      setOpen((open) => !open);
    },
    hotKeysOptions,
  );

  useHotkeys(
    "ctrl+shift+l",
    () => {
      if (theme === "light") {
        setTheme("dark");
      } else {
        setTheme("light");
      }
    },
    hotKeysOptions,
  );

  useHotkeys(
    "ctrl+shift+s",
    () => {
      setTheme("system");
    },
    hotKeysOptions,
  );

  const COMMAND_LIST = [
    {
      title: "Alternar tema",
      shortcut: "CTRL+SHIFT+L",
      onSelect: () => {
        if (theme === "light") {
          setTheme("dark");
        } else {
          setTheme("light");
        }
      },
    },
    {
      title: "Usar tema do dispositivo",
      shortcut: "CTRL+SHIFT+S",
      onSelect: () => {
        setTheme("system");
      },
    },
  ];

  const sortedList = getSortedByUsage(usage);

  return (
    <CommandDialog open={open} onOpenChange={setOpen} filter={accentFilter}>
      <CommandInput placeholder="Pesquisar ferramentas..." />
      <CommandList>
        <CommandEmpty>Sem resultados.</CommandEmpty>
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
                      setOpen(false);
                    }}
                  >
                    {page.icon}
                    <span>{page.title}</span>
                  </CommandItem>
                ))}
            </CommandGroup>
          </React.Fragment>
        ))}
        <CommandSeparator />
        <CommandGroup heading="Comandos">
          {COMMAND_LIST.map((command) => (
            <CommandItem key={command.title} onSelect={command.onSelect}>
              <Circle />
              <span>{command.title}</span>

              <CommandShortcut>{command.shortcut}</CommandShortcut>
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
