"use client";

import { useEffect } from "react";
import { toast } from "sonner";

const UPDATE_CHECK_INTERVAL_MS = 30 * 60 * 1000;

export function PwaUpdater() {
  useEffect(() => {
    if (
      process.env.NODE_ENV !== "production" ||
      typeof window === "undefined" ||
      !("serviceWorker" in navigator)
    ) {
      return;
    }

    let isMounted = true;
    let refreshing = false;
    let registration: ServiceWorkerRegistration | undefined;

    const showUpdateToast = (waitingWorker: ServiceWorker) => {
      toast("Nova versão disponível", {
        id: "pwa-update",
        description: "Atualize para carregar as últimas melhorias.",
        duration: Infinity,
        action: {
          label: "Atualizar",
          onClick: () => {
            waitingWorker.postMessage({ type: "SKIP_WAITING" });
          },
        },
      });
    };

    const handleControllerChange = () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    };

    const checkForUpdates = () => {
      registration?.update().catch(() => {
        // Ignore transient network errors when offline
      });
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        checkForUpdates();
      }
    };

    navigator.serviceWorker.addEventListener(
      "controllerchange",
      handleControllerChange
    );

    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .then((reg) => {
        if (!isMounted) return;
        registration = reg;

        if (reg.waiting && navigator.serviceWorker.controller) {
          showUpdateToast(reg.waiting);
        }

        reg.addEventListener("updatefound", () => {
          const installingWorker = reg.installing;
          if (!installingWorker) return;

          installingWorker.addEventListener("statechange", () => {
            if (
              installingWorker.state === "installed" &&
              navigator.serviceWorker.controller
            ) {
              showUpdateToast(installingWorker);
            }
          });
        });
      })
      .catch(() => {
        // Ignore registration errors in unsupported environments
      });

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("focus", checkForUpdates);
    const intervalId = window.setInterval(
      checkForUpdates,
      UPDATE_CHECK_INTERVAL_MS
    );

    return () => {
      isMounted = false;
      navigator.serviceWorker.removeEventListener(
        "controllerchange",
        handleControllerChange
      );
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("focus", checkForUpdates);
      window.clearInterval(intervalId);
    };
  }, []);

  return null;
}
