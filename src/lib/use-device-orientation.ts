import { useState, useEffect, useCallback, useRef } from "react";

declare global {
  interface Window {
    DeviceOrientationEvent: typeof DeviceOrientationEvent & {
      requestPermission?: () => Promise<"granted" | "denied">;
    };
  }
}

export interface DeviceOrientation {
  alpha: number | null; // Rotação em torno do eixo Z (bússola)
  beta: number | null; // Inclinação em torno do eixo X (frente/trás)
  gamma: number | null; // Inclinação em torno do eixo Y (esquerda/direita)
}

interface UseDeviceOrientationResult {
  orientation: DeviceOrientation | null;
  isSupported: boolean;
  isStarted: boolean;
  hasPermission: boolean;
  needsPermissionGesture: boolean;
  error: Error | null;
  requestAccess: () => Promise<void>;
}

export function useDeviceOrientation(): UseDeviceOrientationResult {
  const [orientation, setOrientation] = useState<DeviceOrientation | null>(
    null,
  );
  const [isSupported, setIsSupported] = useState(false);
  const [isStarted, setIsStarted] = useState(false);
  const [hasPermission, setHasPermission] = useState(false);
  const [needsPermissionGesture, setNeedsPermissionGesture] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const smoothRef = useRef<{ alpha: number; beta: number; gamma: number } | null>(
    null,
  );

  const requestAccess = useCallback(async () => {
    setError(null);

    if (typeof window === "undefined") {
      setError(
        new Error("Window object not available (client-side context needed)."),
      );
      return;
    }

    if (
      typeof window.DeviceOrientationEvent !== "undefined" &&
      typeof window.DeviceOrientationEvent.requestPermission === "function"
    ) {
      try {
        const permissionState =
          await window.DeviceOrientationEvent.requestPermission();
        if (permissionState === "granted") {
          setHasPermission(true);
          setNeedsPermissionGesture(false);
        } else {
          setHasPermission(false);
          setError(
            new Error("Permission to access device orientation denied."),
          );
        }
      } catch (err) {
        setHasPermission(false);
        setError(err instanceof Error ? err : new Error(String(err)));
      }
    } else {
      setHasPermission(true);
      setNeedsPermissionGesture(false);
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const isSecure =
      window.location.protocol === "https:" ||
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1";

    if (!isSecure) {
      setIsSupported(false);
      setError(new Error("HTTPS required"));
      return;
    }

    if (typeof window.DeviceOrientationEvent === "undefined") {
      setIsSupported(false);
      setError(new Error("Device Orientation API not supported."));
      return;
    }

    setIsSupported(true);

    // iOS 13+ exige que requestPermission seja invocado dentro de um clique do usuário
    if (typeof window.DeviceOrientationEvent.requestPermission === "function") {
      if (!hasPermission) {
        setNeedsPermissionGesture(true);
      }
    } else if (!hasPermission) {
      setHasPermission(true);
    }
  }, [hasPermission]);

  useEffect(() => {
    if (!isSupported || !hasPermission) return;

    const handleDeviceOrientation = (event: DeviceOrientationEvent) => {
      if (event.beta === null && event.gamma === null) return;

      const rawAlpha = event.alpha ?? 0;
      const rawBeta = event.beta ?? 0;
      const rawGamma = event.gamma ?? 0;

      // Filtro passa-baixa (LERP) para movimento fluido estilo iOS sem ruído de alta frequência
      const factor = 0.28;
      if (!smoothRef.current) {
        smoothRef.current = {
          alpha: rawAlpha,
          beta: rawBeta,
          gamma: rawGamma,
        };
      } else {
        smoothRef.current = {
          alpha:
            smoothRef.current.alpha +
            (rawAlpha - smoothRef.current.alpha) * factor,
          beta:
            smoothRef.current.beta +
            (rawBeta - smoothRef.current.beta) * factor,
          gamma:
            smoothRef.current.gamma +
            (rawGamma - smoothRef.current.gamma) * factor,
        };
      }

      setOrientation({
        alpha: smoothRef.current.alpha,
        beta: smoothRef.current.beta,
        gamma: smoothRef.current.gamma,
      });
      setIsStarted(true);
      setError(null);
    };

    window.addEventListener("deviceorientation", handleDeviceOrientation, true);
    return () => {
      window.removeEventListener(
        "deviceorientation",
        handleDeviceOrientation,
        true,
      );
    };
  }, [isSupported, hasPermission]);

  return {
    orientation,
    isSupported,
    isStarted,
    hasPermission,
    needsPermissionGesture,
    error,
    requestAccess,
  };
}
