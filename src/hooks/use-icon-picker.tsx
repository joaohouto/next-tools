"use client";
import React, { useMemo, useState } from "react";
import * as PhosphorIcons from "@phosphor-icons/react";
import type { Icon as PhosphorIcon, IconWeight } from "@phosphor-icons/react";

type Icons = {
  name: string;
  friendly_name: string;
  Component: PhosphorIcon;
};

export const EMOJI_CATEGORIES: Record<string, string[]> = {
  Rostos: [
    "😀", "😃", "😄", "😁", "😆", "😅", "😂", "🤣", "😊", "😇", "🙂", "🙃",
    "😉", "😌", "😍", "🥰", "😘", "😗", "😙", "😚", "😋", "😛", "😝", "😜",
    "🤩", "🥳", "😎", "🤓", "🧐", "😏", "😒", "🙄", "😬", "🤥", "😔", "😪",
    "🤤", "😴", "😷", "🤒", "🤕", "🤢", "🤮", "🥵", "🥶", "🥴", "😵", "🤯",
    "🤠", "🥸", "😈", "👿", "💀", "☠️", "👻", "👾", "🤖", "🎃", "😺", "😸",
  ],
  Pessoas: [
    "👋", "🤚", "🖐️", "✋", "🖖", "👌", "🤌", "🤏", "✌️", "🤞", "🤟", "🤘",
    "🤙", "👈", "👉", "👆", "🖕", "👇", "☝️", "👍", "👎", "✊", "👊", "🤛",
    "🤜", "👏", "🙌", "👐", "🤲", "🤝", "🙏", "💪", "🦾", "🦿", "🦵", "🦶",
    "👁️", "👀", "💋", "💄", "👄", "🦷", "👂", "🦻", "👃", "🫀", "🫁", "🧠",
    "🦴", "👣", "🧑", "👩", "👨", "👶", "🧒", "👧", "👦", "🧓", "👴", "👵",
  ],
  Animais: [
    "🐶", "🐱", "🐭", "🐹", "🐰", "🦊", "🐻", "🐼", "🐨", "🐯", "🦁", "🐮",
    "🐷", "🐸", "🐵", "🙈", "🙉", "🙊", "🐔", "🐧", "🐦", "🦅", "🦆", "🦉",
    "🦇", "🐺", "🐴", "🦄", "🐝", "🦋", "🐌", "🐞", "🐜", "🦟", "🦗", "🐢",
    "🐍", "🦎", "🦖", "🦕", "🐙", "🦑", "🦀", "🐡", "🐠", "🐟", "🐬", "🐳",
    "🐋", "🦈", "🐊", "🐅", "🐆", "🦓", "🦍", "🐘", "🦛", "🦏", "🦒", "🦘",
  ],
  Natureza: [
    "🌸", "🌺", "🌻", "🌹", "🌷", "🌼", "💐", "🍀", "☘️", "🌿", "🌱", "🌲",
    "🌳", "🌴", "🌵", "🎋", "🎍", "🍁", "🍂", "🍃", "🌾", "🌊", "🌋", "🏔️",
    "⛰️", "🗻", "🌅", "🌄", "🌠", "🌈", "🌤️", "⛅", "🌥️", "☁️", "🌦️", "🌧️",
    "⛈️", "🌩️", "🌪️", "🌫️", "🌬️", "🌀", "☂️", "❄️", "☃️", "⛄", "☄️", "🔥",
    "💧", "🌊", "🌙", "⭐", "🌟", "💫", "✨", "☀️", "🌑", "🌕", "🪐", "🌍",
  ],
  Comida: [
    "🍎", "🍊", "🍋", "🍇", "🍓", "🫐", "🍒", "🍑", "🥭", "🍍", "🥥", "🥝",
    "🍅", "🍆", "🥑", "🥦", "🥬", "🥕", "🌽", "🧄", "🧅", "🥔", "🍠", "🥐",
    "🥖", "🍞", "🧀", "🍳", "🥞", "🧇", "🥓", "🍕", "🍔", "🌮", "🌯", "🥗",
    "🍜", "🍱", "🍣", "🍙", "🍚", "🍛", "🍦", "🍧", "🍨", "🍰", "🎂", "🍫",
    "🍬", "🍭", "🍿", "☕", "🍵", "🧃", "🥤", "🍺", "🥂", "🍷", "🧊", "🍽️",
  ],
  Objetos: [
    "📱", "💻", "🖥️", "⌨️", "🖱️", "🖨️", "📷", "📸", "📹", "🎥", "📺", "📻",
    "🎙️", "🎚️", "🎛️", "📡", "🔋", "🔌", "💡", "🔦", "🕯️", "⌛", "⏰", "⌚",
    "📌", "📍", "✂️", "🗃️", "📁", "📂", "📝", "✏️", "🖊️", "📖", "📚", "📊",
    "📈", "📉", "💰", "💴", "💵", "💶", "💷", "💸", "💳", "💎", "🔑", "🗝️",
    "🔐", "🔒", "🔓", "🔨", "🪓", "🔧", "🪛", "🔩", "⚙️", "🗜️", "🔗", "🧲",
    "🪜", "🧰", "🛡️", "⚔️", "🗡️", "🏹", "🔭", "🔬", "💉", "🩺", "🩻", "🧬",
  ],
  Símbolos: [
    "❤️", "🧡", "💛", "💚", "💙", "💜", "🖤", "🤍", "🤎", "💔", "❣️", "💕",
    "💞", "💓", "💗", "💖", "💘", "💝", "💟", "☮️", "✝️", "☪️", "🕉️", "✡️",
    "☯️", "♻️", "⚜️", "🔰", "✅", "❌", "⛔", "🚫", "💯", "❗", "❓", "‼️",
    "⁉️", "⚠️", "🚸", "🔱", "💠", "Ⓜ️", "🌀", "💤", "♿", "🎵", "🎶", "🔔",
    "🔕", "💬", "💭", "🗯️", "📢", "📣", "🔊", "🔇", "🔈", "🔉", "🃏", "🀄",
  ],
  Atividades: [
    "⚽", "🏀", "🏈", "⚾", "🎾", "🏐", "🏉", "🥏", "🎱", "🏓", "🏸", "🥅",
    "⛳", "🎯", "🎣", "🤿", "🥊", "🥋", "🛹", "🛼", "🛷", "⛸️", "🥌", "🎿",
    "⛷️", "🏂", "🪂", "🏋️", "🤸", "⛹️", "🤺", "🏇", "🧘", "🏄", "🏊", "🚣",
    "🧗", "🚵", "🚴", "🏆", "🥇", "🥈", "🥉", "🏅", "🎖️", "🎗️", "🎪", "🤹",
    "🎭", "🎨", "🎬", "🎤", "🎧", "🎼", "🥁", "🎷", "🎺", "🎸", "🎻", "🎲",
    "♟️", "🎮", "🕹️", "🧩", "🎳", "🎯",
  ],
};

