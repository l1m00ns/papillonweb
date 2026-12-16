import { differenceInCalendarDays, format, isSameDay, parseISO, startOfDay } from "date-fns";
import { fr } from "date-fns/locale";
import type { Course, Grade, Homework, Period, SchoolData } from "@/lib/types";
import { demoAverageHistory } from "@/lib/demo-data";
import { normalizeTo20 } from "@/lib/utils";

export type ScoreTone = "excellent" | "good" | "average" | "low" | "none";

/* -------------------------------------------------------------------------- */
/*                                   Notes                                    */
/* -------------------------------------------------------------------------- */

export function getPeriodById(data: SchoolData | null, periodId: string | null): Period | null {
  if (!data || data.periods.length === 0) return null;
  return data.periods.find((period) => period.id === periodId) ?? data.periods[0] ?? null;
}

export function scoreTone(score: number | null | undefined, outOf = 20): ScoreTone {
  if (score === null || score === undefined || !Number.isFinite(score)) return "none";
  const normalized = normalizeTo20(score, outOf || 20);
  if (normalized >= 16) return "excellent";
  if (normalized >= 12) return "good";
  if (normalized >= 9) return "average";
  return "low";
}

export function averageTone(average: number | null | undefined): ScoreTone {
  if (average === null || average === undefined || !Number.isFinite(average)) return "none";
  if (average >= 15) return "excellent";
  if (average >= 12) return "good";
  if (average >= 9) return "average";
  return "low";
}

export const TONE_BADGE: Record<ScoreTone, string> = {
  excellent: "border-primary/15 bg-primary-soft text-primary-ink",
  good: "border-sky-500/15 bg-sky-500/10 text-sky-700 dark:text-sky-300",
  average: "border-amber-500/20 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  low: "border-rose-500/15 bg-rose-500/10 text-rose-700 dark:text-rose-300",
  none: "border-transparent bg-surface-2 text-muted",
};

export const TONE_BAR: Record<ScoreTone, string> = {
  excellent: "bg-primary",
  good: "bg-sky-500",
  average: "bg-amber-500",
  low: "bg-rose-500",
  none: "bg-border",
};

export const TONE_TEXT: Record<ScoreTone, string> = {
  excellent: "text-primary",
  good: "text-sky-600 dark:text-sky-300",
  average: "text-amber-600 dark:text-amber-300",
  low: "text-rose-600 dark:text-rose-300",
  none: "text-muted",
};

/** Historique cumulé de la moyenne à partir d'une période. */
export function computeAverageHistory(period: Period): Array<{ date: string; value: number }> {
  const allGrades = period.subjects
    .flatMap((subject) =>
      subject.grades
        .filter((grade) => grade.score !== null && Number.isFinite(grade.score) && grade.date && !grade.isOptional)
        .map((grade) => ({ grade, subjectCoef: grade.coefficient > 0 ? grade.coefficient : 1 })),
    )
    .filter(({ grade }) => grade.score !== null && grade.date)
    .sort((a, b) => (a.grade.date ?? "").localeCompare(b.grade.date ?? ""));

  let total = 0;
  let weight = 0;
  const points: Array<{ date: string; value: number }> = [];
  for (const { grade, subjectCoef } of allGrades) {
    if (grade.isBonus) continue;
    const coef = subjectCoef * (grade.coefficient > 0 ? grade.coefficient : 1);
    total += normalizeTo20(grade.score as number, grade.outOf || 20) * coef;
    weight += coef;
    if (weight > 0 && grade.date) {
      points.push({ date: grade.date, value: Math.round((total / weight) * 100) / 100 });
    }
  }
  return points;
}

export function getAverageHistory(data: SchoolData | null, period: Period | null): Array<{ date: string; value: number }> {
  if (!period) return [];
  if (data?.demo) return demoAverageHistory(period);
  return computeAverageHistory(period);
}

export function subjectWeightedAverage(grades: Grade[]): number | null {
  let total = 0;
  let weight = 0;
  for (const grade of grades) {
    if (grade.score === null || !Number.isFinite(grade.score) || grade.isOptional || grade.isBonus) continue;
    const coefficient = grade.coefficient > 0 ? grade.coefficient : 1;
    total += normalizeTo20(grade.score, grade.outOf || 20) * coefficient;
    weight += coefficient;
  }
  if (weight <= 0) return null;
  return Math.round((total / weight) * 100) / 100;
}

/** Impact de chaque note sur la moyenne pondérée de la période (en points). */
export interface GradeImpact {
  key: string;
  grade: Grade;
  subjectId: string;
  subjectName: string;
  value20: number;
  coefficient: number;
  /** Contribution à la moyenne : négatif = la note fait perdre des points, positif = elle en fait gagner. */
  impact: number;
}

export function computeGradeImpacts(period: Period): GradeImpact[] {
  const rows = period.subjects.flatMap((subject) =>
    subject.grades
      .filter(
        (grade) =>
          grade.score !== null &&
          Number.isFinite(grade.score) &&
          !grade.isBonus &&
          !grade.isOptional,
      )
      .map((grade) => {
        const value20 = normalizeTo20(grade.score as number, grade.outOf || 20);
        const coefficient = grade.coefficient > 0 ? grade.coefficient : 1;
        return {
          key: `${subject.id}-${grade.id}`,
          grade,
          subjectId: subject.id,
          subjectName: subject.name,
          value20,
          coefficient,
        };
      }),
  );
  const totalCoef = rows.reduce((total, row) => total + row.coefficient, 0);
  if (totalCoef <= 0) return [];
  const weightedAverage = rows.reduce((total, row) => total + row.value20 * row.coefficient, 0) / totalCoef;
  return rows
    .map((row) => ({
      ...row,
      impact: Math.round(((row.value20 - weightedAverage) * row.coefficient * 100) / totalCoef) / 100,
    }))
    .sort((a, b) => a.impact - b.impact);
}

