"use client";

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { addDays, format, isToday, parseISO } from "date-fns";
import { fr } from "date-fns/locale";
import {
  AlertTriangle,
  Calendar,
  ChevronRight,
  Clock,
  Grid,
  List,
  MapPin,
  User,
  Users,
} from "@getpapillon/papicons";
import { PageHeader } from "@/components/app/page-header";
import { EmptyState } from "@/components/app/empty-state";
import { WeekNav } from "@/components/app/week-nav";
import { CourseDialog } from "@/components/app/course-dialog";
import { Segmented } from "@/components/ui/segmented";
import { Button } from "@/components/ui/button";
import { getSubjectMeta, hexToRgba } from "@/lib/subjects";
import { COURSE_STATUS_LABEL, coursesForDay, isCourseNow } from "@/lib/stats";
import { cn, formatLongDate, formatTime, getWeekRange, isDateInWeek, minutesOfDay, weekKey } from "@/lib/utils";
import type { Course } from "@/lib/types";
import { useAppStore } from "@/stores/use-app-store";

const PX_PER_HOUR = 80;
const GUTTER = 58;
type ScheduleViewMode = "week" | "day";

export function ScheduleView() {
  const data = useAppStore((state) => state.data);
  const storeWeekStart = useAppStore((state) => state.weekStart);
  const courses = useAppStore((state) => state.weekTimetable);
  const weekLoading = useAppStore((state) => state.weekLoading);
  const weekError = useAppStore((state) => state.weekError);
  const loadWeek = useAppStore((state) => state.loadWeek);

  const [view, setView] = useState<ScheduleViewMode>("week");
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const todayKey = format(new Date(), "yyyy-MM-dd");
  const activeWeek = storeWeekStart ?? data?.weekStart ?? weekKey();
  const hasToday = isDateInWeek(new Date(), activeWeek);
  const [selectedDay, setSelectedDay] = useState<string>(hasToday ? todayKey : activeWeek);

  // Quand on change de semaine, on recale le jour sélectionné.
  useEffect(() => {
    setSelectedDay(isDateInWeek(new Date(), activeWeek) ? todayKey : activeWeek);
  }, [activeWeek, todayKey]);

  const days = useMemo(() => {
    const { start } = getWeekRange(activeWeek);
    const all = Array.from({ length: 7 }, (_, index) => addDays(start, index));
    return all.filter((day, index) => index < 5 || coursesForDay(courses, day).length > 0);
  }, [activeWeek, courses]);

  if (!data) return null;

  const isEmpty = courses.length === 0;
  const currentWeek = weekKey();

  return (
    <div>
      <PageHeader
        eyebrow="Planning"
        title="Emploi du temps"
        description="Tes cours de la semaine, heure par heure, avec les couleurs de chaque matière. Touche un cours pour voir les détails."
        actions={
          <>
            <WeekNav weekStart={activeWeek} loading={weekLoading} onNavigate={(next) => void loadWeek(next)} />
            <Segmented
              ariaLabel="Affichage de l'emploi du temps"
              options={[
                { value: "week", label: "Semaine", icon: <Grid aria-hidden className="size-4" /> },
                { value: "day", label: "Jour", icon: <List aria-hidden className="size-4" /> },
              ]}
              value={view}
              onChange={setView}
              size="sm"
              className="hidden lg:inline-flex"
            />
          </>
        }
      />

      {weekError && (
        <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-rose-500/20 bg-rose-500/8 px-4 py-3.5 sm:flex-row sm:items-center">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <AlertTriangle aria-hidden className="mt-0.5 size-4.5 shrink-0 text-rose-500" />
            <p className="text-[0.86rem]/relaxed text-rose-700 dark:text-rose-200">{weekError}</p>
          </div>
          <Button variant="secondary" size="sm" onClick={() => void loadWeek(activeWeek)}>
            Réessayer
          </Button>
        </div>
      )}

      {isEmpty && !weekLoading ? (
        <EmptyState
          icon={Calendar}
          title="Aucun cours cette semaine"
          description={
            activeWeek === currentWeek
              ? "Profite de cette semaine sans cours, ou jette un œil à la semaine prochaine."
              : "Rien n'est programmé pour cette semaine. Change de semaine pour voir tes cours."
          }
          action={
            activeWeek !== currentWeek ? (
              <Button variant="secondary" size="sm" onClick={() => void loadWeek(currentWeek)}>
                Revenir à cette semaine
              </Button>
            ) : undefined
          }
          className="py-16"
        />
      ) : (
        <>
          {/* Mobile : toujours en vue journée */}
          <div className="mx-auto w-full max-w-3xl lg:hidden">
            <DayAgenda
              days={days}
              courses={courses}
              selectedDay={selectedDay}
              onSelectDay={setSelectedDay}
              onSelectCourse={setSelectedCourse}
              loading={weekLoading}
            />
          </div>

          {/* Desktop : grille semaine ou vue journée */}
          {view === "week" ? (
            <div className="hidden lg:block">
              <WeekGrid
                days={days}
                courses={courses}
                weekStart={activeWeek}
                loading={weekLoading}
                onSelectCourse={setSelectedCourse}
                onSelectDay={(dayKey) => {
                  setSelectedDay(dayKey);
                  setView("day");
                }}
              />
            </div>
          ) : (
            <div className="mx-auto hidden w-full max-w-3xl lg:block">
              <DayAgenda
                days={days}
                courses={courses}
                selectedDay={selectedDay}
                onSelectDay={setSelectedDay}
                onSelectCourse={setSelectedCourse}
                loading={weekLoading}
              />
            </div>
          )}
        </>
      )}

      <CourseDialog course={selectedCourse} onClose={() => setSelectedCourse(null)} />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                            Grille hebdomadaire                             */
/* -------------------------------------------------------------------------- */

function WeekGrid({
  days,
  courses,
  weekStart,
  loading,
  onSelectCourse,
  onSelectDay,
}: {
  days: Date[];
  courses: Course[];
  weekStart: string;
  loading: boolean;
  onSelectCourse: (course: Course) => void;
  onSelectDay: (dayKey: string) => void;
}) {
  const now = new Date();
  const todayKey = format(now, "yyyy-MM-dd");
  const hasToday = isDateInWeek(now, weekStart);

  const startHours = courses.map((course) => parseISO(course.from).getHours());
  const endHours = courses.map((course) => {
    const end = parseISO(course.to);
    return end.getMinutes() > 0 ? end.getHours() + 1 : end.getHours();
  });
  const minHour = Math.min(8, ...startHours);
  const maxHour = Math.min(22, Math.max(18, ...endHours));
  const totalHeight = (maxHour - minHour) * PX_PER_HOUR;
  const hourLabels = Array.from({ length: maxHour - minHour + 1 }, (_, index) => minHour + index);
  const columns = `${GUTTER}px repeat(${days.length}, minmax(0, 1fr))`;

  const nowMinutes = minutesOfDay(now);
  const showNow = hasToday && nowMinutes >= minHour * 60 && nowMinutes <= maxHour * 60;
  const nowTop = ((nowMinutes - minHour * 60) / 60) * PX_PER_HOUR;

  return (
    <div className="tt-panel relative overflow-hidden rounded-[2rem]">
      <div className="overflow-x-auto">
        <div className="min-w-[780px]">
          {/* En-têtes des jours */}
          <div className="grid border-b border-border/60 bg-gradient-to-b from-surface-2/80 to-surface/25" style={{ gridTemplateColumns: columns }}>
            <div className="flex items-end justify-center px-2 pb-3.5 text-muted">
              <Clock aria-hidden className="size-4" />
            </div>
            {days.map((day) => {
              const key = format(day, "yyyy-MM-dd");
              const isTodayColumn = key === todayKey && hasToday;
              const count = coursesForDay(courses, day).length;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => onSelectDay(key)}
                  aria-label={`Voir la journée du ${formatLongDate(day)}`}
                  className={cn(
                    "group relative flex flex-col items-center gap-1 border-l border-border/45 px-2 py-3.5 transition-colors",
                    isTodayColumn ? "bg-primary/[0.045]" : "hover:bg-surface/60",
                  )}
                >
                  <span
                    className={cn(
                      "text-[0.66rem] font-semibold tracking-[0.1em] uppercase",
                      isTodayColumn ? "text-primary" : "text-muted",
                    )}
                  >
                    {format(day, "EEE", { locale: fr })}
                  </span>
                  <span
                    className={cn(
                      "grid size-9 place-items-center rounded-full text-[0.95rem] font-semibold tabular-nums transition-all duration-200",
                      isTodayColumn
                        ? "tt-head-today"
                        : "text-foreground group-hover:bg-surface group-hover:shadow-soft",
                    )}
                  >
                    {format(day, "d", { locale: fr })}
                  </span>
                  <span className={cn("text-[0.64rem] font-medium", isTodayColumn ? "text-primary" : "text-muted")}>
                    {format(day, "MMM", { locale: fr })}
                    {count > 0 ? ` · ${count}` : ""}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Corps de la grille */}
          <div className="relative">
            <div className="relative grid" style={{ gridTemplateColumns: columns }}>
              {/* Gouttière des heures */}
              <div className="relative" style={{ height: totalHeight }}>
                {hourLabels.map((hour) => (
                  <span
                    key={hour}
                    className="absolute right-3.5 text-[0.68rem] font-medium text-muted/85 tabular-nums"
                    style={{
                      top: (hour - minHour) * PX_PER_HOUR,
                      transform:
                        hour === maxHour
                          ? "translateY(calc(-100% - 4px))"
                          : hour === minHour
                            ? "translateY(4px)"
                            : "translateY(-50%)",
                    }}
                  >
                    {hour}:00
                  </span>
                ))}
              </div>

              {days.map((day) => {
                const key = format(day, "yyyy-MM-dd");
                const isTodayColumn = key === todayKey && hasToday;
                const dayCourses = coursesForDay(courses, day);
                return (
                  <div
                    key={key}
                    className={cn("relative border-l border-border/40", isTodayColumn && "bg-primary/[0.03] dark:bg-primary/[0.05]")}
                    style={{
                      height: totalHeight,
                      backgroundImage: `repeating-linear-gradient(to bottom, transparent 0, transparent ${PX_PER_HOUR - 1}px, color-mix(in oklab, var(--border) 58%, transparent) ${PX_PER_HOUR - 1}px, color-mix(in oklab, var(--border) 58%, transparent) ${PX_PER_HOUR}px)`,
                    }}
                  >
                    {dayCourses.map((course) => (
                      <WeekCourseBlock
                        key={course.id}
                        course={course}
                        minHour={minHour}
                        maxHour={maxHour}
                        onSelect={onSelectCourse}
                      />
                    ))}
                  </div>
                );
              })}
            </div>

            {/* Indicateur d'heure actuelle : filet lumineux assorti à l'accent */}
            {showNow && (
              <div className="tt-now" style={{ top: nowTop }} aria-hidden>
                <span className="tt-now-line">
                  <span className="tt-now-badge">{format(now, "HH:mm")}</span>
                  <span className="tt-now-dot" />
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {loading && (
        <div className="absolute inset-0 z-40 grid place-items-center bg-background/55 backdrop-blur-[2px]">
          <div className="flex items-center gap-3 rounded-full border border-border bg-surface px-4 py-2.5 text-[0.84rem] font-medium shadow-lifted">
            <span className="size-4 animate-spin rounded-full border-2 border-primary/25 border-t-primary" />
            Chargement de la semaine…
          </div>
        </div>
      )}
    </div>
  );
}

function WeekCourseBlock({
  course,
  minHour,
  maxHour,
  onSelect,
}: {
  course: Course;
  minHour: number;
  maxHour: number;
  onSelect: (course: Course) => void;
}) {
  const start = parseISO(course.from);
  const end = parseISO(course.to);
  const startMinutes = start.getHours() * 60 + start.getMinutes();
  const endMinutes = end.getHours() * 60 + end.getMinutes();
  const rangeStart = minHour * 60;
  const rangeEnd = maxHour * 60;
  if (endMinutes <= rangeStart || startMinutes >= rangeEnd) return null;

  const clampedStart = Math.max(startMinutes, rangeStart);
  const clampedEnd = Math.min(endMinutes, rangeEnd);
  const top = ((clampedStart - rangeStart) / 60) * PX_PER_HOUR;
  const height = Math.max(38, ((clampedEnd - clampedStart) / 60) * PX_PER_HOUR);
  const meta = getSubjectMeta(course.subject);
  const canceled = course.status === "canceled";
  const live = isCourseNow(course) && !canceled;
  const compact = height < 58;
  const showRoom = height >= 92 && Boolean(course.room || course.teacher);
  const showStatus = height >= 118 && Boolean(course.status) && !live;

  return (
    <button
      type="button"
      onClick={() => onSelect(course)}
      title={`${meta.name} · ${formatTime(course.from)} – ${formatTime(course.to)}${course.room ? ` · ${course.room}` : ""}${course.teacher ? ` · ${course.teacher}` : ""}`}
      className={cn(
        "tt-block right-1.5 left-1.5 px-2.5 py-2 focus-visible:z-30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
        compact && "justify-center px-2 py-1",
        canceled && "tt-block-canceled",
        live && "tt-block-live",
      )}
      style={{ top, height, "--tt-color": meta.color } as CSSProperties}
    >
      {compact ? (
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="shrink-0 text-[0.82rem] leading-none" aria-hidden>
            {meta.emoji}
          </span>
          <span
            className={cn(
              "truncate text-[0.76rem] leading-tight font-semibold tracking-tight",
              canceled && "text-muted line-through",
            )}
          >
            {meta.shortName}
          </span>
          <span className="ml-auto shrink-0 text-[0.62rem] font-medium text-muted tabular-nums">
            {formatTime(course.from)}
          </span>
        </span>
      ) : (
        <>
          <span className="flex min-w-0 items-center gap-1.5">
            <span
              className="grid size-5 shrink-0 place-items-center rounded-md text-[0.72rem] leading-none"
              style={{ backgroundColor: hexToRgba(meta.color, 0.2) }}
              aria-hidden
            >
              {meta.emoji}
            </span>
            <span
              className={cn(
                "truncate text-[0.8rem] leading-tight font-semibold tracking-tight",
                canceled && "text-muted line-through",
              )}
            >
              {meta.shortName}
            </span>
          </span>
          <span className="mt-0.5 truncate text-[0.66rem] leading-tight font-semibold text-muted tabular-nums">
            {formatTime(course.from)} – {formatTime(course.to)}
          </span>
          {showRoom && (
            <span className="mt-0.5 truncate text-[0.65rem] leading-tight text-muted">
              {[course.room, course.teacher].filter(Boolean).join(" · ")}
            </span>
          )}
          {live && height >= 76 && (
            <span className="mt-auto inline-flex w-fit items-center gap-1 rounded-full bg-primary px-1.5 py-0.5 text-[0.56rem] font-semibold text-on-primary">
              <span className="size-1 animate-pulse-dot rounded-full bg-white" />
              En cours
            </span>
          )}
          {showStatus && (
            <span
              className={cn(
                "mt-auto inline-flex w-fit rounded-full bg-background/75 px-1.5 py-0.5 text-[0.56rem] font-semibold backdrop-blur-sm",
                canceled ? "text-rose-600 dark:text-rose-300" : "text-foreground/80",
              )}
            >
              {COURSE_STATUS_LABEL[course.status!]}
            </span>
          )}
        </>
      )}
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/*                            Vue journée (agenda)                            */
/* -------------------------------------------------------------------------- */

function DayAgenda({
  days,
  courses,
  selectedDay,
  onSelectDay,
  onSelectCourse,
  loading,
}: {
  days: Date[];
  courses: Course[];
  selectedDay: string;
  onSelectDay: (day: string) => void;
  onSelectCourse: (course: Course) => void;
  loading: boolean;
}) {
  const selectedDate = parseISO(selectedDay);
  const dayCourses = coursesForDay(courses, selectedDate);

  return (
    <div className="flex flex-col gap-4">
      {/* Sélecteur de jour */}
      <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {days.map((day) => {
          const key = format(day, "yyyy-MM-dd");
          const active = key === selectedDay;
          const today = isToday(day);
          const count = coursesForDay(courses, day).length;
          return (
            <button
              key={key}
              type="button"
              onClick={() => onSelectDay(key)}
              aria-pressed={active}
              aria-label={`${formatLongDate(day)}${count > 0 ? `, ${count} cours` : ""}`}
              className="tt-day-pill relative flex min-w-[70px] flex-1 flex-col items-center gap-0.5 rounded-[1.15rem] px-2 py-2.5"
            >
              <span
                className={cn(
                  "text-[0.64rem] font-semibold tracking-[0.08em] uppercase",
                  active ? "text-[color:var(--on-primary)] opacity-70" : today ? "text-primary" : "text-muted",
                )}
              >
                {format(day, "EEE", { locale: fr })}
              </span>
              <span
                className={cn(
                  "text-[1.08rem] leading-tight font-semibold tabular-nums",
                  active ? "text-[color:var(--on-primary)]" : "text-foreground",
                )}
              >
                {format(day, "d", { locale: fr })}
              </span>
              <span
                className={cn(
                  "mt-0.5 flex items-center gap-1 text-[0.58rem] font-medium",
                  active ? "text-[color:var(--on-primary)] opacity-70" : "text-muted",
                )}
              >
                {count > 0 ? (
                  <>
                    <span className={cn("size-1 rounded-full", active ? "bg-current" : "bg-primary")} aria-hidden />
                    {count} cours
                  </>
                ) : (
                  <span className="opacity-0">libre</span>
                )}
              </span>
            </button>
          );
        })}
        {loading && (
          <span className="mt-3 size-4 shrink-0 animate-spin self-start rounded-full border-2 border-primary/25 border-t-primary" />
        )}
      </div>

      <div className="flex items-center justify-between gap-2 px-1">
        <h2 className="text-[1.02rem] font-semibold tracking-tight first-letter:uppercase">
          {formatLongDate(selectedDay)}
        </h2>
        <span className="shrink-0 rounded-full bg-surface-2 px-2.5 py-1 text-[0.74rem] font-medium text-muted">
          {dayCourses.length} cours
        </span>
      </div>

      {dayCourses.length === 0 ? (
        <EmptyState
          compact
          icon={Calendar}
          title="Aucun cours ce jour-là"
          description="Une journée libre, profites-en pour réviser ou souffler."
        />
      ) : (
        <ol className="flex flex-col gap-2.5">
          {dayCourses.map((course) => {
            const meta = getSubjectMeta(course.subject);
            const canceled = course.status === "canceled";
            const live = isCourseNow(course) && !canceled;
            return (
              <li key={course.id}>
                <button
                  type="button"
                  onClick={() => onSelectCourse(course)}
                  className={cn(
                    "tt-agenda-card group relative flex w-full items-stretch gap-3 overflow-hidden rounded-[1.35rem] p-4 text-left sm:gap-4",
                    live && "ring-1 ring-primary/45",
                    canceled && "opacity-70",
                  )}
                  style={{ "--tt-color": meta.color } as CSSProperties}
                >
                  <span
                    className="absolute inset-y-4 left-0 w-[3px] rounded-r-full"
                    style={{ backgroundColor: meta.color, opacity: canceled ? 0.4 : 1 }}
                    aria-hidden
                  />
                  <span className="flex w-12 shrink-0 flex-col items-end justify-center pl-1">
                    <span className="text-[0.92rem] leading-tight font-semibold tabular-nums">
                      {formatTime(course.from)}
                    </span>
                    <span className="text-[0.74rem] text-muted tabular-nums">{formatTime(course.to)}</span>
                  </span>
                  <span
                    className={cn(
                      "grid size-12 shrink-0 place-items-center self-center rounded-2xl text-[1.35rem] shadow-soft",
                      canceled && "grayscale-[40%]",
                    )}
                    style={{
                      backgroundColor: hexToRgba(meta.color, 0.16),
                      border: `1px solid ${hexToRgba(meta.color, 0.22)}`,
                    }}
                    aria-hidden
                  >
                    {meta.emoji}
                  </span>
                  <span className="min-w-0 flex-1 self-center">
                    <span className="flex flex-wrap items-center gap-2">
                      <span
                        className={cn(
                          "text-[1rem] leading-tight font-semibold tracking-tight",
                          canceled && "text-muted line-through",
                        )}
                      >
                        {meta.name}
                      </span>
                      {live && (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-primary px-2 py-0.5 text-[0.64rem] font-semibold text-on-primary">
                          <span className="size-1.5 animate-pulse-dot rounded-full bg-white" />
                          En cours
                        </span>
                      )}
                      {!live && course.status && (
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[0.64rem] font-semibold",
                            canceled
                              ? "bg-rose-500/12 text-rose-600 dark:text-rose-300"
                              : "bg-amber-500/15 text-amber-700 dark:text-amber-300",
                          )}
                        >
                          {COURSE_STATUS_LABEL[course.status]}
                        </span>
                      )}
                    </span>
                    <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.79rem] text-muted">
                      {course.room && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin aria-hidden className="size-3.5" />
                          {course.room}
                        </span>
                      )}
                      {course.teacher && (
                        <span className="inline-flex items-center gap-1">
                          <User aria-hidden className="size-3.5" />
                          {course.teacher}
                        </span>
                      )}
                      {course.group && (
                        <span className="inline-flex items-center gap-1">
                          <Users aria-hidden className="size-3.5" />
                          {course.group}
                        </span>
                      )}
                    </span>
                    {course.notes && <span className="mt-1.5 block text-[0.78rem] text-muted italic">{course.notes}</span>}
                  </span>
                  <ChevronRight
                    aria-hidden
                    className="size-4.5 shrink-0 self-center text-muted/50 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-muted"
                  />
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
