"use client";

import React, { useEffect, useRef } from "react";
import localFont from "next/font/local";
import { motion, AnimatePresence } from "motion/react";

import tokens from "./styles/tokens.module.css";
import styles from "./styles/machine.module.css";

import { useReducedMotion } from "./hooks/useReducedMotion";
import { useMachine } from "./hooks/useMachine";
import { useAudio } from "./hooks/useAudio";
import { ENDINGS } from "./machine/endings";

import { Cabinet } from "./components/Cabinet";
import { DateDisplay } from "./components/DateDisplay";
import { DateControls } from "./components/DateControls";
import { LocationPanel } from "./components/LocationPanel";
import { MainLever } from "./components/MainLever";
import { ToggleSwitch } from "./components/ToggleSwitch";
import { EmergencyButton } from "./components/EmergencyButton";
import { LedStrip } from "./components/LedStrip";
import { StatusScreen } from "./components/StatusScreen";

import { PowerGauge } from "./components/gauges/PowerGauge";
import { SpeedGauge } from "./components/gauges/SpeedGauge";
import { TemporalCompass } from "./components/gauges/TemporalCompass";
import { Oscilloscope } from "./components/gauges/Oscilloscope";
import { FluxCapacitor } from "./components/gauges/FluxCapacitor";

import { ParticleCanvas } from "./effects/ParticleCanvas";
import { GlitchLayer } from "./effects/GlitchLayer";
import { CrackOverlay } from "./effects/CrackOverlay";
import { ExplosionShards } from "./effects/ExplosionShards";
import { BlackHole } from "./effects/BlackHole";
import { Paradox } from "./effects/Paradox";
import { Rewind } from "./effects/Rewind";
import { Melt } from "./effects/Melt";

import { ShareCard } from "./share/ShareCard";

const dseg7 = localFont({
  src: "../../../public/time-machine/fonts/dseg7-classic-bold.woff2",
  variable: "--font-dseg7",
  display: "swap",
});

const dseg14 = localFont({
  src: "../../../public/time-machine/fonts/dseg14-classic-bold.woff2",
  variable: "--font-dseg14",
  display: "swap",
});