export function sortGrades(grades: Grade[]): Grade[] {
  return [...grades].sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
}

/* -------------------------------------------------------------------------- */
/*                                  Cours                                     */
/* -------------------------------------------------------------------------- */

export function coursesForDay(courses: Course[], day: Date): Course[] {
  return courses
    .filter((course) => isSameDay(parseISO(course.from), day))
    .sort((a, b) => a.from.localeCompare(b.from));
}

export function isCourseNow(course: Course, now: Date = new Date()): boolean {
  const start = parseISO(course.from).getTime();
  const end = parseISO(course.to).getTime();
  const current = now.getTime();
  return current >= start && current < end;
}

export function isCoursePast(course: Course, now: Date = new Date()): boolean {
  return parseISO(course.to).getTime() <= now.getTime();
}

/** Prochain cours non annulé à partir de maintenant (dans les cours fournis). */
export function getNextCourse(courses: Course[], now: Date = new Date()): Course | null {
  return (
    [...courses]
      .filter((course) => course.status !== "canceled" && parseISO(course.to).getTime() > now.getTime())
      .sort((a, b) => a.from.localeCompare(b.from))[0] ?? null
  );
}

/** Regroupe des éléments datés par jour (clé yyyy-MM-dd) dans l'ordre chronologique. */
export function groupByDay<T>(items: T[], getIsoDate: (item: T) => string): Array<{ day: string; items: T[] }> {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const iso = getIsoDate(item);
    if (!iso) continue;
    const date = parseISO(iso);
    if (Number.isNaN(date.getTime())) continue;
    const key = format(startOfDay(date), "yyyy-MM-dd");
    const list = map.get(key) ?? [];
    list.push(item);
    map.set(key, list);
  }
  return [...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, list]) => ({ day, items: list }));
}

export const COURSE_STATUS_LABEL: Record<NonNullable<Course["status"]>, string> = {
  canceled: "Annulé",
  edited: "Contenu modifié",
  evaluated: "Évaluation",
  online: "En ligne",
  modified: "Modifié",
};

/* -------------------------------------------------------------------------- */
/*                                  Devoirs                                   */
/* -------------------------------------------------------------------------- */

export interface HomeworkStats {
  total: number;
  done: number;
  remaining: number;
  percent: number;
  forToday: number;
  forTomorrow: number;
}

export function getHomeworkStats(homework: Homework[]): HomeworkStats {
  const total = homework.length;
  const done = homework.filter((item) => item.done).length;
  const remaining = total - done;
  const today = startOfDay(new Date());
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  let forToday = 0;
  let forTomorrow = 0;
  for (const item of homework) {
    if (item.done) continue;
    const due = startOfDay(parseISO(item.dueDate));
    if (isSameDay(due, today)) forToday += 1;
    else if (isSameDay(due, tomorrow)) forTomorrow += 1;
  }
  return {
    total,
    done,
    remaining,
    percent: total > 0 ? Math.round((done / total) * 100) : 0,
    forToday,
    forTomorrow,
  };
}

export function sortHomework(homework: Homework[]): Homework[] {
  return [...homework].sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    return a.dueDate.localeCompare(b.dueDate);
  });
}

export function formatDueLabel(iso: string, now: Date = new Date()): string {
  const due = startOfDay(parseISO(iso));
  const today = startOfDay(now);
  const diff = differenceInCalendarDays(due, today);
  if (diff === -1) return "En retard — hier";
  if (diff < -1) return `En retard — ${format(due, "d MMM", { locale: fr })}`;
  if (diff === 0) return "Pour aujourd'hui";
  if (diff === 1) return "Pour demain";
  if (diff > 1 && diff < 7) {
    const label = format(due, "EEEE d MMMM", { locale: fr });
    return `Pour ${label}`;
  }
  return `Pour le ${format(due, "d MMMM", { locale: fr })}`;
}

export function formatDayHeading(dayKey: string, now: Date = new Date()): string {
  const date = parseISO(dayKey);
  const today = startOfDay(now);
  const diff = differenceInCalendarDays(startOfDay(date), today);
  if (diff === 0) return "Aujourd'hui";
  if (diff === 1) return "Demain";
  if (diff === -1) return "Hier";
  return format(date, "EEEE d MMMM", { locale: fr });
}

export function formatDateChip(dayKey: string): string {
  return format(parseISO(dayKey), "d MMM", { locale: fr });
}

/* -------------------------------------------------------------------------- */
/*                                   Format                                   */
/* -------------------------------------------------------------------------- */

const decimalFormatters = new Map<number, Intl.NumberFormat>();

export function formatDecimal(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  let formatter = decimalFormatters.get(digits);
  if (!formatter) {
    formatter = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: digits, maximumFractionDigits: digits });
    decimalFormatters.set(digits, formatter);
  }
  return formatter.format(value);
}

export function formatSigned(value: number, digits = 2): string {
  if (!Number.isFinite(value)) return "—";
  const formatted = formatDecimal(Math.abs(value), digits);
  if (Math.abs(value) < 0.005) return "±0";
  return `${value > 0 ? "+" : "−"}${formatted}`;
}

export function pluralize(count: number, singular: string, plural?: string): string {
  return `${count} ${count > 1 ? (plural ?? `${singular}s`) : singular}`;
}
