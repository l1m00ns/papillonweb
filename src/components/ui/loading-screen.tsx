"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Logo } from "@/components/brand/logo";
import { AmbientBackdrop } from "@/components/ui/ambient-backdrop";
import { cn } from "@/lib/utils";

interface LoadingScreenProps {
  label?: string;
  duration?: number;
  onComplete?: () => void;
  className?: string;
}

const STEPS = [
  "Ouverture de ton espace local",
  "Application de ton thème et de tes couleurs",
  "Lecture de tes préférences enregistrées",
  "Préparation de ton tableau de bord",
];

const RING_RADIUS = 42;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

/** Écran de chargement : marque Papillon, motion posée et anneau de progression lumineux. */
export function LoadingScreen({ label, duration = 2200, onComplete, className }: LoadingScreenProps) {
  const reduceMotion = useReducedMotion();
  const [progress, setProgress] = useState(0);
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    let frame = 0;
    const start = performance.now();
    let last = -1;
    const tick = (now: number) => {
      const ratio = Math.min(1, (now - start) / duration);
      // Courbe douce : départ franc, arrivée posée, sans à-coup.
      const eased = ratio < 1 ? 1 - Math.pow(1 - ratio, 3.4) : 1;
      const value = Math.min(100, Math.round(eased * 100));
      if (value !== last) {
        last = value;
        setProgress(value);
        setStepIndex(Math.min(STEPS.length - 1, Math.floor(ratio * STEPS.length)));
      }
      if (ratio < 1) {
        frame = requestAnimationFrame(tick);
      } else {
        onComplete?.();
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [duration, onComplete]);

  const complete = progress >= 100;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label ?? "Chargement de PapillonWeb"}
      className={cn("loader-v2 relative flex min-h-dvh w-full items-center justify-center overflow-hidden px-5", className)}
    >
      <AmbientBackdrop preset="violet" className="absolute inset-0" />
      <div aria-hidden className="loader-v2-veil absolute inset-0" />

      <motion.div
        initial={reduceMotion ? false : { opacity: 0, y: 18, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 flex w-full max-w-[360px] flex-col items-center text-center"
      >
        <div className="flex flex-col items-center gap-1.5">
          <span className="loader-v2-kicker">Unofficial</span>
          <Logo className="h-11 w-auto text-[color:var(--loader-ink)] sm:h-13" />
        </div>

        <p className="loader-v2-label mt-5">{label ?? "PapillonWeb"}</p>

        <div className="loader-v2-ring-wrap mt-6" data-complete={complete}>
          <span aria-hidden className="loader-v2-ring-halo" />
          <span aria-hidden className="loader-v2-core" />
          <svg className="loader-v2-ring" viewBox="0 0 100 100" aria-hidden>
            <defs>
              <linearGradient id="loader-ring-grad" x1="8%" y1="4%" x2="92%" y2="96%">
                <stop offset="0%" stopColor="#6d28d9" />
                <stop offset="38%" stopColor="#a855f7" />
                <stop offset="70%" stopColor="#e879f9" />
                <stop offset="100%" stopColor="#38bdf8" />
              </linearGradient>
            </defs>
            <circle className="loader-v2-track" cx="50" cy="50" r={RING_RADIUS} />
            <motion.circle
              className="loader-v2-value"
              cx="50"
              cy="50"
              r={RING_RADIUS}
              stroke="url(#loader-ring-grad)"
              strokeDasharray={RING_CIRCUMFERENCE}
              initial={{ strokeDashoffset: RING_CIRCUMFERENCE }}
              animate={{ strokeDashoffset: RING_CIRCUMFERENCE * (1 - progress / 100) }}
              transition={{ duration: 0.26, ease: "linear" }}
            />
            {!reduceMotion && (
              <motion.circle
                className="loader-v2-comet"
                cx="50"
                cy="50"
                r={RING_RADIUS}
                stroke="url(#loader-ring-grad)"
                strokeDasharray="34 229.9"
                animate={{ rotate: 360 }}
                style={{ transformOrigin: "50% 50%" }}
                transition={{ repeat: Infinity, duration: 2.2, ease: "linear" }}
              />
            )}
          </svg>
          <div aria-hidden className="loader-v2-percent">
            <span className="tabular-nums">{progress}</span>
            <span className="loader-v2-percent-sign">%</span>
          </div>
        </div>

        <div className="loader-v2-caption" aria-live="polite">
          <AnimatePresence initial={false}>
            <motion.span
              key={stepIndex}
              className="absolute inset-x-0"
              initial={reduceMotion ? false : { opacity: 0, y: 6, filter: "blur(4px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={reduceMotion ? undefined : { opacity: 0, y: -6, filter: "blur(4px)" }}
              transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
            >
              {STEPS[stepIndex]}
            </motion.span>
          </AnimatePresence>
        </div>

        <p className="loader-v2-signature">PapillonWeb · préférences locales, sans compte</p>
      </motion.div>
    </div>
  );
}
