"use client";

import React, { useState, useMemo } from "react";
import { Compass } from "@phosphor-icons/react";
import styles from "../styles/machine.module.css";
import { WORLD_LOCATIONS, type PresetLocation } from "../machine/constants";
import { WORLD_MAP_PATHS } from "./world-map-paths";

interface LocationPanelProps {
  location: PresetLocation;
  disabled: boolean;
  onSelectLocation: (loc: PresetLocation) => void;
  onClickSound: (pitch?: number) => void;
}

function latLngToSvg(lat: number, lng: number) {
  const x = ((lng + 180) / 360) * 1000;
  const y = ((90 - lat) / 180) * 500;
  return {
    x: Math.max(14, Math.min(986, x)),
    y: Math.max(14, Math.min(486, y)),
  };
}

export function LocationPanel({
  location,
  disabled,
  onSelectLocation,
  onClickSound,
}: LocationPanelProps) {
  const [query, setQuery] = useState("");
  const [openDropdown, setOpenDropdown] = useState(false);

  const filtered = useMemo(() => {
    const q = query
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim();
    if (!q) return WORLD_LOCATIONS.slice(0, 10);
    return WORLD_LOCATIONS.filter((loc) => {
      const target = `${loc.name} ${loc.region}`
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
      return target.includes(q);
    }).slice(0, 12);
  }, [query]);

  const activePoint = latLngToSvg(location.lat, location.lng);

  const latStr =
    location.lat >= 0
      ? `${location.lat.toFixed(2)}°N`
      : `${Math.abs(location.lat).toFixed(2)}°S`;
  const lngStr =
    location.lng >= 0
      ? `${location.lng.toFixed(2)}°L`
      : `${Math.abs(location.lng).toFixed(2)}°O`;

  return (
    <div className={`${styles.steelModule} p-2.5 flex flex-col gap-2 shrink-0`}>
      {/* Rótulo físico gravado no módulo */}
      <div className="flex items-center justify-between">
        <span
          style={{ fontFamily: "var(--font-orbitron), sans-serif" }}
          className="text-[10px] font-bold tracking-[0.14em] text-[#E0B65C] uppercase flex items-center gap-1.5"
        >
          <Compass size={14} className="text-[#FFB000]" />
          VETOR GEOGRÁFICO E CARTOGRAFIA
        </span>
        <span
          style={{ fontFamily: "var(--font-share-tech), monospace" }}
          className="text-[9px] text-[#8A949E] uppercase tracking-wider"
        >
          PROJEÇÃO EQUIRETANGULAR
        </span>
      </div>

      {/* Mapa-múndi vetorial detalhado de domínio público sobre visor CRT âmbar */}
      <div
        className={`${styles.ledScreen} relative overflow-hidden h-[148px] w-full shrink-0`}
      >
        <svg
          viewBox="0 0 1000 500"
          preserveAspectRatio="xMidYMid meet"
          className="w-full h-full"
          role="img"
          aria-label="Mapa-múndi vetorial com pontos de pouso temporal"
        >
          <defs>
            <radialGradient id="crtMapGlow" cx="50%" cy="50%" r="60%">
              <stop offset="0%" stopColor="#FFB000" stopOpacity="0.09" />
              <stop offset="100%" stopColor="#090806" stopOpacity="0" />
            </radialGradient>
          </defs>

          <rect width="1000" height="500" fill="url(#crtMapGlow)" />

          {/* Grade cartográfica de meridianos (a cada 30°) e paralelos (a cada 30°) */}
          <g stroke="#3A2A08" strokeWidth="1.2" opacity="0.65">
            {[83.3, 166.7, 250, 333.3, 416.7].map((y) => (
              <line
                key={`lat-${y}`}
                x1={0}
                y1={y}
                x2={1000}
                y2={y}
                strokeDasharray={y === 250 ? "none" : "4 4"}
                stroke={y === 250 ? "#593E0C" : "#3A2A08"}
              />
            ))}
            {[83.3, 166.7, 250, 333.3, 416.7, 500, 583.3, 666.7, 750, 833.3, 916.7].map(
              (x) => (
                <line
                  key={`lng-${x}`}
                  x1={x}
                  y1={0}
                  x2={x}
                  y2={500}
                  strokeDasharray={x === 500 ? "none" : "4 4"}
                  stroke={x === 500 ? "#593E0C" : "#3A2A08"}
                />
              ),
            )}
          </g>

          {/* Continentes e ilhas em projeção Equiretangular fiel */}
          <g
            fill="#2E2208"
            stroke="#C99738"
            strokeWidth="1.8"
            strokeLinejoin="round"
            opacity="0.92"
          >
            {WORLD_MAP_PATHS.map((land) => (
              <path key={land.id} d={land.d} />
            ))}
          </g>

          {/* Pontos clicáveis da lista mundial */}
          {WORLD_LOCATIONS.map((loc) => {
            const pt = latLngToSvg(loc.lat, loc.lng);
            const isSelected = loc.name === location.name;
            return (
              <g
                key={loc.name}
                onClick={() => {
                  if (disabled) return;
                  onClickSound(1.1);
                  onSelectLocation(loc);
                }}
                className={disabled ? "cursor-not-allowed" : "cursor-pointer"}
              >
                <title>{`${loc.name} (${loc.region})`}</title>
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isSelected ? 10 : loc.quirky ? 6.5 : 5}
                  fill={
                    isSelected
                      ? "#3DE0E6"
                      : loc.quirky
                        ? "#E0B65C"
                        : "#FFB000"
                  }
                  opacity={isSelected ? 1 : 0.72}
                />
              </g>
            );
          })}

          {/* Mira reticulada sobre o ponto selecionado */}
          <g pointerEvents="none">
            <line
              x1={activePoint.x}
              y1={0}
              x2={activePoint.x}
              y2={500}
              stroke="#3DE0E6"
              strokeWidth="1.5"
              strokeDasharray="6 5"
              opacity="0.7"
            />
            <line
              x1={0}
              y1={activePoint.y}
              x2={1000}
              y2={activePoint.y}
              stroke="#3DE0E6"
              strokeWidth="1.5"
              strokeDasharray="6 5"
              opacity="0.7"
            />
            <circle
              cx={activePoint.x}
              cy={activePoint.y}
              r={20}
              fill="none"
              stroke="#3DE0E6"
              strokeWidth="2.5"
            />
          </g>
        </svg>
      </div>

      {/* Visor Digital de Alvo Geográfico e Coordenadas (altura fixa h-[34px], substitui plaqueta metálica) */}
      <div
        className={`${styles.ledScreen} h-[34px] px-2.5 flex items-center justify-between gap-2 overflow-hidden shrink-0`}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <span
            className="w-2 h-2 rounded-full bg-[#3DE0E6] shadow-[0_0_6px_#3DE0E6] shrink-0"
            aria-hidden="true"
          />
          <span
            style={{ fontFamily: "var(--font-share-tech), monospace" }}
            className="text-xs font-bold text-[#FFB000] truncate uppercase"
          >
            {location.name}
          </span>
          <span
            style={{ fontFamily: "var(--font-share-tech), monospace" }}
            className="text-[10px] text-[#8A949E] truncate hidden sm:inline"
          >
            [{location.region}]
          </span>
        </div>

        <span
          style={{ fontFamily: "var(--font-share-tech), monospace" }}
          className="text-[11px] text-[#3DE0E6] tabular-nums shrink-0"
        >
          {latStr} · {lngStr}
        </span>
      </div>

      {/* Autocomplete local de cidades e locais curiosos */}
      <div className="relative shrink-0">
        <input
          type="text"
          disabled={disabled}
          value={query}
          onFocus={() => setOpenDropdown(true)}
          onBlur={() => setTimeout(() => setOpenDropdown(false), 180)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpenDropdown(true);
          }}
          placeholder="Buscar coordenada ou marco (ex: Atlântida, Cairo, Quintal da Vovó)..."
          aria-label="Pesquisar destino geográfico"
          className={`${styles.ledScreen} w-full h-8 px-2.5 text-xs font-mono text-[#E8DCC0] placeholder:text-[#8A949E]/60 focus:outline-none focus:border-[#FFB000]`}
        />

        {openDropdown && !disabled && filtered.length > 0 && (
          <ul
            role="listbox"
            className="absolute left-0 right-0 bottom-full mb-1 z-30 max-h-44 overflow-y-auto rounded-lg border border-[#B58B3C] bg-[#14171A] shadow-2xl divide-y divide-[#262B30]"
          >
            {filtered.map((loc) => (
              <li key={loc.name}>
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    onClickSound(1.12);
                    onSelectLocation(loc);
                    setQuery("");
                    setOpenDropdown(false);
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs font-mono hover:bg-[#262B30] flex items-center justify-between gap-2 text-[#E8DCC0]"
                >
                  <span className="truncate">
                    {loc.name}
                    {loc.quirky && (
                      <span className="ml-1.5 text-[10px] text-[#FFB000]">
                        [ANOMALIA]
                      </span>
                    )}
                  </span>
                  <span className="text-[10px] text-[#8A949E] shrink-0">
                    {loc.lat.toFixed(1)}°, {loc.lng.toFixed(1)}°
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
