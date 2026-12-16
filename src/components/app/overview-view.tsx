"use client";

import { useState } from "react";
import Link from "next/link";
import NumberFlow from "@number-flow/react";
import { toast } from "sonner";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Calendar,
  Check,
  Clock,
  Cross,
  DotsHorizontal,
  Grades,
  Grid,
  MapPin,
  Newspaper,
  Palette,
  Plus,
  Sparkles,
  Tasks,
  Trending,
  User,
} from "@getpapillon/papicons";
import { CustomizeDialog } from "@/components/app/customize-dialog";
import { AgendaWidget, MemosWidget, RemindersWidget } from "@/components/app/widgets";
import { PageHeader } from "@/components/app/page-header";
import { EmptyState } from "@/components/app/empty-state";
import { Sparkline } from "@/components/ui/sparkline";
import { buttonClassName } from "@/components/ui/button";
import { useToggleHomework } from "@/hooks/use-toggle-homework";
import {
  WIDGETS,
  WIDGET_SPAN_OPTIONS,
  widgetSpanClass,
  type WidgetId,
  type WidgetSpan,
} from "@/lib/customization";
import { getSubjectMeta, hexToRgba } from "@/lib/subjects";
import {
  COURSE_STATUS_LABEL,
  coursesForDay,
  formatDecimal,
  formatDueLabel,
  formatSigned,
  getAverageHistory,
  getNextCourse,
  getPeriodById,
  isCourseNow,
  isCoursePast,
  scoreTone,
  sortHomework,
  subjectWeightedAverage,
  TONE_BADGE,
  TONE_BAR,
  TONE_TEXT,
} from "@/lib/stats";
import { cn, formatLongDate, formatShortDate, formatTime, relativeDayLabel, relativeShortDate, stripHtml } from "@/lib/utils";
import type { ComponentType } from "react";
import type { Course, Grade, Homework, SchoolData } from "@/lib/types";
import { useAppStore } from "@/stores/use-app-store";
import { useCustomizationStore } from "@/stores/use-customization-store";

export function OverviewView() {
  const data = useAppStore((state) => state.data);
  const activePeriodId = useAppStore((state) => state.activePeriodId);
  if (!data) return null;
  return <OverviewContent data={data} activePeriodId={activePeriodId} />;
}

