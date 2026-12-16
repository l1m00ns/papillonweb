"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Calendar,
  Check,
  CheckCircle,
  Clock,
  Folder,
  Tasks,
} from "@getpapillon/papicons";
import { PageHeader } from "@/components/app/page-header";
import { EmptyState } from "@/components/app/empty-state";
import { WeekNav } from "@/components/app/week-nav";
import { Segmented } from "@/components/ui/segmented";
import { ProgressRing } from "@/components/ui/progress-ring";
import { Button } from "@/components/ui/button";
import { useToggleHomework } from "@/hooks/use-toggle-homework";
import { getSubjectMeta, hexToRgba } from "@/lib/subjects";
import {
  formatDateChip,
  formatDayHeading,
  formatDueLabel,
  getHomeworkStats,
  groupByDay,
  sortHomework,
} from "@/lib/stats";
import { cn, weekKey } from "@/lib/utils";
import type { Homework, HomeworkAttachment } from "@/lib/types";
import { useAppStore } from "@/stores/use-app-store";

type HomeworkFilter = "todo" | "done" | "all";

export function HomeworkView() {
  const data = useAppStore((state) => state.data);
  const storeWeekStart = useAppStore((state) => state.weekStart);
  const homework = useAppStore((state) => state.weekHomework);
  const weekLoading = useAppStore((state) => state.weekLoading);
  const weekError = useAppStore((state) => state.weekError);
  const loadWeek = useAppStore((state) => state.loadWeek);

  const [filter, setFilter] = useState<HomeworkFilter>("todo");
  const [evalOnly, setEvalOnly] = useState(false);

  if (!data) return null;

  const activeWeek = storeWeekStart ?? data.weekStart;
  const currentWeek = weekKey();
  const stats = getHomeworkStats(homework);
  const evalCount = homework.filter((item) => item.isEvaluation).length;

  const visible = homework
    .filter((item) => (filter === "all" ? true : filter === "todo" ? !item.done : item.done))
    .filter((item) => !evalOnly || item.isEvaluation);
  const hasActiveFilter = filter !== "all" || evalOnly;
  const groups = groupByDay(sortHomework(visible), (item) => item.dueDate);

  function resetFilters() {
    setFilter("all");
    setEvalOnly(false);
  }

  const emptyState = (() => {
    if (homework.length === 0) {
      return (
        <EmptyState
          icon={Calendar}
          title="Aucun devoir cette semaine"
          description={
            activeWeek === currentWeek
              ? "Rien n'est prévu pour l'instant. Profite de ton temps libre !"
              : "Cette semaine ne contient aucun devoir. Change de semaine pour en voir d'autres."
          }
          action={
            activeWeek !== currentWeek ? (
              <Button variant="secondary" size="sm" onClick={() => void loadWeek(currentWeek)}>
                Revenir à cette semaine
              </Button>
            ) : undefined
          }
          className="py-14"
        />
      );
    }
    if (visible.length === 0) {
      if (evalOnly && filter === "todo" && stats.remaining === 0) {
        return (
          <EmptyState
            icon={CheckCircle}
            title="Tout est fait pour cette semaine !"
            description="Tu as terminé tous tes devoirs. Bravo, profite de ton temps libre."
            action={
              <Button variant="secondary" size="sm" onClick={() => setFilter("all")}>
                Voir les devoirs terminés
              </Button>
            }
          />
        );
      }
      if (filter === "todo" && !evalOnly) {
        return (
          <EmptyState
            icon={CheckCircle}
            title="Tout est fait pour cette semaine !"
            description="Tu as terminé tous tes devoirs. Bravo, profite de ton temps libre."
            action={
              <Button variant="secondary" size="sm" onClick={() => setFilter("all")}>
                Voir les devoirs terminés
              </Button>
            }
          />
        );
      }
      return (
        <EmptyState
          icon={Tasks}
          title="Rien à afficher"
          description={
            evalOnly && filter === "done"
              ? "Tu n'as pas encore terminé d'évaluation."
              : "Aucun devoir ne correspond à ces filtres."
          }
          action={
            hasActiveFilter ? (
              <Button variant="secondary" size="sm" onClick={resetFilters}>
                Réinitialiser les filtres
              </Button>
            ) : undefined
          }
        />
      );
    }
    return null;
  })();

  return (
    <div>
      <PageHeader
        eyebrow="Travail personnel"
        title="Devoirs"
        description="Coche ce que tu as fait : tes devoirs restent synchronisés avec ton service scolaire."
        actions={<WeekNav weekStart={activeWeek} loading={weekLoading} onNavigate={(next) => void loadWeek(next)} />}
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

      {stats.total > 0 && (
        <section className="mb-5 flex flex-col gap-5 rounded-[1.75rem] border border-border bg-surface p-5 shadow-soft sm:flex-row sm:items-center sm:p-6">
          <ProgressRing
            value={stats.percent}
            size={86}
            strokeWidth={7}
            className="text-primary"
            trackClassName="text-primary"
            label={`${stats.percent} % des devoirs terminés`}
          >
            <span className="text-[1.05rem] font-semibold tabular-nums">{stats.percent}%</span>
          </ProgressRing>

          <div className="min-w-0 flex-1">
            <p className="text-[0.68rem] font-semibold tracking-[0.14em] text-primary uppercase">Avancement</p>
            <h2 className="mt-0.5 text-[1.1rem] font-semibold tracking-tight">Le travail de la semaine</h2>
            <p className="mt-1 text-[0.86rem]/relaxed text-muted">
              <span className="font-semibold text-foreground">{stats.done}</span> devoir{stats.done > 1 ? "s" : ""}{" "}
              terminé{stats.done > 1 ? "s" : ""} sur {stats.total}
              {stats.remaining > 0
                ? ` · ${stats.remaining} restant${stats.remaining > 1 ? "s" : ""}`
                : " · tout est terminé"}
            </p>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface-2">
              <div
                className="h-full rounded-full bg-primary transition-[width] duration-500"
                style={{ width: `${stats.percent}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:w-[260px]">
            <ProgressTile label="Aujourd'hui" value={stats.forToday} tone="rose" />
            <ProgressTile label="Demain" value={stats.forTomorrow} tone="amber" />
            <ProgressTile label="Évaluations" value={evalCount} tone="primary" />
          </div>
        </section>
      )}

      {homework.length > 0 && (
        <div className="mb-5 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <Segmented
            ariaLabel="Filtrer les devoirs"
            options={[
              {
                value: "todo",
                label: (
                  <>
                    À faire
                    <span className="text-[0.74rem] font-semibold opacity-60 tabular-nums">{stats.remaining}</span>
                  </>
                ),
              },
              {
                value: "done",
                label: (
                  <>
                    Terminés
                    <span className="text-[0.74rem] font-semibold opacity-60 tabular-nums">{stats.done}</span>
                  </>
                ),
              },
              {
                value: "all",
                label: (
                  <>
                    Tous
                    <span className="text-[0.74rem] font-semibold opacity-60 tabular-nums">{stats.total}</span>
                  </>
                ),
              },
            ]}
            value={filter}
            onChange={setFilter}
            size="sm"
            className="self-start sm:self-auto"
          />

          <button
            type="button"
            onClick={() => setEvalOnly((value) => !value)}
            aria-pressed={evalOnly}
            className={cn(
              "inline-flex h-10 w-fit items-center gap-2 rounded-full border px-3.5 text-[0.82rem] font-medium transition-colors",
              evalOnly
                ? "border-amber-500/40 bg-amber-500/12 text-amber-700 dark:text-amber-300"
                : "border-border bg-surface text-muted shadow-soft hover:bg-surface-2 hover:text-foreground",
            )}
          >
            <AlertTriangle aria-hidden className="size-4" />
            Évaluations uniquement
            {evalCount > 0 && (
              <span className="rounded-full bg-background/60 px-1.5 py-0.5 text-[0.68rem] font-semibold tabular-nums">
                {evalCount}
              </span>
            )}
          </button>
        </div>
      )}

      {weekLoading && homework.length === 0 ? (
        <div className="flex items-center justify-center gap-3 rounded-[1.75rem] border border-border bg-surface px-4 py-16 text-sm font-medium text-muted shadow-soft">
          <span className="size-4 animate-spin rounded-full border-2 border-primary/25 border-t-primary" />
          Chargement des devoirs…
        </div>
      ) : emptyState ? (
        emptyState
      ) : (
        <div className={cn("flex flex-col gap-6 transition-opacity", weekLoading && "pointer-events-none opacity-55")}>
          {groups.map((group) => (
            <section key={group.day}>
              <div className="mb-2.5 flex items-center gap-2.5 px-1">
                <h2 className="text-[0.92rem] font-semibold tracking-tight first-letter:uppercase">
                  {formatDayHeading(group.day)}
                </h2>
                <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[0.7rem] font-medium text-muted">
                  {formatDateChip(group.day)}
                </span>
                <span className="h-px flex-1 bg-border" aria-hidden />
                <span className="text-[0.72rem] text-muted">
                  {group.items.length} devoir{group.items.length > 1 ? "s" : ""}
                </span>
              </div>
              <ul className="flex flex-col gap-2.5">
                {group.items.map((item) => (
                  <HomeworkRow key={item.id} item={item} />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

function ProgressTile({ label, value, tone }: { label: string; value: number; tone: "rose" | "amber" | "primary" }) {
  return (
    <div className="rounded-2xl bg-surface-2/70 px-2 py-2.5 text-center">
      <p
        className={cn(
          "text-[1.15rem] leading-tight font-semibold tabular-nums",
          value > 0 && tone === "rose" && "text-rose-600 dark:text-rose-300",
          value > 0 && tone === "amber" && "text-amber-600 dark:text-amber-300",
          value > 0 && tone === "primary" && "text-primary",
          value === 0 && "text-muted",
        )}
      >
        {value}
      </p>
      <p className="mt-0.5 text-[0.64rem] leading-tight text-muted">{label}</p>
    </div>
  );
}

function AttachmentChip({ attachment }: { attachment: HomeworkAttachment }) {
  const content = (
    <>
      <Folder aria-hidden className="size-3.5" />
      <span className="max-w-[200px] truncate">{attachment.name}</span>
    </>
  );
  if (attachment.url) {
    return (
      <a
        href={attachment.url}
        target="_blank"
        rel="noreferrer noopener"
        className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-2.5 py-1 text-[0.72rem] font-medium text-muted transition-colors hover:bg-primary-soft hover:text-primary-ink"
      >
        {content}
      </a>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-2.5 py-1 text-[0.72rem] font-medium text-muted">
      {content}
    </span>
  );
}

function HomeworkRow({ item }: { item: Homework }) {
  const toggleHomework = useToggleHomework();
  const meta = getSubjectMeta(item.subject);
  const dueLabel = formatDueLabel(item.dueDate);
  const urgent = !item.done && (dueLabel.includes("aujourd'hui") || dueLabel.includes("retard"));

  return (
    <li
      className={cn(
        "group flex items-start gap-3.5 rounded-2xl border p-4 shadow-soft transition-[border-color,box-shadow,background-color] duration-200 sm:gap-4",
        item.done
          ? "border-border/70 bg-surface-2/40"
          : "border-border bg-surface hover:border-foreground/15 hover:shadow-lifted",
      )}
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={item.done}
        aria-label={item.done ? `Marquer « ${item.subject} » comme à faire` : `Marquer « ${item.subject} » comme terminé`}
        onClick={() => void toggleHomework(item)}
        className={cn(
          "mt-0.5 grid size-6 shrink-0 place-items-center rounded-lg border-2 transition-[background-color,border-color,transform,color] duration-200 active:scale-90",
          item.done
            ? "border-primary bg-primary text-on-primary shadow-[0_6px_14px_-8px_var(--primary)]"
            : "border-border bg-surface text-transparent hover:border-primary hover:text-primary/30",
        )}
      >
        <Check aria-hidden className="size-4" />
      </button>

      <span
        className={cn(
          "grid size-10 shrink-0 place-items-center rounded-xl text-lg sm:size-11 sm:text-xl",
          item.done && "opacity-60 grayscale-[35%]",
        )}
        style={{ backgroundColor: hexToRgba(meta.color, 0.13) }}
        aria-hidden
      >
        {meta.emoji}
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <p className={cn("text-[0.88rem] font-semibold tracking-tight", item.done && "text-muted")}>{meta.name}</p>
          {item.isEvaluation && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/12 px-2 py-0.5 text-[0.66rem] font-semibold text-amber-700 dark:text-amber-300">
              <AlertTriangle aria-hidden className="size-3" />
              Évaluation
            </span>
          )}
          {item.returnFormat === "online" && (
            <span className="rounded-full bg-news/12 px-2 py-0.5 text-[0.66rem] font-semibold text-news">
              À rendre en ligne
            </span>
          )}
          {item.returnFormat === "paper" && (
            <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[0.66rem] font-medium text-muted">
              Sur papier
            </span>
          )}
        </div>

        <p
          className={cn(
            "mt-1.5 text-[0.9rem]/relaxed",
            item.done ? "text-muted line-through decoration-border" : "text-foreground/85",
          )}
        >
          {item.description}
        </p>

        <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[0.74rem]">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 font-medium",
              item.done ? "text-muted" : urgent ? "text-rose-600 dark:text-rose-300" : "text-muted",
            )}
          >
            <Clock aria-hidden className="size-3.5" />
            {dueLabel}
          </span>
          {item.done && (
            <span className="inline-flex items-center gap-1 font-medium text-primary">
              <CheckCircle aria-hidden className="size-3.5" />
              Terminé
            </span>
          )}
          {item.attachments?.map((attachment, index) => (
            <AttachmentChip key={`${attachment.name}-${index}`} attachment={attachment} />
          ))}
        </div>
      </div>
    </li>
  );
}
