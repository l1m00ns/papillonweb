"use client";

import { useId, useState, type PointerEvent } from "react";
import { cn } from "@/lib/utils";

interface SparklineProps {
  data: number[];
  /** Libellés (dates, jours…) affichés dans l'infobulle pour chaque point. */
  labels?: string[];
  height?: number;
  strokeWidth?: number;
  color?: string;
  className?: string;
  fill?: boolean;
  showLastDot?: boolean;
  minValue?: number;
  maxValue?: number;
  /** Unité affichée après la valeur (ex. « /20 »). */
  unit?: string;
  /** Style de l'infobulle : clair sur fond coloré, ou surface classique. */
  tone?: "auto" | "inverted";
  /** Arrondi des valeurs dans l'infobulle. */
  digits?: number;
}

const VIEW_W = 320;
const VIEW_H = 100;
const PAD_X = 8;
const PAD_TOP = 12;
const PAD_BOTTOM = 12;

function smoothPath(points: Array<[number, number]>): string {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0][0]} ${points[0][1]}`;
  let d = `M ${points[0][0]} ${points[0][1]}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p2[0]} ${p2[1]}`;
  }
  return d;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function formatNumber(value: number, digits: number): string {
  return new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

/**
 * Courbe de moyenne interactive : dégradé, curseur au survol (souris ou doigt),
 * point actif et infobulle avec la valeur et la date.
 */
export function Sparkline({
  data,
  labels,
  height = 96,
  strokeWidth = 2.5,
  color = "var(--primary)",
  className,
  fill = true,
  showLastDot = true,
  minValue,
  maxValue,
  unit = "",
  tone = "auto",
  digits = 2,
}: SparklineProps) {
  const gradientId = useId().replace(/:/g, "");
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const clean: Array<{ value: number; label?: string }> = [];
  data.forEach((value, index) => {
    if (Number.isFinite(value)) clean.push({ value, label: labels?.[index] });
  });

  if (clean.length === 0) {
    return <div className={cn("w-full rounded-xl bg-surface-2/60", className)} style={{ height }} aria-hidden />;
  }

  const values = clean.map((point) => point.value);
  const dataMin = minValue ?? Math.min(...values);
  const dataMax = maxValue ?? Math.max(...values);
  const span = dataMax - dataMin || 1;
  const lo = dataMin - span * 0.12;
  const hi = dataMax + span * 0.12;

  const points: Array<[number, number]> = clean.map((point, index) => {
    const x =
      clean.length === 1 ? VIEW_W / 2 : PAD_X + (index / (clean.length - 1)) * (VIEW_W - PAD_X * 2);
    const y = PAD_TOP + (1 - (point.value - lo) / (hi - lo)) * (VIEW_H - PAD_TOP - PAD_BOTTOM);
    return [Math.round(x * 100) / 100, Math.round(y * 100) / 100];
  });

  const line = smoothPath(points);
  const area = `${line} L ${points[points.length - 1][0]} ${VIEW_H} L ${points[0][0]} ${VIEW_H} Z`;
  const last = points[points.length - 1];
  const active = activeIndex !== null ? Math.min(clean.length - 1, Math.max(0, activeIndex)) : null;
  const activePoint = active !== null ? points[active] : null;
  const activeData = active !== null ? clean[active] : null;
  const activeXPct = activePoint ? (activePoint[0] / VIEW_W) * 100 : null;
  const activeYPct = activePoint ? (activePoint[1] / VIEW_H) * 100 : null;
  const lastXPct = (last[0] / VIEW_W) * 100;
  const lastYPct = (last[1] / VIEW_H) * 100;

  function pickIndex(event: PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = clamp((event.clientX - rect.left) / rect.width, 0, 1);
    const padRatio = PAD_X / VIEW_W;
    const usable = (ratio - padRatio) / (1 - padRatio * 2);
    const index = Math.round(clamp(usable, 0, 1) * (clean.length - 1));
    setActiveIndex(index);
  }

  const tooltipTransformX =
    activeXPct === null ? "-50%" : activeXPct < 18 ? "0%" : activeXPct > 82 ? "-100%" : "-50%";
  const tooltipBelow = activeYPct !== null && activeYPct < 34;

  return (
    <div
      className={cn("relative w-full touch-pan-y select-none", className)}
      style={{ height }}
      onPointerMove={pickIndex}
      onPointerDown={pickIndex}
      onPointerLeave={() => setActiveIndex(null)}
      onPointerCancel={() => setActiveIndex(null)}
      role="img"
      aria-label={`Courbe d'évolution : de ${formatNumber(values[0], digits)}${unit} à ${formatNumber(values[values.length - 1], digits)}${unit}. Survole la courbe pour voir chaque valeur.`}
    >
      <svg
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full overflow-visible"
        aria-hidden
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.34" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((ratio) => (
          <line
            key={ratio}
            x1={PAD_X}
            x2={VIEW_W - PAD_X}
            y1={PAD_TOP + ratio * (VIEW_H - PAD_TOP - PAD_BOTTOM)}
            y2={PAD_TOP + ratio * (VIEW_H - PAD_TOP - PAD_BOTTOM)}
            stroke={color}
            strokeOpacity="0.14"
            strokeWidth="1"
            strokeDasharray="3 5"
            vectorEffect="non-scaling-stroke"
          />
        ))}
        {fill && <path d={area} fill={`url(#${gradientId})`} />}
        <path
          d={line}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
        {activePoint && (
          <line
            x1={activePoint[0]}
            x2={activePoint[0]}
            y1={PAD_TOP - 6}
            y2={VIEW_H}
            stroke={color}
            strokeOpacity="0.45"
            strokeWidth="1"
            strokeDasharray="4 4"
            vectorEffect="non-scaling-stroke"
          />
        )}
      </svg>

      {/* Point final au repos */}
      {showLastDot && active === null && (
        <span
          aria-hidden
          className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface shadow-sm"
          style={{
            left: `${lastXPct}%`,
            top: `${lastYPct}%`,
            backgroundColor: color,
            borderColor: tone === "inverted" ? "rgba(15, 35, 30, 0.55)" : undefined,
          }}
        />
      )}

      {/* Point actif + infobulle */}
      {activePoint && activeData && activeXPct !== null && activeYPct !== null && (
        <>
          <span
            aria-hidden
            className="pointer-events-none absolute z-10 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 shadow-md"
            style={{
              left: `${activeXPct}%`,
              top: `${activeYPct}%`,
              backgroundColor: color,
              borderColor: tone === "inverted" ? "rgba(15, 35, 30, 0.7)" : "var(--surface)",
              boxShadow: `0 0 0 5px ${"color-mix(in oklab, " + color + " 24%, transparent)"}`,
            }}
          />
          <span
            className={cn(
              "pointer-events-none absolute z-20 flex flex-col gap-0.5 rounded-xl border px-2.5 py-1.5 text-left whitespace-nowrap shadow-lifted backdrop-blur-md",
              tone === "inverted"
                ? "border-white/40 bg-white/95 text-slate-900"
                : "border-border bg-surface/95 text-foreground",
            )}
            style={{
              left: `${clamp(activeXPct, 0, 100)}%`,
              top: tooltipBelow ? `calc(${activeYPct}% + 13px)` : `calc(${activeYPct}% - 13px)`,
              transform: `translate(${tooltipTransformX}, ${tooltipBelow ? "0%" : "-100%"})`,
            }}
          >
            <span className="text-[0.86rem] leading-none font-semibold tabular-nums">
              {formatNumber(activeData.value, digits)}
              <span className="ml-0.5 text-[0.68rem] font-medium opacity-60">{unit}</span>
            </span>
            {activeData.label && (
              <span
                className={cn(
                  "text-[0.66rem] leading-none font-medium",
                  tone === "inverted" ? "text-slate-600" : "text-muted",
                )}
              >
                {activeData.label}
              </span>
            )}
          </span>
        </>
      )}
    </div>
  );
}
