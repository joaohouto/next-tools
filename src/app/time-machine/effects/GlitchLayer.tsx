"use client";

import React from "react";

export function GlitchLayer({
  active,
  reducedMotion,
}: {
  active: boolean;
  reducedMotion: boolean;
}) {
  if (!active || reducedMotion) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-30 overflow-hidden"
      style={{
        background:
          "repeating-linear-gradient(0deg, rgba(0,0,0,0.22) 0px, rgba(0,0,0,0.22) 2px, transparent 2px, transparent 4px)",
        boxShadow: "inset 0 0 90px rgba(255, 59, 48, 0.28)",
      }}
    />
  );
}
