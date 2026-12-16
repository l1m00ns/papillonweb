"use client";

import type { ComponentType } from "react";
import { AlertTriangle, Clock, Info, MapPin, User, Users } from "@getpapillon/papicons";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { getSubjectMeta, hexToRgba } from "@/lib/subjects";
import { COURSE_STATUS_LABEL, isCourseNow } from "@/lib/stats";
import { cn, formatLongDate, formatTime } from "@/lib/utils";
import type { Course } from "@/lib/types";

interface CourseDialogProps {
  course: Course | null;
  onClose: () => void;
}

export function CourseDialog({ course, onClose }: CourseDialogProps) {
  const meta = course ? getSubjectMeta(course.subject) : null;
  const live = course ? isCourseNow(course) && course.status !== "canceled" : false;

  return (
    <Modal
      open={course !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      hideHeader
      title={meta?.name ?? "Cours"}
      description={course ? `${formatLongDate(course.from)} · ${formatTime(course.from)} – ${formatTime(course.to)}` : "Détail du cours"}
      className="max-w-lg"
    >
      {course && meta && (
        <div>
          <div
            className="relative flex items-center gap-4 px-6 pt-6 pb-6"
            style={{
              background: `linear-gradient(150deg, ${hexToRgba(meta.color, 0.22)}, ${hexToRgba(meta.color, 0.04)} 60%, transparent)`,
            }}
          >
            <div aria-hidden className="absolute inset-0 bg-grid opacity-[0.04]" />
            <span
              className="relative grid size-16 shrink-0 place-items-center rounded-2xl border border-white/20 text-3xl shadow-soft backdrop-blur-sm"
              style={{ backgroundColor: hexToRgba(meta.color, 0.18) }}
            >
              {meta.emoji}
            </span>
            <div className="relative min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[0.68rem] font-semibold tracking-[0.14em] text-muted uppercase">Cours</p>
                {live && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-primary px-2 py-0.5 text-[0.66rem] font-semibold text-on-primary">
                    <span className="size-1.5 animate-pulse-dot rounded-full bg-white" />
                    En cours
                  </span>
                )}
                {!live && course.status && (
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[0.66rem] font-semibold",
                      course.status === "canceled"
                        ? "bg-rose-500/12 text-rose-600 dark:text-rose-300"
                        : "bg-amber-500/15 text-amber-700 dark:text-amber-300",
                    )}
                  >
                    {COURSE_STATUS_LABEL[course.status]}
                  </span>
                )}
              </div>
              <h2 className="mt-1 text-[1.25rem] leading-tight font-semibold tracking-tight">{meta.name}</h2>
              <p className="mt-1 text-[0.86rem] text-muted first-letter:uppercase">{formatLongDate(course.from)}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5 px-6 pb-5 sm:grid-cols-2">
            <DetailRow
              icon={Clock}
              label="Horaire"
              value={`${formatTime(course.from)} – ${formatTime(course.to)}`}
              fullWidth={!course.room && !course.teacher}
            />
            {course.room && <DetailRow icon={MapPin} label="Salle" value={course.room} />}
            {course.teacher && <DetailRow icon={User} label="Professeur" value={course.teacher} />}
            {course.group && <DetailRow icon={Users} label="Groupe" value={course.group} />}
          </div>

          {course.status === "canceled" && (
            <div className="mx-6 mb-4 flex items-start gap-3 rounded-2xl border border-rose-500/20 bg-rose-500/8 px-4 py-3.5">
              <AlertTriangle aria-hidden className="mt-0.5 size-4.5 shrink-0 text-rose-500" />
              <div className="min-w-0">
                <p className="text-[0.86rem] font-semibold text-rose-700 dark:text-rose-200">Ce cours est annulé</p>
                <p className="mt-0.5 text-[0.8rem]/relaxed text-rose-700/80 dark:text-rose-200/75">
                  Tu n&apos;as pas cours sur ce créneau. Vérifie tes devoirs pour cette matière.
                </p>
              </div>
            </div>
          )}

          {course.notes && (
            <div className="mx-6 mb-5 flex items-start gap-3 rounded-2xl border border-border bg-surface-2/70 px-4 py-3.5">
              <Info aria-hidden className="mt-0.5 size-4.5 shrink-0 text-primary" />
              <div className="min-w-0">
                <p className="text-[0.68rem] font-semibold tracking-[0.1em] text-muted uppercase">Information</p>
                <p className="mt-1 text-[0.86rem]/relaxed">{course.notes}</p>
              </div>
            </div>
          )}

          <div className="border-t border-border px-6 py-4">
            <Button variant="secondary" className="w-full" onClick={onClose}>
              Fermer
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}

function DetailRow({
  icon: Icon,
  label,
  value,
  fullWidth,
}: {
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  label: string;
  value: string;
  fullWidth?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-2xl border border-border/70 bg-background/40 px-3.5 py-3",
        fullWidth && "sm:col-span-2",
      )}
    >
      <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-surface-2 text-muted">
        <Icon aria-hidden className="size-4" />
      </span>
      <div className="min-w-0">
        <p className="text-[0.66rem] font-semibold tracking-[0.08em] text-muted uppercase">{label}</p>
        <p className="mt-0.5 truncate text-[0.88rem] font-medium">{value}</p>
      </div>
    </div>
  );
}
