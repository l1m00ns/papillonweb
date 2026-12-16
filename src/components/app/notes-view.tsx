"use client";

import { useState } from "react";
import NumberFlow from "@number-flow/react";
import { Accordion } from "radix-ui";
import { ChevronDown, ChevronRight, Clock, Grades, Info, Trending } from "@getpapillon/papicons";
import { PageHeader } from "@/components/app/page-header";
import { EmptyState } from "@/components/app/empty-state";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { Sparkline } from "@/components/ui/sparkline";
import { getSubjectMeta, hexToRgba } from "@/lib/subjects";
import {
  averageTone,
  computeGradeImpacts,
  formatDecimal,
  formatSigned,
  getAverageHistory,
  getPeriodById,
  scoreTone,
  sortGrades,
  TONE_BADGE,
  TONE_BAR,
  TONE_TEXT,
  type GradeImpact,
} from "@/lib/stats";
import { cn, formatShortDate } from "@/lib/utils";
import type { Grade } from "@/lib/types";
import { useAppStore } from "@/stores/use-app-store";

function gradeDigits(score: number): number {
  if (Number.isInteger(score)) return 0;
  return Math.abs(score * 10 - Math.round(score * 10)) < 1e-6 ? 1 : 2;
}

function coefDigits(coef: number): number {
  return Number.isInteger(coef) ? 0 : 1;
}

function chartDateLabel(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric" }).format(date);
}

type GradeSelection = { grade: Grade; subjectName: string };