const EXCLUDED_EXPORTS = new Set(["IconContext", "IconBase", "SSRBase"]);

export const useIconPicker = (): {
  search: string;
  setSearch: React.Dispatch<React.SetStateAction<string>>;
  icons: Icons[];
  iconCount: number;
} => {
  const icons: Icons[] = useMemo(
    () =>
      Object.entries(PhosphorIcons)
        .filter(
          ([iconName, comp]) =>
            /^[A-Z]/.test(iconName) &&
            !iconName.endsWith("Icon") &&
            !EXCLUDED_EXPORTS.has(iconName) &&
            comp != null,
        )
        .map(([iconName, IconComponent]) => ({
          name: iconName,
          friendly_name: iconName.match(/[A-Z][a-z]+/g)?.join(" ") ?? iconName,
          Component: IconComponent as PhosphorIcon,
        })),
    [],
  );

  const [search, setSearch] = useState("");

  const filteredIcons = useMemo(() => {
    if (search === "") return icons;
    return icons.filter((icon) =>
      icon.name.toLowerCase().includes(search.toLowerCase()),
    );
  }, [icons, search]);

  return { search, setSearch, icons: filteredIcons, iconCount: icons.length };
};

function strokeWidthToWeight(strokeWidth?: number): IconWeight {
  if (!strokeWidth) return "regular";
  if (strokeWidth <= 0.5) return "thin";
  if (strokeWidth <= 1) return "light";
  if (strokeWidth <= 2) return "regular";
  if (strokeWidth <= 3) return "bold";
  if (strokeWidth <= 3.5) return "duotone";
  return "fill";
}

export const IconRenderer = ({
  icon,
  strokeWidth,
  size,
  ...rest
}: {
  icon: string;
  strokeWidth?: number;
  size?: number;
} & React.ComponentPropsWithoutRef<"svg">) => {
  const IconComponent = (PhosphorIcons as unknown as Record<string, PhosphorIcon>)[icon];

  if (!IconComponent) {
    return null;
  }

  return (
    <IconComponent
      data-slot="icon"
      size={size}
      weight={strokeWidthToWeight(strokeWidth)}
      {...rest}
    />
  );
};
