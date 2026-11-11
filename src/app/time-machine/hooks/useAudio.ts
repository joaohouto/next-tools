"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { type EndingId } from "../machine/endings";

const MUTE_STORAGE_KEY = "tm-audio-muted";

export function useAudio(energy: number, isActivePhase: boolean) {
  const [muted, setMuted] = useState(false);
  const ctxRef = useRef<AudioContext | null>(null);
  const humOscRef = useRef<OscillatorNode | null>(null);
  const humGainRef = useRef<GainNode | null>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(MUTE_STORAGE_KEY);
      if (saved === "true") setMuted(true);
    } catch {
      // Ignora erro de localStorage
    }
  }, []);

  const ensureContext = useCallback((): AudioContext | null => {
    if (muted || typeof window === "undefined") return null;
    if (!ctxRef.current) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      ctxRef.current = new AudioCtx();
    }
    if (ctxRef.current.state === "suspended") {
      ctxRef.current.resume().catch(() => {});
    }
    return ctxRef.current;
  }, [muted]);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(MUTE_STORAGE_KEY, String(next));
      } catch {
        // Ignora
      }
      if (next && humGainRef.current && ctxRef.current) {
        humGainRef.current.gain.setTargetAtTime(0, ctxRef.current.currentTime, 0.05);
      }
      return next;
    });
  }, []);

  // Zumbido contínuo proporcional ao energy
  useEffect(() => {
    const ctx = ctxRef.current;
    if (!ctx || muted) {
      if (humGainRef.current && ctx) {
        humGainRef.current.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
      }
      return;
    }

    if (isActivePhase && energy > 0.02) {
      if (!humOscRef.current) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sawtooth";
        osc.frequency.value = 55;
        gain.gain.value = 0.001;

        const filter = ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.value = 320;

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        osc.start();

        humOscRef.current = osc;
        humGainRef.current = gain;
      }

      const targetFreq = 52 + energy * 240;
      const targetGain = Math.min(0.14, 0.02 + energy * 0.11);
      humOscRef.current.frequency.setTargetAtTime(targetFreq, ctx.currentTime, 0.08);
      humGainRef.current?.gain.setTargetAtTime(targetGain, ctx.currentTime, 0.08);
    } else if (humGainRef.current) {
      humGainRef.current.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.12);
    }
  }, [energy, isActivePhase, muted]);

  useEffect(() => {
    return () => {
      try {
        humOscRef.current?.stop();
        ctxRef.current?.close();
      } catch {
        // Ignora
      }
    };
  }, []);

  const playClick = useCallback(
    (pitchFactor = 1) => {
      const ctx = ensureContext();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(520 * pitchFactor, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(140, ctx.currentTime + 0.035);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.035);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.04);
    },
    [ensureContext],
  );

  const playSwitch = useCallback(
    (on: boolean) => {
      const ctx = ensureContext();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(on ? 320 : 220, ctx.currentTime);
      osc.frequency.setValueAtTime(on ? 680 : 160, ctx.currentTime + 0.025);
      gain.gain.setValueAtTime(0.09, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.065);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.07);
    },
    [ensureContext],
  );

  const playLever = useCallback(() => {
    const ctx = ensureContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(110, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(48, ctx.currentTime + 0.18);
    gain.gain.setValueAtTime(0.16, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.22);
  }, [ensureContext]);

  const playEmergencyBuzzer = useCallback(() => {
    const ctx = ensureContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(95, ctx.currentTime);
    osc.frequency.setValueAtTime(82, ctx.currentTime + 0.08);
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.24);
  }, [ensureContext]);

  const playAlarm = useCallback(() => {
    const ctx = ensureContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "square";
    osc.frequency.setValueAtTime(740, ctx.currentTime);
    osc.frequency.setValueAtTime(520, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.28);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.3);
  }, [ensureContext]);

  const playEndingSound = useCallback(
    (endingId: EndingId) => {
      const ctx = ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;

      if (endingId === "explosion" || endingId === "cracks") {
        // Ruído branco + impacto grave
        const bufferSize = ctx.sampleRate * 0.65;
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.18));
        }
        const noise = ctx.createBufferSource();
        noise.buffer = buffer;

        const filter = ctx.createBiquadFilter();
        filter.type = endingId === "cracks" ? "bandpass" : "lowpass";
        filter.frequency.value = endingId === "cracks" ? 1800 : 420;

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.22, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        noise.start(now);
      } else if (endingId === "rewind") {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(160, now);
        osc.frequency.exponentialRampToValueAtTime(1480, now + 0.9);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 1);
      } else {
        // Descida gravitacional / derretimento / paradoxo
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = endingId === "paradox" ? "square" : "sine";
        osc.frequency.setValueAtTime(620, now);
        osc.frequency.exponentialRampToValueAtTime(42, now + 1.1);
        gain.gain.setValueAtTime(0.14, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 1.15);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 1.2);
      }
    },
    [ensureContext],
  );

  return {
    muted,
    toggleMute,
    playClick,
    playSwitch,
    playLever,
    playEmergencyBuzzer,
    playAlarm,
    playEndingSound,
  };
}