function OverviewContent({ data, activePeriodId }: { data: SchoolData; activePeriodId: string | null }) {
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [draggedId, setDraggedId] = useState<WidgetId | null>(null);
  const [overId, setOverId] = useState<WidgetId | null>(null);
  const now = new Date();
  const hour = now.getHours();
  const greeting = hour >= 18 ? "Bonsoir" : hour >= 5 ? "Bonjour" : "Bonne nuit";
  const profile = useCustomizationStore((state) => state.profile);
  const widgets = useCustomizationStore((state) => state.widgets);
  const widgetSpans = useCustomizationStore((state) => state.widgetSpans);
  const layoutMode = useCustomizationStore((state) => state.layoutMode);
  const reorderWidgets = useCustomizationStore((state) => state.reorderWidgets);
  const setWidgetSpan = useCustomizationStore((state) => state.setWidgetSpan);
  const toggleWidget = useCustomizationStore((state) => state.toggleWidget);
  const moveWidget = useCustomizationStore((state) => state.moveWidget);
  const resetWidgets = useCustomizationStore((state) => state.resetWidgets);
  const displayName = profile.displayName.trim();

  function spanOf(id: WidgetId): WidgetSpan {
    return widgetSpans[id] ?? WIDGETS.find((widget) => widget.id === id)?.span ?? 6;
  }

  function handleDrop(target: WidgetId, source?: WidgetId | null) {
    const from = source ?? draggedId;
    if (from && from !== target) reorderWidgets(from, target);
    setDraggedId(null);
    setOverId(null);
  }

  const renderWidget = (id: WidgetId) => {
    switch (id) {
      case "average":
        return <AverageCard data={data} periodId={activePeriodId} className="h-full" />;
      case "next-course":
        return <NextCourseCard courses={data.timetable} className="h-full" />;
      case "today":
        return <TodayCard courses={data.timetable} className="h-full" />;
      case "homework":
        return <HomeworkCard homework={data.homework} className="h-full" />;
      case "recent-grades":
        return <RecentGradesCard data={data} periodId={activePeriodId} className="h-full" />;
      case "subjects":
        return <SubjectsCard data={data} periodId={activePeriodId} className="h-full" />;
      case "news":
        return <NewsCard data={data} className="h-full" />;
      case "memos":
        return <MemosWidget className="h-full" />;
      case "reminders":
        return <RemindersWidget className="h-full" />;
      case "agenda":
        return <AgendaWidget className="h-full" />;
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Vue d'ensemble"
        title={displayName ? `${greeting}, ${displayName}` : greeting}
        description={
          <>
            <span className="first-letter:uppercase">{formatLongDate(now)}</span>
            {profile.status.trim() ? ` · ${profile.status.trim()}` : ""}
            {data.demo ? " · compte de démonstration" : ""}
          </>
        }
        actions={
          <>
            <button
              type="button"
              onClick={() => setEditMode((value) => !value)}
              aria-pressed={editMode}
              className={buttonClassName(editMode ? "primary" : "secondary", "sm")}
            >
              {editMode ? <Check aria-hidden className="size-4" /> : <Grid aria-hidden className="size-4" />}
              {editMode ? "Terminer" : "Modifier l'accueil"}
            </button>
            <button type="button" onClick={() => setCustomizeOpen(true)} className={buttonClassName("secondary", "sm")}>
              <Palette aria-hidden className="size-4" />
              Personnaliser
            </button>
            <Link href="/app/devoirs" className={buttonClassName("primary", "sm")}>
              <Tasks aria-hidden className="size-4" />
              Mes devoirs
            </Link>
          </>
        }
      />

      {editMode && (
        <section className="mb-7 flex flex-col gap-4 rounded-[1.75rem] border border-primary/25 bg-primary-soft/35 p-4 shadow-soft sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary text-on-primary shadow-soft">
                <Grid aria-hidden className="size-5" />
              </span>
              <div>
                <p className="text-[0.95rem] font-semibold tracking-tight">Mode édition de l&apos;accueil</p>
                <p className="mt-0.5 max-w-xl text-[0.8rem]/relaxed text-muted">
                  Glisse les widgets ou les tuiles de la grille rapide pour les déplacer, change leur taille (S, M, L,
                  XL), masque-les ou ajoute-les. Tout est enregistré automatiquement.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  resetWidgets();
                  toast.success("Accueil réinitialisé", { description: "Ordre, tailles et widgets par défaut restaurés." });
                }}
                className="inline-flex h-9 items-center rounded-full px-3 text-[0.8rem] font-medium text-muted transition-colors hover:bg-surface hover:text-foreground"
              >
                Réinitialiser
              </button>
              <button type="button" onClick={() => setEditMode(false)} className={buttonClassName("primary", "sm")}>
                <Check aria-hidden className="size-4" />
                Terminé
              </button>
            </div>
          </div>
          <QuickGrid
            widgets={widgets}
            widgetSpans={widgetSpans}
            draggedId={draggedId}
            overId={overId}
            onDragStart={setDraggedId}
            onDragEnd={() => {
              setDraggedId(null);
              setOverId(null);
            }}
            onDragOver={setOverId}
            onDrop={(target, source) => handleDrop(target, source)}
            onAdd={(id) => toggleWidget(id)}
          />
        </section>
      )}

      <div
        className={cn(
          "grid grid-cols-1 gap-4 lg:gap-5",
          layoutMode === "grid" ? "lg:grid-cols-12" : "lg:grid-cols-1",
          editMode && "gap-y-8 lg:gap-y-9",
        )}
      >
        {widgets.map((id) => {
          const isOver = overId === id && draggedId !== id;
          return (
            <div
              key={id}
              onDragOver={(event) => {
                if (!draggedId && !Array.from(event.dataTransfer.types).includes("text/plain")) return;
                event.preventDefault();
                setOverId(id);
              }}
              onDragLeave={() => setOverId((current) => (current === id ? null : current))}
              onDrop={(event) => {
                event.preventDefault();
                const source = event.dataTransfer.getData("text/plain") as WidgetId;
                handleDrop(id, source || draggedId);
              }}
              className={cn(
                "relative min-w-0 transition-all duration-200",
                layoutMode === "grid" && widgetSpanClass(id, widgetSpans),
                editMode && "rounded-[1.75rem]",
                isOver && "scale-[1.01] rounded-[1.75rem] ring-2 ring-primary/60 ring-offset-4 ring-offset-background",
                draggedId === id && "opacity-40",
              )}
            >
              {editMode && (
                <div className="absolute -top-4 left-1/2 z-30 flex -translate-x-1/2 items-center gap-0.5 rounded-full border border-border bg-surface/95 px-1.5 py-1 shadow-lifted backdrop-blur-xl">
                  <button
                    type="button"
                    draggable
                    onDragStart={(event) => {
                      setDraggedId(id);
                      event.dataTransfer.effectAllowed = "move";
                      event.dataTransfer.setData("text/plain", id);
                    }}
                    onDragEnd={() => {
                      setDraggedId(null);
                      setOverId(null);
                    }}
                    aria-label={`Glisser ${WIDGETS.find((widget) => widget.id === id)?.label ?? id} pour le déplacer`}
                    title="Glisser pour déplacer"
                    className="grid size-7 cursor-grab place-items-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-foreground active:cursor-grabbing"
                  >
                    <DotsHorizontal aria-hidden className="size-4" />
                  </button>
                  <span className="mx-0.5 h-4 w-px bg-border" aria-hidden />
                  {WIDGET_SPAN_OPTIONS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      title={option.hint}
                      aria-label={`${option.hint} pour ${WIDGETS.find((widget) => widget.id === id)?.label ?? id}`}
                      aria-pressed={spanOf(id) === option.value}
                      onClick={() => setWidgetSpan(id, option.value)}
                      className={cn(
                        "h-6 min-w-6 rounded-full px-1.5 text-[0.62rem] font-semibold transition-colors",
                        spanOf(id) === option.value
                          ? "bg-primary text-on-primary"
                          : "text-muted hover:bg-surface-2 hover:text-foreground",
                      )}
                    >
                      {option.label}
                    </button>
                  ))}
                  <span className="mx-0.5 h-4 w-px bg-border" aria-hidden />
                  <button
                    type="button"
                    onClick={() => moveWidget(id, -1)}
                    disabled={widgets.indexOf(id) === 0}
                    aria-label="Monter le widget"
                    className="grid size-7 place-items-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-foreground disabled:opacity-30"
                  >
                    <ArrowUp aria-hidden className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveWidget(id, 1)}
                    disabled={widgets.indexOf(id) === widgets.length - 1}
                    aria-label="Descendre le widget"
                    className="grid size-7 place-items-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-foreground disabled:opacity-30"
                  >
                    <ArrowDown aria-hidden className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleWidget(id)}
                    disabled={widgets.length <= 1}
                    aria-label="Masquer le widget"
                    title={widgets.length <= 1 ? "Garde au moins un widget" : "Masquer"}
                    className="grid size-7 place-items-center rounded-full text-muted transition-colors hover:bg-rose-500/10 hover:text-rose-600 disabled:opacity-30 dark:hover:text-rose-300"
                  >
                    <Cross aria-hidden className="size-3.5" />
                  </button>
                </div>
              )}
              {renderWidget(id)}
            </div>
          );
        })}
      </div>

      <CustomizeDialog
        open={customizeOpen}
        onOpenChange={setCustomizeOpen}
        onEditHome={() => {
          setCustomizeOpen(false);
          setEditMode(true);
        }}
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                              Grille rapide                                 */
/* -------------------------------------------------------------------------- */

