"use client";

import { useEffect } from "react";
import { LevelDisplay } from "./level-display";

export default function LevelPage() {
  useEffect(() => {
    let wakeLock: WakeLockSentinel | null = null;

    const acquire = async () => {
      try {
        if ("wakeLock" in navigator)
          wakeLock = await navigator.wakeLock.request("screen");
      } catch {
        /* silent */
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === "visible") acquire();
    };

    acquire();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      wakeLock?.release().catch(() => {});
    };
  }, []);

  return (
    <main className="relative h-dvh w-full overflow-hidden select-none touch-none bg-[#07080A] text-white flex flex-col items-center justify-between">
      <LevelDisplay />
    </main>
  );
}