export function TimeMachine() {
  const {
    reducedMotion,
    setReducedMotion,
    showPhotoNotice,
    dismissPhotoNotice,
  } = useReducedMotion();

  const {
    state,
    mounted,
    presentDate,
    criticalDisplayDate,
    easterEgg,
    canEngage,
    statusBanner,
    setDestination,
    setLocation,
    toggleCover,
    toggleSwitch,
    pullLever,
    pressEmergency,
    resetMachine,
  } = useMachine(reducedMotion);

  const isActivePhase =
    state.phase === "ARMED" ||
    state.phase === "CHARGING" ||
    state.phase === "CRITICAL";

  const {
    muted,
    toggleMute,
    playClick,
    playSwitch,
    playLever,
    playEmergencyBuzzer,
    playAlarm,
    playEndingSound,
  } = useAudio(state.energy, isActivePhase);

  const prevPhaseRef = useRef(state.phase);

  useEffect(() => {
    if (prevPhaseRef.current !== state.phase) {
      if (state.phase === "CRITICAL") {
        playAlarm();
      } else if (state.phase === "FAILURE" && state.activeEnding) {
        playEndingSound(state.activeEnding);
      }
      prevPhaseRef.current = state.phase;
    }
  }, [state.phase, state.activeEnding, playAlarm, playEndingSound]);

  const controlsDisabled = state.phase !== "READY";
  const leverLockedDown =
    state.phase === "ARMED" ||
    state.phase === "CHARGING" ||
    state.phase === "CRITICAL" ||
    state.phase === "FAILURE";

  const displayDestination =
    state.phase === "CRITICAL" ? criticalDisplayDate : state.destination;
  const displayPresent =
    state.phase === "CRITICAL" ? criticalDisplayDate : presentDate;

  const fontVars = `${dseg7.variable} ${dseg14.variable}`;

  const cabinetFailureMotion =
    !reducedMotion && state.phase === "FAILURE"
      ? state.activeEnding === "blackhole"
        ? { scale: 0.04, rotate: 520, filter: "blur(6px)" }
        : state.activeEnding === "melt"
          ? { scaleY: 1.38, y: 120, skewX: -4 }
          : state.activeEnding === "explosion"
            ? { scale: 1.04, opacity: 0.25 }
            : {}
      : {
          scale: 1,
          scaleY: 1,
          rotate: 0,
          y: 0,
          skewX: 0,
          opacity: 1,
          filter: "none",
        };

  return (
    <div
      className={`${tokens.tokens} ${styles.viewport} ${fontVars} relative w-full lg:h-dvh lg:overflow-hidden flex flex-col justify-center px-2 py-2 sm:px-4 sm:py-3 select-none`}
    >
      {/* Carregamento das fontes tipográficas temáticas no cliente */}
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700&family=Orbitron:wght@500;700;900&family=Share+Tech+Mono&family=Special+Elite&display=swap"
      />

      {/* Partículas em canvas (fumaça volumétrica e faíscas com rastro) */}
      <ParticleCanvas
        energy={
          state.phase === "AFTERMATH"
            ? 0.45
            : state.phase === "FAILURE"
              ? 1
              : state.energy
        }
        active={
          state.phase === "CHARGING" ||
          state.phase === "CRITICAL" ||
          state.phase === "FAILURE" ||
          state.phase === "AFTERMATH"
        }
        burst={state.phase === "FAILURE"}
        reducedMotion={reducedMotion}
      />

      {/* Scanlines e alerta cromático em CRITICAL */}
      <GlitchLayer
        active={state.phase === "CRITICAL"}
        reducedMotion={reducedMotion}
      />

      {/* Efeitos visuais específicos de cada final durante FAILURE */}
      {state.phase === "FAILURE" && state.activeEnding === "cracks" && (
        <CrackOverlay reducedMotion={reducedMotion} />
      )}
      {state.phase === "FAILURE" && state.activeEnding === "explosion" && (
        <ExplosionShards reducedMotion={reducedMotion} />
      )}
      {state.phase === "FAILURE" && state.activeEnding === "blackhole" && (
        <BlackHole reducedMotion={reducedMotion} />
      )}
      {state.phase === "FAILURE" && state.activeEnding === "paradox" && (
        <Paradox reducedMotion={reducedMotion} />
      )}
      {state.phase === "FAILURE" && state.activeEnding === "rewind" && (
        <Rewind reducedMotion={reducedMotion} />
      )}
      {state.phase === "FAILURE" && state.activeEnding === "melt" && (
        <Melt reducedMotion={reducedMotion} />
      )}
      {state.phase === "FAILURE" && state.activeEnding === "almost1955" && (
        <>
          <CrackOverlay reducedMotion={reducedMotion} />
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-[#3DE0E6]/20"
          >
            <div
              style={{ fontFamily: "var(--font-orbitron), sans-serif" }}
              className="px-6 py-4 rounded-xl bg-[#090806]/95 border-2 border-[#3DE0E6] text-[#3DE0E6] text-lg sm:text-2xl font-black tracking-widest uppercase shadow-[0_0_40px_#3DE0E6] text-center"
            >
              ⚡ 1,21 GIGAWATTS NA TORRE DO RELÓGIO! ⚡
            </div>
          </div>
        </>
      )}

      {/* Modal de aviso de fotossensibilidade (primeira visita) */}
      <AnimatePresence>
        {showPhotoNotice && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="photo-notice-title"
          >
            <div
              className={`${styles.cabinetFrame} max-w-md w-full p-5 sm:p-6 flex flex-col gap-4`}
            >
              <div className="flex items-center justify-between border-b border-[#B58B3C]/40 pb-2">
                <h2
                  id="photo-notice-title"
                  style={{ fontFamily: "var(--font-orbitron), sans-serif" }}
                  className="text-sm sm:text-base font-bold tracking-wider text-[#FFB000] uppercase"
                >
                  AVISO TÉCNICO DE OPERAÇÃO
                </h2>
                <span
                  style={{ fontFamily: "var(--font-share-tech), monospace" }}
                  className="text-[11px] text-[#8A949E]"
                >
                  NORMA TEMPORAL 88-B
                </span>
              </div>

              <p
                style={{ fontFamily: "var(--font-share-tech), monospace" }}
                className="text-xs sm:text-sm text-[#E8DCC0] leading-relaxed"
              >
                Este console experimental contém luzes intermitentes, tremores de
                tela e efeitos visuais intensos durante a ignição temporal. Você
                pode operar com os efeitos completos ou ativar o modo de
                movimento reduzido.
              </p>

              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    playClick(0.9);
                    dismissPhotoNotice(true);
                  }}
                  style={{ fontFamily: "var(--font-orbitron), sans-serif" }}
                  className="px-4 py-2 rounded border border-[#3DE0E6] bg-[#3DE0E6]/15 text-[#3DE0E6] text-xs font-bold tracking-wider uppercase hover:bg-[#3DE0E6]/25 cursor-pointer"
                >
                  Reduzir efeitos
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playClick(1.1);
                    dismissPhotoNotice(false);
                  }}
                  style={{ fontFamily: "var(--font-orbitron), sans-serif" }}
                  className="px-4 py-2 rounded border border-[#FFB000] bg-[#FFB000] text-[#14171A] text-xs font-bold tracking-wider uppercase hover:bg-[#E0B65C] cursor-pointer"
                >
                  Entendi
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Gabinete Principal da Máquina do Tempo */}
      <motion.div
        animate={cabinetFailureMotion}
        transition={{ duration: reducedMotion ? 0.2 : 1.6, ease: "easeInOut" }}
        className="w-full"
      >
        <Cabinet
          phase={state.phase}
          reducedMotion={reducedMotion}
          onToggleReducedMotion={() => {
            playClick(1);
            setReducedMotion(!reducedMotion);
          }}
          muted={muted}
          onToggleMute={toggleMute}
        >
          {/* Console de 12 colunas balanceado para caber 100% no viewport desktop sem scroll */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
            {/* COLUNA ESQUERDA (4 colunas): 3 Displays de 7 Segmentos + Calibração de Destino */}
            <div className="lg:col-span-4 flex flex-col justify-between gap-2">
              <DateDisplay
                label="DESTINO TEMPORAL"
                sublabel="ALVO"
                date={displayDestination}
                accentColor="amber"
                mounted={true}
              />
              <DateDisplay
                label="TEMPO PRESENTE"
                sublabel="SINCRONIZADO"
                date={displayPresent}
                accentColor="green"
                mounted={mounted}
              />
              <DateDisplay
                label="ÚLTIMA PARTIDA"
                sublabel="HISTÓRICO"
                date={state.lastDeparted}
                accentColor="cyan"
                mounted={true}
              />

              <DateControls
                destination={state.destination}
                disabled={controlsDisabled}
                dateWarning={state.dateWarning}
                onChange={setDestination}
                onClickSound={playClick}
              />
            </div>

            {/* COLUNA CENTRAL (5 colunas): Visor Central VFD (altura fixa) + Barra de LEDs + 4 Mostradores + Mapa-Múndi */}
            <div className="lg:col-span-5 flex flex-col justify-between gap-2">
              <StatusScreen
                phase={state.phase}
                energy={state.energy}
                dateWarning={state.dateWarning}
                statusBanner={statusBanner}
                emergencyMessage={state.emergencyMessage}
                easterEggMessage={easterEgg?.message ?? null}
              />

              <LedStrip energy={state.energy} phase={state.phase} />

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <PowerGauge energy={state.energy} />
                <SpeedGauge energy={state.energy} />
                <TemporalCompass energy={state.energy} />
                <Oscilloscope
                  energy={state.energy}
                  reducedMotion={reducedMotion}
                />
              </div>

              <LocationPanel
                location={state.location}
                disabled={controlsDisabled}
                onSelectLocation={setLocation}
                onClickSound={playClick}
              />
            </div>

            {/* COLUNA DIREITA (3 colunas): Capacitor de Fluxo + 2 Chaves com Tampa + Alavanca ENGAGE + Botão de Emergência */}
            <div className="lg:col-span-3 flex flex-col justify-between gap-2">
              <FluxCapacitor
                energy={state.energy}
                reducedMotion={reducedMotion}
              />

              <div className="grid grid-cols-2 gap-2">
                <ToggleSwitch
                  label="CAPACITOR"
                  coverOpen={state.switches.capacitor.coverOpen}
                  active={state.switches.capacitor.active}
                  disabled={controlsDisabled}
                  onToggleCover={() => {
                    playClick(0.85);
                    toggleCover("capacitor");
                  }}
                  onToggleSwitch={() => {
                    playSwitch(!state.switches.capacitor.active);
                    toggleSwitch("capacitor");
                  }}
                />
                <ToggleSwitch
                  label="NÚCLEO"
                  coverOpen={state.switches.core.coverOpen}
                  active={state.switches.core.active}
                  disabled={controlsDisabled}
                  onToggleCover={() => {
                    playClick(0.85);
                    toggleCover("core");
                  }}
                  onToggleSwitch={() => {
                    playSwitch(!state.switches.core.active);
                    toggleSwitch("core");
                  }}
                />
              </div>

              <MainLever
                lockedDown={leverLockedDown}
                canEngage={canEngage}
                onAttemptEngage={pullLever}
                onLeverSound={playLever}
              />

              <EmergencyButton
                message={state.emergencyMessage}
                onPress={pressEmergency}
                onSound={playEmergencyBuzzer}
              />
            </div>
          </div>
        </Cabinet>
      </motion.div>

      {/* OVERLAY PÓS-EXPLOSÃO (AFTERMATH) */}
      <AnimatePresence>
        {state.phase === "AFTERMATH" && state.activeEnding && (
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.35 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="aftermath-title"
          >
            <div
              className={`${styles.cabinetFrame} max-w-xl w-full p-5 sm:p-7 flex flex-col gap-4 border-2 border-[#B58B3C]`}
              style={{
                backgroundImage:
                  "url('/time-machine/textures/rusted-metal.svg'), linear-gradient(135deg, #262B30 0%, #14171A 100%)",
                backgroundSize: "cover",
              }}
            >
              <div className="flex items-center justify-between border-b border-[#B58B3C]/50 pb-3">
                <div className="flex flex-col">
                  <span
                    style={{ fontFamily: "var(--font-share-tech), monospace" }}
                    className="text-xs tracking-widest text-[#FF3B30] uppercase"
                  >
                    ● FALHA CRÍTICA REGISTRADA ÀS {state.failedAtTime}
                  </span>
                  <h2
                    id="aftermath-title"
                    style={{ fontFamily: "var(--font-orbitron), sans-serif" }}
                    className="text-lg sm:text-xl font-black tracking-wider text-[#FFB000] uppercase mt-0.5"
                  >
                    {ENDINGS[state.activeEnding].title}
                  </h2>
                </div>

                <span
                  className={`${styles.brassPlaque} px-2.5 py-1 rounded text-[10px] font-bold uppercase tracking-widest`}
                  style={{ fontFamily: "var(--font-cinzel), serif" }}
                >
                  LAUDO #{state.destination.year}
                </span>
              </div>

              {/* Visor digital com a mensagem de humor seco */}
              <div
                className={`${styles.ledScreen} p-4 sm:p-5 border border-[#B58B3C]/60`}
              >
                <p
                  style={{ fontFamily: "var(--font-special-elite), monospace" }}
                  className="text-base sm:text-lg text-[#E8DCC0] leading-relaxed"
                >
                  “{state.aftermathMessage}”
                </p>
                <div
                  style={{ fontFamily: "var(--font-share-tech), monospace" }}
                  className="mt-3 pt-2.5 border-t border-[#3A424A] flex flex-wrap items-center justify-between gap-2 text-xs text-[#8A949E]"
                >
                  <span>
                    DESTINO TENTADO:{" "}
                    <strong className="text-[#FFB000]">
                      {String(state.destination.day).padStart(2, "0")}/
                      {String(state.destination.month).padStart(2, "0")}/
                      {String(state.destination.year).padStart(4, "0")}
                    </strong>
                  </span>
                  <span>
                    LOCAL:{" "}
                    <strong className="text-[#3DE0E6]">
                      {state.location.name}
                    </strong>
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    playClick(1.15);
                    resetMachine();
                  }}
                  style={{ fontFamily: "var(--font-orbitron), sans-serif" }}
                  className="px-5 py-3 rounded border-2 border-[#4ADE80] bg-[#4ADE80]/15 hover:bg-[#4ADE80]/25 text-[#4ADE80] font-bold tracking-wider uppercase text-xs sm:text-sm transition-colors cursor-pointer"
                >
                  ↻ TENTAR DE NOVO
                </button>

                <ShareCard
                  destination={state.destination}
                  location={state.location}
                  endingId={state.activeEnding}
                  message={state.aftermathMessage}
                  failedAtTime={state.failedAtTime}
                  onSoundClick={() => playClick(1)}
                />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