function QuickGrid({
  widgets,
  widgetSpans,
  draggedId,
  overId,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDrop,
  onAdd,
}: {
  widgets: WidgetId[];
  widgetSpans: Partial<Record<WidgetId, WidgetSpan>>;
  draggedId: WidgetId | null;
  overId: WidgetId | null;
  onDragStart: (id: WidgetId) => void;
  onDragEnd: () => void;
  onDragOver: (id: WidgetId) => void;
  onDrop: (id: WidgetId, source?: WidgetId | null) => void;
  onAdd: (id: WidgetId) => void;
}) {
  const hidden = WIDGETS.filter((widget) => !widgets.includes(widget.id));
  return (
    <div className="rounded-2xl border border-border bg-surface/70 p-3 backdrop-blur-sm">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-0.5">
        <p className="text-[0.68rem] font-semibold tracking-[0.12em] text-muted uppercase">Grille rapide · 12 colonnes</p>
        <span className="text-[0.7rem] text-muted">Glisse une tuile sur une autre pour changer l&apos;ordre</span>
      </div>
      <div className="grid grid-cols-12 gap-1.5">
        {widgets.map((id) => {
          const def = WIDGETS.find((widget) => widget.id === id);
          const span = widgetSpans[id] ?? def?.span ?? 6;
          const isOver = overId === id && draggedId !== id;
          return (
            <button
              key={id}
              type="button"
              draggable
              onDragStart={(event) => {
                onDragStart(id);
                event.dataTransfer.effectAllowed = "move";
                event.dataTransfer.setData("text/plain", id);
              }}
              onDragEnd={onDragEnd}
              onDragOver={(event) => {
                if (!draggedId && !Array.from(event.dataTransfer.types).includes("text/plain")) return;
                event.preventDefault();
                onDragOver(id);
              }}
              onDrop={(event) => {
                event.preventDefault();
                const source = event.dataTransfer.getData("text/plain") as WidgetId;
                onDrop(id, source || draggedId);
              }}
              title={`${def?.label ?? id} · ${span}/12 colonnes`}
              style={{ gridColumn: `span ${span} / span ${span}` }}
              className={cn(
                "flex h-10 min-w-0 cursor-grab items-center justify-center gap-1.5 rounded-xl border px-2 text-[0.68rem] font-semibold transition-all duration-150 active:cursor-grabbing",
                isOver
                  ? "border-primary bg-primary-soft text-primary-ink shadow-soft"
                  : "border-border bg-surface text-muted hover:border-primary/40 hover:text-foreground",
                draggedId === id && "opacity-40",
              )}
            >
              <span className="truncate">{def?.label ?? id}</span>
              <span className="shrink-0 rounded-full bg-surface-2 px-1.5 py-0.5 text-[0.56rem] font-medium text-muted tabular-nums">
                {span}
              </span>
            </button>
          );
        })}
      </div>
      {hidden.length > 0 && (
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-border/70 pt-2.5">
          <span className="text-[0.68rem] font-medium text-muted">Ajouter :</span>
          {hidden.map((widget) => (
            <button
              key={widget.id}
              type="button"
              onClick={() => onAdd(widget.id)}
              className="inline-flex items-center gap-1 rounded-lg border border-dashed border-border bg-surface px-2 py-1 text-[0.7rem] font-medium text-muted transition-colors hover:border-primary/40 hover:text-foreground"
            >
              <Plus aria-hidden className="size-3 text-primary" />
              {widget.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                              Moyenne générale                              */
/* -------------------------------------------------------------------------- */

function AverageCard({
  data,
  periodId,
  className,
}: {
  data: SchoolData;
  periodId: string | null;
  className?: string;
}) {
  const period = getPeriodById(data, periodId);
  const average = period?.average ?? null;
  const classAverage = period?.classAverage ?? null;
  const delta = average !== null && classAverage !== null ? average - classAverage : null;
  const historyPoints = getAverageHistory(data, period);
  const chartPoints =
    historyPoints.length > 1
      ? historyPoints.map((point) => ({ date: point.date, value: point.value }))
      : average !== null
        ? [
            { date: period?.end ?? new Date().toISOString(), value: average },
            { date: period?.end ?? new Date().toISOString(), value: average },
          ]
        : [
            { date: period?.start ?? new Date().toISOString(), value: 10 },
            { date: period?.end ?? new Date().toISOString(), value: 10 },
          ];
  const chartValues = chartPoints.map((point) => point.value);
  const chartLabels = chartPoints.map((point) => {
    const date = new Date(point.date);
    return Number.isNaN(date.getTime())
      ? ""
      : new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric" }).format(date);
  });
  const subjectCount = period?.subjects.filter((subject) => subject.average !== null).length ?? 0;
  const gradeCount = period?.subjects.reduce((total, subject) => total + subject.grades.length, 0) ?? 0;
  const bestSubject = period
    ? [...period.subjects]
        .filter((subject) => subject.average !== null)
        .sort((a, b) => (b.average ?? 0) - (a.average ?? 0))[0] ?? null
    : null;

  return (
    <section
      className={cn(
        "relative flex flex-col overflow-hidden rounded-[1.75rem] p-6 text-white shadow-[0_28px_60px_-30px_color-mix(in_oklab,var(--primary)_75%,transparent)] sm:p-7",
        className,
      )}
      style={{
        background:
          "linear-gradient(140deg, color-mix(in oklab, var(--primary) 82%, #082019) 0%, color-mix(in oklab, var(--primary) 56%, #0c2e26) 46%, var(--primary-dark) 100%)",
      }}
    >
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-grid opacity-[0.07]" />
      <div aria-hidden className="pointer-events-none absolute -top-24 -right-16 size-64 rounded-full bg-white/10 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -bottom-24 -left-10 size-52 rounded-full bg-emerald-300/15 blur-3xl" />

      <div className="relative flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-xl bg-white/12 backdrop-blur-sm">
            <Grades aria-hidden className="size-4.5" />
          </span>
          <div>
            <p className="text-[0.72rem] font-semibold tracking-[0.12em] text-white/60 uppercase">Moyenne générale</p>
            <p className="text-[0.86rem] font-medium text-white/90">{period?.name ?? "Aucune période"}</p>
          </div>
        </div>
        <Link
          href="/app/notes"
          className="inline-flex h-8 items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 text-[0.76rem] font-medium text-white/90 backdrop-blur-sm transition-colors hover:bg-white/20"
        >
          Détail
          <ArrowRight aria-hidden className="size-3.5" />
        </Link>
      </div>

      <div className="relative mt-6 flex flex-wrap items-end gap-x-4 gap-y-2">
        {average !== null ? (
          <div className="flex items-start">
            <span className="text-[3.4rem] leading-[0.9] font-semibold tracking-[-0.045em] tabular-nums sm:text-[4rem]">
              <NumberFlow
                value={average}
                locales="fr-FR"
                format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }}
              />
            </span>
            <span className="mt-1.5 ml-1 text-lg font-medium text-white/50">/20</span>
          </div>
        ) : (
          <span className="text-[3.4rem] leading-[0.9] font-semibold tracking-[-0.045em] text-white/70">—</span>
        )}

        <div className="mb-1 flex flex-col gap-1.5">
          {delta !== null && (
            <span
              className={cn(
                "inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.76rem] font-semibold",
                delta >= 0 ? "bg-white/18 text-white" : "bg-rose-950/40 text-rose-100",
              )}
            >
              <Trending aria-hidden className="size-3.5" />
              {formatSigned(delta)} pts vs classe
            </span>
          )}
          {classAverage !== null && (
            <span className="text-[0.8rem] text-white/60">
              Moyenne de la classe : <span className="font-medium text-white/85">{formatDecimal(classAverage)}</span>
            </span>
          )}
        </div>
      </div>

      <div className="relative mt-5">
        <Sparkline
          data={chartValues}
          labels={chartLabels}
          height={120}
          color="#ffffff"
          strokeWidth={2.75}
          tone="inverted"
          unit="/20"
          minValue={Math.min(...chartValues) - 0.5}
          maxValue={Math.max(...chartValues) + 0.5}
        />
        <div className="mt-1 flex items-center justify-between text-[0.7rem] font-medium text-white/50">
          <span>Début de période</span>
          <span className="hidden sm:inline">Survole la courbe pour le détail</span>
          <span>Aujourd&apos;hui</span>
        </div>
      </div>

      <div className="relative mt-5 grid grid-cols-3 gap-2.5">
        <StatTile label="Matières" value={String(subjectCount)} />
        <StatTile label="Notes" value={String(gradeCount)} />
        <StatTile
          label="Meilleure matière"
          value={bestSubject ? formatDecimal(bestSubject.average, 1) : "—"}
          hint={bestSubject ? getSubjectMeta(bestSubject.name).name : undefined}
        />
      </div>
    </section>
  );
}

function StatTile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/10 px-3.5 py-3 backdrop-blur-sm">
      <p className="text-[0.68rem] font-medium tracking-wide text-white/55 uppercase">{label}</p>
      <p className="mt-0.5 text-xl leading-tight font-semibold tabular-nums">{value}</p>
      {hint && <p className="mt-0.5 truncate text-[0.7rem] text-white/55">{hint}</p>}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                               Prochain cours                               */
/* -------------------------------------------------------------------------- */

function NextCourseCard({ courses, className }: { courses: Course[]; className?: string }) {
  const now = new Date();
  const next = getNextCourse(courses, now);
  const meta = next ? getSubjectMeta(next.subject) : null;
  const live = next ? isCourseNow(next, now) : false;
  const startDate = next ? new Date(next.from) : null;
  const upcoming = next
    ? courses
        .filter((course) => course.id !== next.id && new Date(course.from) >= new Date(next.to) && course.status !== "canceled")
        .sort((a, b) => new Date(a.from).getTime() - new Date(b.from).getTime())
        .slice(0, 3)
    : [];

  return (
    <section
      className={cn(
        "flex flex-col rounded-[1.75rem] border border-border bg-surface p-6 shadow-soft sm:p-7",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-xl bg-primary-soft text-primary">
            <Clock aria-hidden className="size-4.5" />
          </span>
          <h2 className="text-[0.95rem] font-semibold tracking-tight">Prochain cours</h2>
        </div>
        {live && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-2.5 py-1 text-[0.7rem] font-semibold text-primary-ink">
            <span className="size-1.5 animate-pulse-dot rounded-full bg-primary" />
            En cours
          </span>
        )}
      </div>

      {next && meta && startDate ? (
        <>
          <div className="mt-5 flex items-start gap-4">
            <span
              className="grid size-14 shrink-0 place-items-center rounded-2xl text-[1.7rem]"
              style={{ backgroundColor: hexToRgba(meta.color, 0.13) }}
              aria-hidden
            >
              {meta.emoji}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[1.2rem] leading-tight font-semibold tracking-tight">{meta.name}</p>
              <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.86rem] text-muted">
                <span className="font-semibold text-foreground tabular-nums">
                  {formatTime(next.from)} – {formatTime(next.to)}
                </span>
                <span className="text-border">•</span>
                <span className="first-letter:uppercase">{relativeDayLabel(next.from)}</span>
              </p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {next.room && <InfoPill icon={MapPin} label="Salle" value={next.room} />}
            {next.teacher && <InfoPill icon={User} label="Professeur" value={next.teacher} />}
          </div>

          {next.status && (
            <p className="mt-3 inline-flex w-fit items-center gap-1.5 rounded-full bg-surface-2 px-2.5 py-1 text-[0.72rem] font-medium text-muted">
              {COURSE_STATUS_LABEL[next.status]}
              {next.notes ? ` · ${next.notes}` : ""}
            </p>
          )}

          {upcoming.length > 0 && (
            <div className="mt-5 border-t border-border/70 pt-4">
              <p className="text-[0.66rem] font-semibold tracking-[0.12em] text-muted uppercase">À suivre</p>
              <ul className="mt-2.5 flex flex-col gap-2">
                {upcoming.map((course) => {
                  const courseMeta = getSubjectMeta(course.subject);
                  return (
                    <li key={course.id} className="flex items-center gap-2.5 text-[0.8rem]">
                      <span className="w-10 shrink-0 text-[0.74rem] font-medium text-muted tabular-nums">
                        {formatTime(course.from)}
                      </span>
                      <span
                        aria-hidden
                        className="size-2 shrink-0 rounded-full"
                        style={{ backgroundColor: courseMeta.color }}
                      />
                      <span className="min-w-0 flex-1 truncate font-medium">{courseMeta.shortName}</span>
                      {course.room && <span className="shrink-0 text-[0.72rem] text-muted">{course.room}</span>}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          <div className="mt-auto pt-6">
            <Link href="/app/emploi-du-temps" className={buttonClassName("outline", "md", "w-full")}>
              Voir l&apos;emploi du temps
              <ArrowRight aria-hidden className="size-4" />
            </Link>
          </div>
        </>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
          <span className="grid size-13 place-items-center rounded-2xl bg-surface-2 text-muted" aria-hidden>
            <Calendar className="size-6" />
          </span>
          <p className="mt-3 text-[0.95rem] font-semibold">Aucun cours à venir cette semaine</p>
          <p className="mt-1 max-w-[240px] text-[0.84rem]/relaxed text-muted">
            Ton prochain cours apparaîtra ici dès qu&apos;il sera ajouté à l&apos;emploi du temps.
          </p>
          <Link href="/app/emploi-du-temps" className={buttonClassName("outline", "sm", "mt-4")}>
            Ouvrir l&apos;emploi du temps
          </Link>
        </div>
      )}
    </section>
  );
}

function InfoPill({
  icon: Icon,
  label,
  value,
}: {
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center gap-2.5 rounded-2xl bg-surface-2/70 px-3.5 py-2.5">
      <Icon aria-hidden className="size-4 shrink-0 text-muted" />
      <div className="min-w-0">
        <p className="text-[0.66rem] font-medium tracking-wide text-muted uppercase">{label}</p>
        <p className="truncate text-[0.86rem] font-medium">{value}</p>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                               Ma journée                                   */
/* -------------------------------------------------------------------------- */

function TodayCard({ courses, className }: { courses: Course[]; className?: string }) {
  const now = new Date();
  const todayCourses = coursesForDay(courses, now);

  return (
    <section
      className={cn("flex flex-col rounded-[1.75rem] border border-border bg-surface p-6 shadow-soft sm:p-7", className)}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-xl bg-schedule/12 text-schedule">
            <Calendar aria-hidden className="size-4.5" />
          </span>
          <div>
            <h2 className="text-[0.95rem] font-semibold tracking-tight">Ma journée</h2>
            <p className="text-[0.76rem] text-muted">
              <span className="first-letter:uppercase">{formatLongDate(now, false)}</span>
              {todayCourses.length > 0 ? ` · ${todayCourses.length} cours` : ""}
            </p>
          </div>
        </div>
        <Link
          href="/app/emploi-du-temps"
          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full px-2.5 text-[0.78rem] font-medium text-primary transition-colors hover:bg-primary-soft"
        >
          Semaine
          <ArrowRight aria-hidden className="size-3.5" />
        </Link>
      </div>

      {todayCourses.length === 0 ? (
        <EmptyState
          compact
          icon={Calendar}
          title="Pas de cours aujourd'hui"
          description="Une journée tranquille pour réviser ou souffler."
          className="mt-5 flex-1 border-0 bg-surface-2/50"
        />
      ) : (
        <ul className="mt-4 flex flex-col">
          {todayCourses.slice(0, 6).map((course, index) => {
            const meta = getSubjectMeta(course.subject);
            const live = isCourseNow(course, now) && course.status !== "canceled";
            const past = isCoursePast(course, now) && !live;
            const canceled = course.status === "canceled";
            return (
              <li
                key={course.id}
                className={cn(
                  "flex items-center gap-3.5 rounded-2xl px-2.5 py-3 transition-colors sm:gap-4",
                  live && "bg-primary-soft/60",
                  index > 0 && !live && "border-t border-border/60",
                )}
              >
                <div className="w-11 shrink-0 text-right">
                  <p className={cn("text-[0.86rem] leading-tight font-semibold tabular-nums", past && "text-muted")}>
                    {formatTime(course.from)}
                  </p>
                  <p className="text-[0.7rem] text-muted tabular-nums">{formatTime(course.to)}</p>
                </div>
                <span
                  className="h-9 w-1 shrink-0 rounded-full"
                  style={{ backgroundColor: meta.color, opacity: canceled || past ? 0.4 : 1 }}
                  aria-hidden
                />
                <span
                  className={cn(
                    "grid size-9 shrink-0 place-items-center rounded-xl text-base",
                    (past || canceled) && "opacity-60 grayscale-[35%]",
                  )}
                  style={{ backgroundColor: hexToRgba(meta.color, 0.12) }}
                  aria-hidden
                >
                  {meta.emoji}
                </span>
                <div className="min-w-0 flex-1">
                  <p
                    className={cn(
                      "truncate text-[0.92rem] font-semibold tracking-tight",
                      canceled && "text-muted line-through",
                      past && !canceled && "text-muted",
                    )}
                  >
                    {meta.name}
                  </p>
                  <p className="mt-0.5 truncate text-[0.76rem] text-muted">
                    {[course.room, course.teacher].filter(Boolean).join(" · ") || "—"}
                  </p>
                </div>
                {live && (
                  <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-primary px-2.5 py-1 text-[0.68rem] font-semibold text-on-primary">
                    <span className="size-1.5 animate-pulse-dot rounded-full bg-white" />
                    En cours
                  </span>
                )}
                {!live && course.status && (
                  <span
                    className={cn(
                      "hidden shrink-0 rounded-full px-2 py-1 text-[0.66rem] font-medium sm:inline-flex",
                      canceled ? "bg-rose-500/10 text-rose-600 dark:text-rose-300" : "bg-amber-500/12 text-amber-700 dark:text-amber-300",
                    )}
                  >
                    {COURSE_STATUS_LABEL[course.status]}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {todayCourses.length > 0 && (
        <div className="mt-auto flex items-center justify-between gap-3 border-t border-border/70 pt-4 text-[0.76rem] text-muted">
          <span>
            {todayCourses.length} cours aujourd&apos;hui
            {todayCourses[todayCourses.length - 1]?.to
              ? ` · fin à ${formatTime(todayCourses[todayCourses.length - 1].to)}`
              : ""}
          </span>
          <Link
            href="/app/emploi-du-temps"
            className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
          >
            Emploi du temps
            <ArrowRight aria-hidden className="size-3.5" />
          </Link>
        </div>
      )}
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/*                             Devoirs (aperçu)                               */
/* -------------------------------------------------------------------------- */

function HomeworkCard({ homework, className }: { homework: Homework[]; className?: string }) {
  const pending = sortHomework(homework.filter((item) => !item.done));
  const done = homework.filter((item) => item.done).length;
  const total = homework.length;
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;

  return (
    <section
      className={cn("flex flex-col rounded-[1.75rem] border border-border bg-surface p-6 shadow-soft sm:p-7", className)}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-xl bg-homework/12 text-homework">
            <Tasks aria-hidden className="size-4.5" />
          </span>
          <div>
            <h2 className="text-[0.95rem] font-semibold tracking-tight">Devoirs à faire</h2>
            <p className="text-[0.76rem] text-muted">
              {pending.length > 0 ? `${pending.length} en attente` : "Tout est à jour"}
            </p>
          </div>
        </div>
        <Link
          href="/app/devoirs"
          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full px-2.5 text-[0.78rem] font-medium text-primary transition-colors hover:bg-primary-soft"
        >
          Tout voir
          <ArrowRight aria-hidden className="size-3.5" />
        </Link>
      </div>

      {pending.length === 0 ? (
        <div className="mt-5 flex flex-1 flex-col items-center justify-center rounded-2xl bg-primary-soft/50 px-4 py-7 text-center">
          <span className="grid size-12 place-items-center rounded-2xl bg-primary text-on-primary shadow-[0_12px_26px_-14px_var(--primary)]">
            <Check aria-hidden className="size-5.5" />
          </span>
          <p className="mt-3 text-[0.94rem] font-semibold">Tous les devoirs sont faits</p>
          <p className="mt-1 max-w-[240px] text-[0.82rem]/relaxed text-muted">
            Aucun devoir en attente pour cette semaine.
          </p>
        </div>
      ) : (
        <ul className="mt-4 flex flex-1 flex-col gap-2">
          {pending.slice(0, 4).map((item) => (
            <OverviewHomeworkRow key={item.id} item={item} />
          ))}
        </ul>
      )}

      {total > 0 && (
        <div className="mt-5 border-t border-border/70 pt-4">
          <div className="flex items-center justify-between text-[0.76rem] text-muted">
            <span>
              <span className="font-semibold text-foreground">{done}</span> sur {total} terminés
            </span>
            <span className="font-semibold text-foreground tabular-nums">{percent} %</span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2">
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-500"
              style={{ width: `${percent}%` }}
            />
          </div>
        </div>
      )}
    </section>
  );
}

function OverviewHomeworkRow({ item }: { item: Homework }) {
  const toggleHomework = useToggleHomework();
  const meta = getSubjectMeta(item.subject);
  const due = formatDueLabel(item.dueDate);
  const urgent = due.includes("aujourd'hui") || due.includes("retard");

  return (
    <li className="flex items-start gap-3 rounded-2xl border border-border/70 bg-background/40 p-3 transition-colors hover:bg-surface-2/50">
      <button
        type="button"
        onClick={() => void toggleHomework(item, true)}
        aria-label={`Marquer « ${item.description} » comme terminé`}
        className="mt-0.5 grid size-5.5 shrink-0 place-items-center rounded-lg border-2 border-border bg-surface text-transparent transition-[background-color,border-color,transform] hover:border-primary active:scale-90"
      >
        <Check aria-hidden className="size-3.5" />
      </button>
      <span
        className="mt-1 size-2.5 shrink-0 rounded-full"
        style={{ backgroundColor: meta.color }}
        aria-hidden
      />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[0.84rem] font-semibold">{meta.name}</p>
        <p className="mt-0.5 line-clamp-2 text-[0.8rem]/snug text-muted">{item.description}</p>
        <p className={cn("mt-1.5 text-[0.72rem] font-medium", urgent ? "text-rose-600 dark:text-rose-300" : "text-muted")}>
          {due}
          {item.isEvaluation ? " · Évaluation" : ""}
        </p>
      </div>
    </li>
  );
}

/* -------------------------------------------------------------------------- */
/*                             Dernières notes                               */
/* -------------------------------------------------------------------------- */

function RecentGradesCard({
  data,
  periodId,
  className,
}: {
  data: SchoolData;
  periodId: string | null;
  className?: string;
}) {
  const period = getPeriodById(data, periodId);
  const rows: Array<{ grade: Grade; subjectName: string; subjectId: string }> = [];
  for (const subject of period?.subjects ?? []) {
    for (const grade of subject.grades) {
      if (grade.score !== null && Number.isFinite(grade.score)) {
        rows.push({ grade, subjectName: subject.name, subjectId: subject.id });
      }
    }
  }
  rows.sort((a, b) => (b.grade.date ?? "").localeCompare(a.grade.date ?? ""));
  const recent = rows.slice(0, 4);

  return (
    <section className={cn("card-bloom flex flex-col rounded-[1.75rem] border border-border bg-surface p-6 sm:p-7", className)}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-xl bg-primary-soft text-primary">
            <Grades aria-hidden className="size-4.5" />
          </span>
          <div>
            <h2 className="text-[0.95rem] font-semibold tracking-tight">Dernières notes</h2>
            <p className="text-[0.76rem] text-muted">{period?.name ?? "Période en cours"} · tes évaluations récentes</p>
          </div>
        </div>
        <Link
          href="/app/notes"
          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full px-2.5 text-[0.78rem] font-medium text-primary transition-colors hover:bg-primary-soft"
        >
          Tout voir
          <ArrowRight aria-hidden className="size-3.5" />
        </Link>
      </div>

      {recent.length === 0 ? (
        <EmptyState
          compact
          icon={Grades}
          title="Pas encore de notes"
          description="Tes dernières évaluations apparaîtront ici."
          className="mt-5 flex-1 border-0 bg-surface-2/50"
        />
      ) : (
        <ul className="mt-4 flex flex-1 flex-col">
          {recent.map(({ grade, subjectName }, index) => {
            const meta = getSubjectMeta(subjectName);
            const tone = scoreTone(grade.score, grade.outOf);
            return (
              <li
                key={`${subjectName}-${grade.id}`}
                className={cn("flex items-center gap-3 py-3", index > 0 && "border-t border-border/60")}
              >
                <span
                  className="grid size-9 shrink-0 place-items-center rounded-xl text-base"
                  style={{ backgroundColor: hexToRgba(meta.color, 0.13) }}
                  aria-hidden
                >
                  {meta.emoji}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[0.86rem] font-semibold tracking-tight">{grade.description || "Évaluation"}</p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[0.72rem] text-muted">
                    <span>{meta.shortName}</span>
                    {grade.date && (
                      <>
                        <span className="text-border">•</span>
                        <span className="first-letter:uppercase">{formatShortDate(grade.date)}</span>
                      </>
                    )}
                    {grade.classAverage !== null && grade.classAverage !== undefined && (
                      <>
                        <span className="text-border">•</span>
                        <span>Classe {formatDecimal(grade.classAverage, 1)}</span>
                      </>
                    )}
                  </p>
                </div>
                <span
                  className={cn(
                    "inline-flex min-w-[58px] shrink-0 items-center justify-center rounded-full border px-2.5 py-1 text-[0.82rem] font-semibold tabular-nums",
                    TONE_BADGE[tone],
                  )}
                >
                  {formatDecimal(grade.score, Number.isInteger(grade.score as number) ? 0 : 1)}
                  <span className="ml-0.5 text-[0.64rem] font-medium opacity-65">/{grade.outOf}</span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {rows.length > 0 && (
        <div className="mt-3 flex items-center justify-between border-t border-border/70 pt-4 text-[0.78rem] text-muted">
          <span>{rows.length} note{rows.length > 1 ? "s" : ""} sur la période</span>
          <Link href="/app/notes" className="inline-flex items-center gap-1 font-medium text-primary hover:underline">
            Détail par matière
            <ArrowRight aria-hidden className="size-3.5" />
          </Link>
        </div>
      )}
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/*                               Mes matières                                 */
/* -------------------------------------------------------------------------- */

function SubjectsCard({
  data,
  periodId,
  className,
}: {
  data: SchoolData;
  periodId: string | null;
  className?: string;
}) {
  const period = getPeriodById(data, periodId);
  const subjects = (period?.subjects ?? [])
    .filter((subject) => subject.average !== null)
    .sort((a, b) => (b.average ?? 0) - (a.average ?? 0));
  const top = subjects.slice(0, 5);

  return (
    <section
      className={cn("flex flex-col rounded-[1.75rem] border border-border bg-surface p-6 shadow-soft sm:p-7", className)}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-xl bg-primary-soft text-primary">
            <Sparkles aria-hidden className="size-4.5" />
          </span>
          <div>
            <h2 className="text-[0.95rem] font-semibold tracking-tight">Mes matières</h2>
            <p className="text-[0.76rem] text-muted">{period?.name ?? "Période en cours"} · tes meilleures moyennes</p>
          </div>
        </div>
        <Link
          href="/app/notes"
          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full px-2.5 text-[0.78rem] font-medium text-primary transition-colors hover:bg-primary-soft"
        >
          Notes
          <ArrowRight aria-hidden className="size-3.5" />
        </Link>
      </div>

      {top.length === 0 ? (
        <EmptyState
          compact
          icon={Grades}
          title="Pas encore de notes"
          description="Tes moyennes par matière apparaîtront ici."
          className="mt-5 flex-1 border-0 bg-surface-2/50"
        />
      ) : (
        <ul className="mt-5 flex flex-1 flex-col justify-center gap-4">
          {top.map((subject) => {
            const meta = getSubjectMeta(subject.name);
            const tone = scoreTone(subject.average, subject.outOf);
            const percent = Math.min(100, Math.max(0, ((subject.average ?? 0) / (subject.outOf || 20)) * 100));
            const computed = subjectWeightedAverage(subject.grades);
            const display = subject.average ?? computed;
            return (
              <li key={subject.id} className="flex items-center gap-3">
                <span
                  className="grid size-9 shrink-0 place-items-center rounded-xl text-base"
                  style={{ backgroundColor: hexToRgba(meta.color, 0.12) }}
                  aria-hidden
                >
                  {meta.emoji}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="truncate text-[0.86rem] font-semibold">{meta.name}</p>
                    <p className={cn("shrink-0 text-[0.86rem] font-semibold tabular-nums", TONE_TEXT[tone])}>
                      {formatDecimal(display)}
                      <span className="text-[0.68rem] font-medium text-muted">/{subject.outOf || 20}</span>
                    </p>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-2">
                    <div
                      className={cn("h-full rounded-full transition-[width] duration-700", TONE_BAR[tone])}
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {top.length > 0 && (
        <div className="mt-5 flex items-center justify-between border-t border-border/70 pt-4 text-[0.78rem] text-muted">
          <span>{subjects.length} matières évaluées</span>
          <Link href="/app/notes" className="inline-flex items-center gap-1 font-medium text-primary hover:underline">
            Toutes les notes
            <ArrowRight aria-hidden className="size-3.5" />
          </Link>
        </div>
      )}
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/*                               Actualités                                   */
/* -------------------------------------------------------------------------- */

const NEWS_TINTS = [
  "linear-gradient(135deg, color-mix(in oklab, var(--primary) 82%, #082019), var(--primary-dark))",
  "linear-gradient(135deg, #2A6FDB, #153A7A)",
  "linear-gradient(135deg, #C97C12, #6B430B)",
  "linear-gradient(135deg, #7C4DDB, #3E2479)",
  "linear-gradient(135deg, #D64074, #74203E)",
];

function NewsCard({ data, className }: { data: SchoolData; className?: string }) {
  const items = data.news.slice(0, 2);
  const unread = data.news.filter((item) => !item.read).length;

  return (
    <section
      className={cn("flex flex-col rounded-[1.75rem] border border-border bg-surface p-6 shadow-soft sm:p-7", className)}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-xl bg-news/12 text-news">
            <Newspaper aria-hidden className="size-4.5" />
          </span>
          <div>
            <h2 className="flex items-center gap-2 text-[0.95rem] font-semibold tracking-tight">
              Actualités
              {unread > 0 && (
                <span className="rounded-full bg-primary px-2 py-0.5 text-[0.64rem] font-semibold text-on-primary tabular-nums">
                  {unread} non lue{unread > 1 ? "s" : ""}
                </span>
              )}
            </h2>
            <p className="text-[0.76rem] text-muted">La vie de ton établissement</p>
          </div>
        </div>
        <Link
          href="/app/actualites"
          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full px-2.5 text-[0.78rem] font-medium text-primary transition-colors hover:bg-primary-soft"
        >
          Tout voir
          <ArrowRight aria-hidden className="size-3.5" />
        </Link>
      </div>

      {items.length === 0 ? (
        <EmptyState
          compact
          icon={Newspaper}
          title="Aucune actualité"
          description="Les nouvelles de l'établissement arriveront ici."
          className="mt-5 flex-1 border-0 bg-surface-2/50"
        />
      ) : (
        <div className="mt-5 grid flex-1 gap-3 sm:grid-cols-2">
          {items.map((item, index) => (
            <Link
              key={item.id}
              href="/app/actualites"
              className="group relative flex flex-col overflow-hidden rounded-2xl border border-border bg-background/50 transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-0.5 hover:border-foreground/15 hover:shadow-lifted"
            >
              <div
                className="relative flex h-24 items-end p-3.5"
                style={{ background: NEWS_TINTS[index % NEWS_TINTS.length] }}
              >
                <div aria-hidden className="absolute inset-0 bg-grid opacity-10" />
                <div aria-hidden className="absolute -top-8 -right-6 size-24 rounded-full bg-white/15 blur-2xl" />
                <span className="relative inline-flex items-center gap-1.5 rounded-full bg-black/20 px-2.5 py-1 text-[0.66rem] font-semibold text-white backdrop-blur-sm">
                  {item.category}
                </span>
                {!item.read && (
                  <span className="absolute top-3 right-3 size-2 rounded-full bg-white shadow-[0_0_0_3px_rgba(255,255,255,0.22)]" />
                )}
              </div>
              <div className="flex flex-1 flex-col gap-1.5 p-4">
                <p className="line-clamp-2 text-[0.9rem] leading-snug font-semibold tracking-tight transition-colors group-hover:text-primary">
                  {item.title}
                </p>
                <p className="line-clamp-2 text-[0.78rem]/relaxed text-muted">{stripHtml(item.excerpt)}</p>
                <div className="mt-auto flex items-center justify-between gap-2 pt-2 text-[0.7rem] text-muted">
                  <span className="truncate">{item.author}</span>
                  <span className="shrink-0">{relativeShortDate(item.date)}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
