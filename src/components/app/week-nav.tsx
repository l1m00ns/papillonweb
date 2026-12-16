"use client";

import { Calendar, ChevronLeft, ChevronRight } from "@getpapillon/papicons";
import { cn, formatWeekRange, getISOWeekNumber, shiftWeek, weekKey } from "@/lib/utils";

interface WeekNavProps {
  weekStart: string;
  loading?: boolean;
  onNavigate: (week: string) => void;
  className?: string;
}

/** Sélecteur de semaine : capsule 3D, flèches tactiles et retour à aujourd'hui. */
export function WeekNav({ weekStart, loading = false, onNavigate, className }: WeekNavProps) {
  const currentWeek = weekKey();
  const isCurrent = weekStart === currentWeek;
  const weekNumber = getISOWeekNumber(weekStart);

  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      <div className="segmented-3d flex items-center gap-0.5 rounded-full p-1">
        <button
          type="button"
          onClick={() => onNavigate(shiftWeek(weekStart, -1))}
          disabled={loading}
          aria-label="Semaine précédente"
          className="icon-3d grid size-8 place-items-center rounded-full disabled:opacity-40"
        >
          <ChevronLeft aria-hidden className="size-4.5" />
        </button>
        <div className="flex items-center gap-2 px-2 text-[0.84rem] font-semibold tabular-nums">
          <span className="first-letter:uppercase">{formatWeekRange(weekStart)}</span>
          <span className="hidden rounded-full bg-primary-soft px-2 py-0.5 text-[0.68rem] font-semibold text-primary-ink md:inline-flex">
            Sem. {weekNumber}
          </span>
        </div>
        <button
          type="button"
          onClick={() => onNavigate(shiftWeek(weekStart, 1))}
          disabled={loading}
          aria-label="Semaine suivante"
          className="icon-3d grid size-8 place-items-center rounded-full disabled:opacity-40"
        >
          <ChevronRight aria-hidden className="size-4.5" />
        </button>
      </div>

      {!isCurrent && (
        <button
          type="button"
          onClick={() => onNavigate(currentWeek)}
          disabled={loading}
          className="btn-bloom-soft inline-flex h-11 items-center gap-1.5 rounded-full border border-border bg-surface px-4 text-[0.82rem] font-medium shadow-soft transition-colors hover:bg-surface-2 disabled:opacity-40"
        >
          <Calendar aria-hidden className="size-4 text-primary" />
          Aujourd&apos;hui
        </button>
      )}

      {loading && (
        <span
          className="size-5 animate-spin rounded-full border-2 border-primary/25 border-t-primary"
          aria-label="Chargement de la semaine"
        />
      )}
    </div>
  );
}