export function NotesView() {
  const data = useAppStore((state) => state.data);
  const activePeriodId = useAppStore((state) => state.activePeriodId);
  const setPeriod = useAppStore((state) => state.setPeriod);
  const [selectedGrade, setSelectedGrade] = useState<{ grade: Grade; subjectName: string } | null>(null);

  if (!data) return null;
  const period = getPeriodById(data, activePeriodId);
  const impacts = period ? computeGradeImpacts(period) : [];
  const impactByGrade = new Map(impacts.map((item) => [item.grade.id, item.impact]));

  return (
    <div>
      <PageHeader
        eyebrow="Scolarité"
        title="Notes"
        description="Tes résultats par période et par matière, avec les moyennes de classe pour te situer."
        actions={
          data.periods.length > 0 ? (
            <Segmented
              ariaLabel="Choisir une période"
              options={data.periods.map((item) => ({ value: item.id, label: item.name }))}
              value={period?.id ?? data.periods[0].id}
              onChange={setPeriod}
              size="sm"
              className="max-w-full overflow-x-auto no-scrollbar"
            />
          ) : undefined
        }
      />

      {!period || data.periods.length === 0 ? (
        <EmptyState
          icon={Grades}
          title="Aucune note pour le moment"
          description="Dès que ton établissement publiera des notes, elles apparaîtront ici, période par période."
        />
      ) : (
        <div className="flex flex-col gap-5">
          <PeriodSummary periodId={period.id} />

          <GradeImpactPanel impacts={impacts} onSelect={setSelectedGrade} />

          <section>
            <div className="mb-3.5 flex flex-wrap items-end justify-between gap-2 px-1">
              <div>
                <h2 className="text-[1.05rem] font-semibold tracking-tight">Détail par matière</h2>
                <p className="mt-0.5 text-[0.82rem] text-muted">
                  {period.subjects.length} matière{period.subjects.length > 1 ? "s" : ""} · touche une matière pour voir
                  chaque évaluation.
                </p>
              </div>
              <div className="hidden items-center gap-3 text-[0.7rem] text-muted sm:flex">
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-primary" /> Excellente
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-sky-500" /> Solide
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-amber-500" /> À consolider
                </span>
              </div>
            </div>

            {period.subjects.length === 0 ? (
              <EmptyState
                icon={Grades}
                title="Pas encore de notes sur cette période"
                description="Change de période ou reviens plus tard."
                compact
              />
            ) : (
              <Accordion.Root
                key={period.id}
                type="multiple"
                defaultValue={period.subjects.slice(0, 2).map((subject) => subject.id)}
                className="flex flex-col gap-3"
              >
                {period.subjects.map((subject) => {
                  const meta = getSubjectMeta(subject.name);
                  const tone = scoreTone(subject.average, subject.outOf);
                  const sortedGrades = sortGrades(subject.grades);
                  return (
                    <Accordion.Item
                      key={subject.id}
                      value={subject.id}
                      className="overflow-hidden rounded-[1.4rem] border border-border bg-surface shadow-soft transition-shadow data-[state=open]:shadow-lifted"
                    >
                      <Accordion.Header>
                        <Accordion.Trigger className="group flex w-full items-center gap-3.5 px-4 py-4 text-left outline-none sm:gap-4 sm:px-5">
                          <span
                            className="grid size-11 shrink-0 place-items-center rounded-2xl text-xl"
                            style={{ backgroundColor: hexToRgba(meta.color, 0.13) }}
                            aria-hidden
                          >
                            {meta.emoji}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[0.98rem] leading-tight font-semibold tracking-tight sm:text-[1.05rem]">
                              {meta.name}
                            </p>
                            <p className="mt-1 flex flex-wrap items-center gap-x-2 text-[0.76rem] text-muted">
                              <span>
                                {subject.grades.length} note{subject.grades.length > 1 ? "s" : ""}
                              </span>
                              {typeof subject.coefficient === "number" && (
                                <>
                                  <span className="text-border">•</span>
                                  <span>Coef. {subject.coefficient}</span>
                                </>
                              )}
                              {subject.classAverage !== null && (
                                <>
                                  <span className="hidden text-border sm:inline">•</span>
                                  <span className="hidden sm:inline">
                                    Classe {formatDecimal(subject.classAverage)}
                                  </span>
                                </>
                              )}
                            </p>
                          </div>

                          <span
                            className={cn(
                              "inline-flex min-w-[62px] shrink-0 items-center justify-center rounded-full border px-3 py-1.5 text-[0.88rem] font-semibold tabular-nums",
                              TONE_BADGE[tone],
                            )}
                          >
                            {subject.average !== null ? formatDecimal(subject.average) : "—"}
                          </span>
                          <ChevronDown
                            aria-hidden
                            className="size-4.5 shrink-0 text-muted transition-transform duration-300 group-data-[state=open]:rotate-180"
                          />
                        </Accordion.Trigger>
                      </Accordion.Header>

                      <Accordion.Content className="accordion-content">
                        <div className="border-t border-border px-4 pb-2 sm:px-5">
                          {sortedGrades.length === 0 ? (
                            <p className="py-5 text-center text-[0.86rem] text-muted">
                              Aucune note pour cette matière sur cette période.
                            </p>
                          ) : (
                            <>
                              <div className="hidden grid-cols-[minmax(0,1fr)_88px_84px_20px] gap-4 border-b border-border/70 py-2.5 text-[0.68rem] font-semibold tracking-[0.1em] text-muted uppercase sm:grid">
                                <span>Évaluation</span>
                                <span className="text-right">Classe</span>
                                <span className="text-right">Note</span>
                                <span />
                              </div>
                              <ul className="divide-y divide-border/60">
                                {sortedGrades.map((grade) => (
                                  <GradeRow
                                    key={grade.id}
                                    grade={grade}
                                    color={meta.color}
                                    impact={impactByGrade.get(grade.id)}
                                    onSelect={() => setSelectedGrade({ grade, subjectName: subject.name })}
                                  />
                                ))}
                              </ul>
                            </>
                          )}
                        </div>
                      </Accordion.Content>
                    </Accordion.Item>
                  );
                })}
              </Accordion.Root>
            )}
          </section>

          <p className="flex items-start gap-2 px-1 text-[0.76rem]/relaxed text-muted">
            <Info aria-hidden className="mt-0.5 size-3.5 shrink-0 text-muted" />
            Les moyennes affichées sont celles transmises par ton service scolaire. Touche une note pour voir le détail
            complet. Les notes optionnelles et bonus n&apos;entrent pas dans le calcul de la moyenne générale.
          </p>
        </div>
      )}

      <GradeDetailDialog selection={selectedGrade} onClose={() => setSelectedGrade(null)} />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                              Résumé de période                             */
/* -------------------------------------------------------------------------- */

function PeriodSummary({ periodId }: { periodId: string }) {
  const data = useAppStore((state) => state.data);
  const period = getPeriodById(data, periodId);
  if (!data || !period) return null;

  const average = period.average;
  const classAverage = period.classAverage;
  const tone = averageTone(average);
  const delta = average !== null && classAverage !== null ? average - classAverage : null;
  const historyPoints = getAverageHistory(data, period);
  const chartPoints =
    historyPoints.length > 1
      ? historyPoints
      : average !== null
        ? [
            { date: period.end, value: average },
            { date: period.end, value: average },
          ]
        : [
            { date: period.start, value: 10 },
            { date: period.end, value: 10 },
          ];
  const chartValues = chartPoints.map((point) => point.value);
  const chartLabels = chartPoints.map((point) => chartDateLabel(point.date));
  const gradeCount = period.subjects.reduce((total, subject) => total + subject.grades.length, 0);
  const bestSubject = [...period.subjects]
    .filter((subject) => subject.average !== null)
    .sort((a, b) => (b.average ?? 0) - (a.average ?? 0))[0];

  const youPercent = Math.max(0, Math.min(100, ((average ?? 0) / 20) * 100));
  const classPercent = Math.max(0, Math.min(100, ((classAverage ?? 0) / 20) * 100));

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-5">
      <section
        className="relative flex flex-col overflow-hidden rounded-[1.75rem] p-6 text-white shadow-[0_28px_60px_-30px_color-mix(in_oklab,var(--primary)_75%,transparent)] sm:p-7 lg:col-span-7"
        style={{
          background:
            "linear-gradient(140deg, color-mix(in oklab, var(--primary) 82%, #082019) 0%, color-mix(in oklab, var(--primary) 56%, #0c2e26) 46%, var(--primary-dark) 100%)",
        }}
      >
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-grid opacity-[0.07]" />
        <div aria-hidden className="pointer-events-none absolute -top-24 -right-16 size-64 rounded-full bg-white/10 blur-3xl" />

        <div className="relative flex flex-wrap items-center justify-between gap-2">
          <p className="inline-flex items-center gap-2 text-[0.72rem] font-semibold tracking-[0.12em] text-white/65 uppercase">
            <Grades aria-hidden className="size-4" />
            Moyenne générale · {period.name}
          </p>
          <span className="rounded-full border border-white/12 bg-white/10 px-2.5 py-1 text-[0.7rem] font-medium text-white/75">
            <span className="first-letter:uppercase">{formatShortDate(period.start)}</span> →{" "}
            {formatShortDate(period.end)}
          </span>
        </div>

        <div className="relative mt-5 flex flex-wrap items-end gap-x-5 gap-y-3">
          {average !== null ? (
            <div className="flex items-start">
              <span className="text-[3.6rem] leading-[0.9] font-semibold tracking-[-0.045em] tabular-nums sm:text-[4.4rem]">
                <NumberFlow
                  value={average}
                  locales="fr-FR"
                  format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }}
                />
              </span>
              <span className="mt-1.5 ml-1 text-xl font-medium text-white/50">/20</span>
            </div>
          ) : (
            <span className="text-[3.6rem] leading-[0.9] font-semibold text-white/70">—</span>
          )}
          <div className="mb-1.5 flex flex-col gap-1.5">
            {delta !== null && (
              <span
                className={cn(
                  "inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.78rem] font-semibold",
                  delta >= 0 ? "bg-white/18 text-white" : "bg-rose-950/40 text-rose-100",
                )}
              >
                <Trending aria-hidden className="size-3.5" />
                {formatSigned(delta)} pts par rapport à la classe
              </span>
            )}
            <span className="text-[0.8rem] text-white/60">
              {gradeCount} note{gradeCount > 1 ? "s" : ""} sur {period.subjects.length} matière
              {period.subjects.length > 1 ? "s" : ""}
            </span>
          </div>
        </div>

        <div className="relative mt-5 flex flex-1 flex-col justify-end">
          <Sparkline
            data={chartValues}
            labels={chartLabels}
            height={132}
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
      </section>

      <section className="flex flex-col rounded-[1.75rem] border border-border bg-surface p-6 shadow-soft sm:p-7 lg:col-span-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-[0.95rem] font-semibold tracking-tight">Face à la classe</h2>
            <p className="mt-0.5 text-[0.78rem] text-muted">Comparaison sur {period.name.toLowerCase()}</p>
          </div>
          <span className="grid size-9 place-items-center rounded-xl bg-primary-soft text-primary">
            <Trending aria-hidden className="size-4.5" />
          </span>
        </div>

        <div className="mt-6 flex flex-col gap-5">
          <ComparisonBar label="Toi" value={average} percent={youPercent} barClass={TONE_BAR[tone]} valueClass={TONE_TEXT[tone]} />
          <ComparisonBar
            label="Moyenne de classe"
            value={classAverage}
            percent={classPercent}
            barClass="bg-foreground/25"
            valueClass="text-muted"
          />
        </div>

        {delta !== null ? (
          <div className="mt-6 rounded-2xl bg-surface-2/70 px-4 py-3.5 text-[0.84rem]/relaxed text-muted">
            {delta >= 0.05 ? (
              <>
                Tu es <span className="font-semibold text-foreground">{formatSigned(delta)} pts</span> au-dessus de la
                moyenne de classe.
              </>
            ) : delta <= -0.05 ? (
              <>
                Tu es <span className="font-semibold text-foreground">{formatSigned(delta)} pts</span> en dessous de la
                moyenne de classe.
              </>
            ) : (
              <>Tu es pile dans la moyenne de la classe.</>
            )}
          </div>
        ) : (
          <div className="mt-6 rounded-2xl bg-surface-2/70 px-4 py-3.5 text-[0.84rem]/relaxed text-muted">
            Ton service scolaire ne communique pas la moyenne de classe pour cette période.
          </div>
        )}

        <div className="mt-auto grid grid-cols-2 gap-2.5 pt-5">
          <div className="rounded-2xl border border-border bg-background/40 px-3.5 py-3">
            <p className="text-[0.68rem] font-medium tracking-wide text-muted uppercase">Meilleure matière</p>
            <p className="mt-0.5 truncate text-[0.9rem] font-semibold">
              {bestSubject ? getSubjectMeta(bestSubject.name).name : "—"}
            </p>
            <p className={cn("text-[0.78rem] font-semibold tabular-nums", bestSubject ? TONE_TEXT[scoreTone(bestSubject.average)] : "text-muted")}>
              {bestSubject ? `${formatDecimal(bestSubject.average)}/20` : ""}
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-background/40 px-3.5 py-3">
            <p className="text-[0.68rem] font-medium tracking-wide text-muted uppercase">Écart avec la classe</p>
            <p
              className={cn(
                "mt-0.5 text-[1.1rem] font-semibold tabular-nums",
                delta !== null && delta >= 0 ? "text-primary" : delta !== null ? "text-rose-500" : "text-muted",
              )}
            >
              {delta !== null ? `${formatSigned(delta)} pts` : "—"}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                    Notes qui font perdre / gagner des points              */
/* -------------------------------------------------------------------------- */

function GradeImpactPanel({
  impacts,
  onSelect,
}: {
  impacts: GradeImpact[];
  onSelect: (selection: GradeSelection) => void;
}) {
  const losing = impacts.filter((item) => item.impact <= -0.04).slice(0, 4);
  const gaining = [...impacts].filter((item) => item.impact >= 0.04).reverse().slice(0, 4);
  if (losing.length === 0 && gaining.length === 0) return null;

  return (
    <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <ImpactList
        title="Notes qui font perdre des points"
        subtitle="Les évaluations qui pèsent le plus sous ta moyenne"
        tone="loss"
        items={losing}
        onSelect={onSelect}
        empty="Aucune note sous ta moyenne pour l'instant."
      />
      <ImpactList
        title="Notes qui font gagner des points"
        subtitle="Les évaluations qui tirent ta moyenne vers le haut"
        tone="gain"
        items={gaining}
        onSelect={onSelect}
        empty="Aucune note au-dessus de ta moyenne pour l'instant."
      />
    </section>
  );
}

function ImpactList({
  title,
  subtitle,
  tone,
  items,
  onSelect,
  empty,
}: {
  title: string;
  subtitle: string;
  tone: "loss" | "gain";
  items: GradeImpact[];
  onSelect: (selection: GradeSelection) => void;
  empty: string;
}) {
  return (
    <div className="card-bloom flex flex-col rounded-[1.5rem] border border-border bg-surface p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-[0.95rem] font-semibold tracking-tight">{title}</h2>
          <p className="mt-0.5 text-[0.78rem] text-muted">{subtitle}</p>
        </div>
        <span
          className={cn(
            "grid size-9 shrink-0 place-items-center rounded-xl",
            tone === "loss" ? "bg-rose-500/10 text-rose-600 dark:text-rose-300" : "bg-primary-soft text-primary",
          )}
        >
          <Trending aria-hidden className={cn("size-4.5", tone === "loss" && "rotate-180")} />
        </span>
      </div>

      {items.length === 0 ? (
        <p className="mt-4 rounded-2xl border border-dashed border-border bg-background/40 px-4 py-5 text-center text-[0.8rem] text-muted">
          {empty}
        </p>
      ) : (
        <ul className="mt-4 flex flex-col gap-1.5">
          {items.map((item) => {
            const meta = getSubjectMeta(item.subjectName);
            return (
              <li key={item.key}>
                <button
                  type="button"
                  onClick={() => onSelect({ grade: item.grade, subjectName: item.subjectName })}
                  className="flex w-full items-center gap-3 rounded-2xl border border-border/70 bg-background/40 px-3 py-2.5 text-left transition-colors hover:border-foreground/15 hover:bg-surface-2/60"
                >
                  <span
                    className="grid size-9 shrink-0 place-items-center rounded-xl text-base"
                    style={{ backgroundColor: hexToRgba(meta.color, 0.13) }}
                    aria-hidden
                  >
                    {meta.emoji}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[0.84rem] font-semibold">
                      {item.grade.description || "Évaluation"}
                    </span>
                    <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[0.7rem] text-muted">
                      <span className="truncate">{meta.shortName}</span>
                      <span className="text-border">•</span>
                      <span>{formatDecimal(item.value20, 2)}/20</span>
                      {item.grade.date && (
                        <>
                          <span className="text-border">•</span>
                          <span className="first-letter:uppercase">{formatShortDate(item.grade.date)}</span>
                        </>
                      )}
                    </span>
                  </span>
                  <span
                    className={cn(
                      "shrink-0 rounded-full px-2.5 py-1 text-[0.74rem] font-semibold tabular-nums",
                      tone === "loss"
                        ? "bg-rose-500/10 text-rose-600 dark:text-rose-300"
                        : "bg-primary-soft text-primary-ink",
                    )}
                  >
                    {formatSigned(item.impact, 2)} pt
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function ComparisonBar({
  label,
  value,
  percent,
  barClass,
  valueClass,
}: {
  label: string;
  value: number | null;
  percent: number;
  barClass: string;
  valueClass: string;
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <span className="text-[0.84rem] font-medium">{label}</span>
        <span className={cn("text-[0.95rem] font-semibold tabular-nums", valueClass)}>
          {value !== null ? formatDecimal(value) : "—"}
          <span className="text-[0.7rem] font-medium text-muted">/20</span>
        </span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-surface-2">
        <div
          className={cn("h-full rounded-full transition-[width] duration-700 ease-out", barClass)}
          style={{ width: `${value !== null ? percent : 0}%` }}
        />
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                               Ligne de note                                */
/* -------------------------------------------------------------------------- */

function GradeRow({
  grade,
  color,
  impact,
  onSelect,
}: {
  grade: Grade;
  color: string;
  impact?: number;
  onSelect: () => void;
}) {
  const tone = scoreTone(grade.score, grade.outOf);
  const hasMinMax = grade.min !== null && grade.min !== undefined && grade.max !== null && grade.max !== undefined;
  return (
    <li>
      <button
        type="button"
        onClick={onSelect}
        aria-label={`Voir le détail de la note : ${grade.description || "Évaluation"}`}
        className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-xl px-2 py-3.5 text-left transition-colors hover:bg-surface-2/60 focus-visible:bg-surface-2/60 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary sm:grid-cols-[minmax(0,1fr)_88px_84px_20px] sm:gap-x-4"
      >
      <div className="min-w-0">
        <p className="text-[0.9rem] leading-snug font-medium">{grade.description || "Évaluation"}</p>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.74rem] text-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-1.5 rounded-full" style={{ backgroundColor: color }} aria-hidden />
            {grade.date ? <span className="first-letter:uppercase">{formatShortDate(grade.date)}</span> : "Date inconnue"}
          </span>
          <span className="text-border">•</span>
          <span>Coef. {formatDecimal(grade.coefficient, coefDigits(grade.coefficient))}</span>
          {grade.outOf !== 20 && (
            <>
              <span className="text-border">•</span>
              <span>Sur {grade.outOf}</span>
            </>
          )}
          {grade.isBonus && (
            <span className="rounded-full bg-primary-soft px-2 py-0.5 text-[0.66rem] font-semibold text-primary-ink">
              Bonus
            </span>
          )}
          {grade.isOptional && (
            <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[0.66rem] font-medium">Optionnel</span>
          )}
          {hasMinMax && (
            <span className="hidden lg:inline">
              Min {formatDecimal(grade.min, gradeDigits(grade.min as number))} · Max{" "}
              {formatDecimal(grade.max, gradeDigits(grade.max as number))}
            </span>
          )}
          {typeof impact === "number" && impact <= -0.04 && (
            <span className="rounded-full bg-rose-500/10 px-2 py-0.5 text-[0.66rem] font-semibold text-rose-600 tabular-nums dark:text-rose-300">
              {formatSigned(impact, 2)} pt
            </span>
          )}
        </p>
      </div>

      <div className="hidden text-right sm:block">
        {grade.classAverage !== null && grade.classAverage !== undefined ? (
          <>
            <p className="text-[0.84rem] font-medium text-muted tabular-nums">
              {formatDecimal(grade.classAverage, gradeDigits(grade.classAverage))}
            </p>
            <p className="text-[0.64rem] text-muted/80">moy. classe</p>
          </>
        ) : (
          <span className="text-[0.78rem] text-muted">—</span>
        )}
      </div>

      <div className="flex items-center justify-end gap-1.5">
        {grade.score !== null ? (
          <span
            className={cn(
              "inline-flex min-w-[68px] items-center justify-center rounded-full border px-3 py-1.5 text-[0.86rem] font-semibold tabular-nums",
              TONE_BADGE[tone],
            )}
          >
            {formatDecimal(grade.score, gradeDigits(grade.score))}
            <span className="ml-0.5 text-[0.68rem] font-medium opacity-65">/{grade.outOf}</span>
          </span>
        ) : (
          <span className="inline-flex min-w-[68px] items-center justify-center rounded-full bg-surface-2 px-3 py-1.5 text-[0.74rem] font-medium text-muted">
            {grade.status ?? "En attente"}
          </span>
        )}
        <ChevronRight aria-hidden className="hidden size-4 shrink-0 text-muted/50 sm:block" />
      </div>
      </button>
    </li>
  );
}

/* -------------------------------------------------------------------------- */
/*                           Détail d'une évaluation                          */
/* -------------------------------------------------------------------------- */

function GradeDetailDialog({
  selection,
  onClose,
}: {
  selection: { grade: Grade; subjectName: string } | null;
  onClose: () => void;
}) {
  const grade = selection?.grade ?? null;
  const meta = selection ? getSubjectMeta(selection.subjectName) : null;
  const tone = grade ? scoreTone(grade.score, grade.outOf) : "none";
  const scorePercent =
    grade && grade.score !== null ? Math.max(0, Math.min(100, (grade.score / (grade.outOf || 20)) * 100)) : 0;
  const classPercent =
    grade && grade.classAverage !== null && grade.classAverage !== undefined
      ? Math.max(0, Math.min(100, (grade.classAverage / (grade.outOf || 20)) * 100))
      : 0;
  const hasMinMax = grade?.min !== null && grade?.min !== undefined && grade?.max !== null && grade?.max !== undefined;

  return (
    <Modal
      open={selection !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      hideHeader
      title={grade?.description ?? "Détail de la note"}
      description={meta?.name ?? "Évaluation"}
      className="max-w-lg"
    >
      {grade && meta && (
        <div>
          <div
            className="relative flex items-center gap-4 px-6 pt-6 pb-5"
            style={{
              background: `linear-gradient(150deg, ${hexToRgba(meta.color, 0.24)}, ${hexToRgba(meta.color, 0.05)} 62%, transparent)`,
            }}
          >
            <div aria-hidden className="absolute inset-0 bg-grid opacity-[0.04]" />
            <span
              className="relative grid size-14 shrink-0 place-items-center rounded-2xl border border-white/15 text-2xl shadow-soft backdrop-blur-sm"
              style={{ backgroundColor: hexToRgba(meta.color, 0.18) }}
              aria-hidden
            >
              {meta.emoji}
            </span>
            <div className="relative min-w-0 flex-1">
              <p className="text-[0.68rem] font-semibold tracking-[0.14em] text-muted uppercase">{meta.name}</p>
              <h2 className="mt-1 text-[1.2rem] leading-tight font-semibold tracking-tight">
                {grade.description || "Évaluation"}
              </h2>
              <p className="mt-1 flex flex-wrap items-center gap-x-2 text-[0.8rem] text-muted">
                <Clock aria-hidden className="size-3.5" />
                {grade.date ? <span className="first-letter:uppercase">{formatShortDate(grade.date)}</span> : "Date inconnue"}
                <span className="text-border">•</span>
                <span>Coef. {formatDecimal(grade.coefficient, coefDigits(grade.coefficient))}</span>
              </p>
            </div>
          </div>

          <div className="px-6">
            <div className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-border bg-background/40 px-4 py-4">
              <div>
                <p className="text-[0.68rem] font-semibold tracking-[0.1em] text-muted uppercase">Ta note</p>
                {grade.score !== null ? (
                  <p className="mt-1 flex items-baseline gap-1">
                    <span className={cn("text-[2.6rem] leading-none font-semibold tracking-[-0.04em] tabular-nums", TONE_TEXT[tone])}>
                      {formatDecimal(grade.score, gradeDigits(grade.score))}
                    </span>
                    <span className="text-[1rem] font-medium text-muted">/{grade.outOf}</span>
                  </p>
                ) : (
                  <p className="mt-1 text-[1.2rem] font-semibold text-muted">{grade.status ?? "En attente"}</p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {grade.isBonus && (
                  <span className="rounded-full bg-primary-soft px-2.5 py-1 text-[0.7rem] font-semibold text-primary-ink">
                    Bonus
                  </span>
                )}
                {grade.isOptional && (
                  <span className="rounded-full bg-surface-2 px-2.5 py-1 text-[0.7rem] font-medium text-muted">
                    Optionnel
                  </span>
                )}
                {grade.score !== null && (
                  <span className={cn("rounded-full border px-3 py-1 text-[0.76rem] font-semibold", TONE_BADGE[tone])}>
                    {tone === "excellent"
                      ? "Excellente note"
                      : tone === "good"
                        ? "Solide"
                        : tone === "average"
                          ? "À consolider"
                          : "À retravailler"}
                  </span>
                )}
              </div>
            </div>

            {grade.score !== null && (
              <div className="mt-4 flex flex-col gap-3.5">
                <div>
                  <div className="mb-1.5 flex items-baseline justify-between gap-2 text-[0.82rem]">
                    <span className="font-medium">Toi</span>
                    <span className={cn("font-semibold tabular-nums", TONE_TEXT[tone])}>
                      {formatDecimal(grade.score, gradeDigits(grade.score))}/{grade.outOf}
                    </span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-surface-2">
                    <div className={cn("h-full rounded-full", TONE_BAR[tone])} style={{ width: `${scorePercent}%` }} />
                  </div>
                </div>
                {grade.classAverage !== null && grade.classAverage !== undefined && (
                  <div>
                    <div className="mb-1.5 flex items-baseline justify-between gap-2 text-[0.82rem]">
                      <span className="font-medium text-muted">Moyenne de la classe</span>
                      <span className="font-semibold text-muted tabular-nums">
                        {formatDecimal(grade.classAverage, gradeDigits(grade.classAverage))}/{grade.outOf}
                      </span>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-surface-2">
                      <div className="h-full rounded-full bg-foreground/25" style={{ width: `${classPercent}%` }} />
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              <GradeDetailTile label="Date" value={grade.date ? formatShortDate(grade.date) : "—"} capitalize />
              <GradeDetailTile label="Coefficient" value={formatDecimal(grade.coefficient, coefDigits(grade.coefficient))} />
              <GradeDetailTile label="Barème" value={`Sur ${grade.outOf}`} />
              {grade.classAverage !== null && grade.classAverage !== undefined && (
                <GradeDetailTile
                  label="Moyenne classe"
                  value={formatDecimal(grade.classAverage, gradeDigits(grade.classAverage))}
                />
              )}
              {hasMinMax && (
                <>
                  <GradeDetailTile label="Note minimale" value={formatDecimal(grade.min, gradeDigits(grade.min as number))} />
                  <GradeDetailTile label="Note maximale" value={formatDecimal(grade.max, gradeDigits(grade.max as number))} />
                </>
              )}
            </div>
          </div>

          <div className="mt-5 border-t border-border px-6 py-4">
            <Button variant="secondary" className="w-full" onClick={onClose}>
              Fermer
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}

function GradeDetailTile({ label, value, capitalize }: { label: string; value: string; capitalize?: boolean }) {
  return (
    <div className="rounded-2xl border border-border/70 bg-background/40 px-3.5 py-2.5">
      <p className="text-[0.64rem] font-semibold tracking-[0.08em] text-muted uppercase">{label}</p>
      <p className={cn("mt-0.5 truncate text-[0.88rem] font-medium", capitalize && "first-letter:uppercase")}>{value}</p>
    </div>
  );
}
