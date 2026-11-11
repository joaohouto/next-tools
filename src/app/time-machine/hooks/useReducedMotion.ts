"use client";

import { useEffect, useState, useCallback } from "react";

const STORAGE_KEY = "tm-reduced-motion";
const NOTICE_KEY = "tm-photosensitivity-ack";

export function useReducedMotion() {
  const [systemReduced, setSystemReduced] = useState(false);
  const [userOverride, setUserOverride] = useState<boolean | null>(null);
  const [showPhotoNotice, setShowPhotoNotice] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setSystemReduced(mq.matches);
    const handler = (e: MediaQueryListEvent) => setSystemReduced(e.matches);
    mq.addEventListener("change", handler);

    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === "true") setUserOverride(true);
      else if (saved === "false") setUserOverride(false);

      const ack = window.localStorage.getItem(NOTICE_KEY);
      if (!ack) {
        setShowPhotoNotice(true);
      }
    } catch {
      // Ignora caso localStorage esteja indisponível
    }

    return () => mq.removeEventListener("change", handler);
  }, []);

  const setReducedMotion = useCallback((val: boolean) => {
    setUserOverride(val);
    try {
      window.localStorage.setItem(STORAGE_KEY, String(val));
    } catch {
      // Sem persistência essencial
    }
  }, []);

  const dismissPhotoNotice = useCallback((enableReduced = false) => {
    if (enableReduced) {
      setUserOverride(true);
      try {
        window.localStorage.setItem(STORAGE_KEY, "true");
      } catch {
        // Ignora
      }
    }
    setShowPhotoNotice(false);
    try {
      window.localStorage.setItem(NOTICE_KEY, "1");
    } catch {
      // Ignora
    }
  }, []);

  const reducedMotion = userOverride ?? systemReduced;

  return {
    reducedMotion,
    setReducedMotion,
    showPhotoNotice,
    dismissPhotoNotice,
  };
}
