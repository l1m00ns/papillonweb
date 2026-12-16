"use client";

import { useState, type FormEvent } from "react";
import { Bell, Calendar, Check, Clock, Pen, Plus, Trash } from "@getpapillon/papicons";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ensureNotificationPermission } from "@/components/app/reminder-notifier";
import { EVENT_COLORS, MEMO_COLORS } from "@/lib/customization";
import { cn } from "@/lib/utils";
import { useCustomizationStore } from "@/stores/use-customization-store";

function WidgetShell({
  icon: Icon,
  title,
  subtitle,
  tint,
  action,
  children,
  className,
}: {
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  title: string;
  subtitle: string;
  tint: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "flex flex-col rounded-[1.75rem] border border-border bg-surface p-6 shadow-soft sm:p-7",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", tint)}>
            <Icon aria-hidden className="size-4.5" />
          </span>
          <div>
            <h2 className="text-[0.95rem] font-semibold tracking-tight">{title}</h2>
            <p className="text-[0.76rem] text-muted">{subtitle}</p>
          </div>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/*                               Pense-bêtes                                  */
/* -------------------------------------------------------------------------- */

export function MemosWidget({ className }: { className?: string }) {
  const memos = useCustomizationStore((state) => state.memos);
  const addMemo = useCustomizationStore((state) => state.addMemo);
  const deleteMemo = useCustomizationStore((state) => state.deleteMemo);
  const [text, setText] = useState("");
  const [color, setColor] = useState("amber");

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!text.trim()) return;
    addMemo(text, color);
    setText("");
  }

  return (
    <WidgetShell
      icon={Pen}
      title="Pense-bêtes"
      subtitle={`${memos.length} note${memos.length > 1 ? "s" : ""} enregistrée${memos.length > 1 ? "s" : ""} localement`}
      tint="bg-amber-500/12 text-amber-700 dark:text-amber-300"
      className={className}
    >
      <form onSubmit={submit} className="mt-4 flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Une idée, un truc à ne pas oublier…"
            maxLength={220}
            aria-label="Nouveau pense-bête"
            className="h-10 min-w-0 flex-1 rounded-xl border border-border bg-background/50 px-3.5 text-[0.84rem] outline-none transition-[border-color,box-shadow] placeholder:text-muted/60 focus:border-primary focus:shadow-[0_0_0_3px_color-mix(in_oklab,var(--primary)_14%,transparent)]"
          />
          <button
            type="submit"
            aria-label="Ajouter le pense-bête"
            disabled={!text.trim()}
            className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary text-on-primary shadow-soft transition-transform hover:scale-105 disabled:opacity-40"
          >
            <Plus aria-hidden className="size-4.5" />
          </button>
        </div>
        <div className="flex items-center gap-1.5 px-0.5" role="group" aria-label="Couleur du pense-bête">
          {MEMO_COLORS.map((item) => (
            <button
              key={item.id}
              type="button"
              title={item.label}
              aria-label={`Couleur ${item.label}`}
              aria-pressed={color === item.id}
              onClick={() => setColor(item.id)}
              className={cn(
                "size-4.5 rounded-full border transition-transform hover:scale-110",
                color === item.id && "scale-110 ring-2 ring-foreground/50 ring-offset-2 ring-offset-surface",
              )}
              style={{ backgroundColor: item.border }}
            />
          ))}
        </div>
      </form>

      {memos.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-dashed border-border bg-background/30 px-4 py-6 text-center text-[0.8rem]/relaxed text-muted">
          Aucun pense-bête pour l&apos;instant. Note ici tout ce qui te passe par la tête : un contrôle, une idée, un
          livre à rendre.
        </div>
      ) : (
        <ul className="no-scrollbar mt-4 flex max-h-60 flex-col gap-2 overflow-y-auto pr-0.5">
          {memos.map((memo) => {
            const palette = MEMO_COLORS.find((item) => item.id === memo.color) ?? MEMO_COLORS[0];
            return (
              <li
                key={memo.id}
                className="group flex items-start gap-2.5 rounded-xl border px-3 py-2.5 text-[0.84rem]/snug"
                style={{ backgroundColor: palette.bg, borderColor: palette.border }}
              >
                <span className="min-w-0 flex-1 break-words">{memo.text}</span>
                <button
                  type="button"
                  onClick={() => deleteMemo(memo.id)}
                  aria-label="Supprimer le pense-bête"
                  className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-lg text-muted opacity-60 transition-colors hover:bg-black/5 hover:text-rose-600 hover:opacity-100 dark:hover:bg-white/10 dark:hover:text-rose-300"
                >
                  <Trash aria-hidden className="size-3.5" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </WidgetShell>
  );
}

/* -------------------------------------------------------------------------- */
/*                                  Rappels                                   */
/* -------------------------------------------------------------------------- */

function formatReminderDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("fr-FR", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function RemindersWidget({ className }: { className?: string }) {
  const reminders = useCustomizationStore((state) => state.reminders);
  const addReminder = useCustomizationStore((state) => state.addReminder);
  const toggleReminder = useCustomizationStore((state) => state.toggleReminder);
  const deleteReminder = useCustomizationStore((state) => state.deleteReminder);
  const [title, setTitle] = useState("");
  const [dueAt, setDueAt] = useState("");

  async function enableNotifications() {
    const granted = await ensureNotificationPermission();
    if (granted) toast.success("Notifications activées", { description: "Tu seras prévenu quand un rappel arrive." });
    else
      toast.error("Notifications indisponibles", {
        description: "Autorise les notifications dans ton navigateur, ou garde tes rappels affichés ici.",
      });
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!title.trim() || !dueAt) return;
    const date = new Date(dueAt);
    if (Number.isNaN(date.getTime())) return;
    addReminder(title, date.toISOString());
    setTitle("");
    setDueAt("");
  }

  const hasPermission = typeof Notification !== "undefined" && Notification.permission === "granted";

  return (
    <WidgetShell
      icon={Bell}
      title="Rappels"
      subtitle={`${reminders.filter((item) => !item.done).length} à venir`}
      tint="bg-rose-500/12 text-rose-600 dark:text-rose-300"
      className={className}
      action={
        !hasPermission ? (
          <button
            type="button"
            onClick={() => void enableNotifications()}
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-surface-2 px-2.5 text-[0.72rem] font-medium text-muted transition-colors hover:bg-primary-soft hover:text-primary-ink"
          >
            <Bell aria-hidden className="size-3.5" />
            Activer
          </button>
        ) : (
          <span className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-primary-soft px-2.5 text-[0.7rem] font-semibold text-primary-ink">
            <Check aria-hidden className="size-3.5" />
            Activées
          </span>
        )
      }
    >
      <form onSubmit={submit} className="mt-4 flex flex-col gap-2">
        <input
          type="text"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Réviser le contrôle de maths…"
          maxLength={120}
          aria-label="Titre du rappel"
          className="h-10 w-full rounded-xl border border-border bg-background/50 px-3.5 text-[0.84rem] outline-none transition-[border-color,box-shadow] placeholder:text-muted/60 focus:border-primary focus:shadow-[0_0_0_3px_color-mix(in_oklab,var(--primary)_14%,transparent)]"
        />
        <div className="flex items-center gap-2">
          <input
            type="datetime-local"
            value={dueAt}
            onChange={(event) => setDueAt(event.target.value)}
            aria-label="Date et heure du rappel"
            className="h-10 min-w-0 flex-1 rounded-xl border border-border bg-background/50 px-3 text-[0.82rem] outline-none transition-[border-color,box-shadow] focus:border-primary focus:shadow-[0_0_0_3px_color-mix(in_oklab,var(--primary)_14%,transparent)]"
          />
          <button
            type="submit"
            disabled={!title.trim() || !dueAt}
            className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary text-on-primary shadow-soft transition-transform hover:scale-105 disabled:opacity-40"
            aria-label="Ajouter le rappel"
          >
            <Plus aria-hidden className="size-4.5" />
          </button>
        </div>
      </form>

      {reminders.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-dashed border-border bg-background/30 px-4 py-6 text-center text-[0.8rem]/relaxed text-muted">
          Aucun rappel programmé. Ajoute une date et active les notifications pour ne rien rater.
        </div>
      ) : (
        <ul className="no-scrollbar mt-4 flex max-h-60 flex-col gap-2 overflow-y-auto pr-0.5">
          {reminders.map((reminder) => {
            const overdue = !reminder.done && new Date(reminder.dueAt).getTime() < Date.now();
            return (
              <li
                key={reminder.id}
                className={cn(
                  "flex items-start gap-2.5 rounded-xl border border-border/70 bg-background/40 px-3 py-2.5 transition-colors",
                  reminder.done && "opacity-55",
                )}
              >
                <button
                  type="button"
                  onClick={() => toggleReminder(reminder.id)}
                  aria-label={reminder.done ? "Marquer comme à faire" : "Marquer comme fait"}
                  aria-pressed={reminder.done}
                  className={cn(
                    "mt-0.5 grid size-5 shrink-0 place-items-center rounded-md border-2 transition-colors",
                    reminder.done
                      ? "border-primary bg-primary text-on-primary"
                      : "border-border bg-surface text-transparent hover:border-primary",
                  )}
                >
                  <Check aria-hidden className="size-3" />
                </button>
                <div className="min-w-0 flex-1">
                  <p className={cn("text-[0.84rem]/snug font-medium", reminder.done && "line-through")}>
                    {reminder.title}
                  </p>
                  <p
                    className={cn(
                      "mt-0.5 text-[0.72rem]",
                      overdue ? "font-medium text-rose-600 dark:text-rose-300" : "text-muted",
                    )}
                  >
                    <Clock aria-hidden className="mr-1 inline size-3 -translate-y-px" />
                    {formatReminderDate(reminder.dueAt)}
                    {overdue ? " · en retard" : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => deleteReminder(reminder.id)}
                  aria-label="Supprimer le rappel"
                  className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-300"
                >
                  <Trash aria-hidden className="size-3.5" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </WidgetShell>
  );
}

/* -------------------------------------------------------------------------- */
/*                               Mon agenda                                   */
/* -------------------------------------------------------------------------- */

function formatEventDate(date: string, time?: string): string {
  const parsed = new Date(`${date}T${time || "09:00"}:00`);
  if (Number.isNaN(parsed.getTime())) return date;
  const day = new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "numeric", month: "short" }).format(parsed);
  return time ? `${day} · ${time.replace(":", "h")}` : day;
}

export function AgendaWidget({ className }: { className?: string }) {
  const events = useCustomizationStore((state) => state.events);
  const addEvent = useCustomizationStore((state) => state.addEvent);
  const deleteEvent = useCustomizationStore((state) => state.deleteEvent);
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [color, setColor] = useState(EVENT_COLORS[0]);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!title.trim() || !date) return;
    addEvent(title, date, time || undefined, color);
    setTitle("");
    setDate("");
    setTime("");
  }

  const today = new Date().toISOString().slice(0, 10);
  const upcoming = events.filter((event) => event.date >= today);
  const past = events.filter((event) => event.date < today);

  return (
    <WidgetShell
      icon={Calendar}
      title="Mon agenda"
      subtitle={`${upcoming.length} événement${upcoming.length > 1 ? "s" : ""} à venir`}
      tint="bg-schedule/12 text-schedule"
      className={className}
    >
      <form onSubmit={submit} className="mt-4 flex flex-col gap-2">
        <input
          type="text"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Contrôle d'histoire, foot, rendez-vous…"
          maxLength={120}
          aria-label="Titre de l'événement"
          className="h-10 w-full rounded-xl border border-border bg-background/50 px-3.5 text-[0.84rem] outline-none transition-[border-color,box-shadow] placeholder:text-muted/60 focus:border-primary focus:shadow-[0_0_0_3px_color-mix(in_oklab,var(--primary)_14%,transparent)]"
        />
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
            aria-label="Date de l'événement"
            className="h-10 min-w-0 flex-1 rounded-xl border border-border bg-background/50 px-3 text-[0.82rem] outline-none transition-[border-color,box-shadow] focus:border-primary"
          />
          <input
            type="time"
            value={time}
            onChange={(event) => setTime(event.target.value)}
            aria-label="Heure de l'événement (optionnel)"
            className="h-10 w-[6.4rem] shrink-0 rounded-xl border border-border bg-background/50 px-2.5 text-[0.82rem] outline-none transition-[border-color,box-shadow] focus:border-primary"
          />
          <button
            type="submit"
            disabled={!title.trim() || !date}
            className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary text-on-primary shadow-soft transition-transform hover:scale-105 disabled:opacity-40"
            aria-label="Ajouter l'événement"
          >
            <Plus aria-hidden className="size-4.5" />
          </button>
        </div>
        <div className="flex items-center gap-1.5 px-0.5" role="group" aria-label="Couleur de l'événement">
          {EVENT_COLORS.map((value) => (
            <button
              key={value}
              type="button"
              aria-label={`Couleur ${value}`}
              aria-pressed={color === value}
              onClick={() => setColor(value)}
              className={cn(
                "size-4.5 rounded-full transition-transform hover:scale-110",
                color === value && "scale-110 ring-2 ring-foreground/50 ring-offset-2 ring-offset-surface",
              )}
              style={{ backgroundColor: value }}
            />
          ))}
        </div>
      </form>

      {events.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-dashed border-border bg-background/30 px-4 py-6 text-center text-[0.8rem]/relaxed text-muted">
          Ton agenda perso est vide. Ajoute tes contrôles, tes activités et tes rendez-vous pour les voir d&apos;un coup
          d&apos;œil.
        </div>
      ) : (
        <ul className="no-scrollbar mt-4 flex max-h-60 flex-col gap-2 overflow-y-auto pr-0.5">
          {[...upcoming, ...past].map((event) => (
            <li
              key={event.id}
              className={cn(
                "flex items-center gap-3 rounded-xl border border-border/70 bg-background/40 px-3 py-2.5",
                event.date < today && "opacity-55",
              )}
            >
              <span className="h-8 w-1 shrink-0 rounded-full" style={{ backgroundColor: event.color }} aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[0.84rem] font-medium">{event.title}</p>
                <p className="mt-0.5 text-[0.72rem] text-muted first-letter:uppercase">
                  {formatEventDate(event.date, event.time)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => deleteEvent(event.id)}
                aria-label="Supprimer l'événement"
                className="grid size-6 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-300"
              >
                <Trash aria-hidden className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </WidgetShell>
  );
}

