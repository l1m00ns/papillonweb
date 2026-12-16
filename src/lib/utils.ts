import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import {
  addDays,
  differenceInCalendarDays,
  endOfISOWeek,
  format,
  isSameDay,
  isSameWeek,
  isToday,
  isTomorrow,
  isYesterday,
  parseISO,
  startOfISOWeek,
} from "date-fns";
import { fr } from "date-fns/locale";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/* -------------------------------------------------------------------------- */
/*                                   Dates                                    */
/* -------------------------------------------------------------------------- */

/** Returns the Monday of the ISO week containing `date`, at local midnight. */
export function getWeekStart(date: Date = new Date()): Date {
  return startOfISOWeek(date);
}

/** yyyy-MM-dd key for a week (its Monday). */
export function weekKey(date: Date | string = new Date()): string {
  const value = typeof date === "string" ? parseISO(date) : date;
  return format(getWeekStart(value), "yyyy-MM-dd");
}

export function getWeekRange(weekStart: string | Date): { start: Date; end: Date } {
  const value = typeof weekStart === "string" ? parseISO(weekStart) : weekStart;
  const start = startOfISOWeek(value);
  return { start, end: endOfISOWeek(start) };
}

export function shiftWeek(weekStart: string, amount: number): string {
  return format(addDays(parseISO(weekStart), amount * 7), "yyyy-MM-dd");
}

export function getISOWeekNumber(date: Date | string = new Date()): number {
  const value = typeof date === "string" ? parseISO(date) : date;
  // ISO week number (the week containing Jan 4th is week 1).
  const d = new Date(Date.UTC(value.getFullYear(), value.getMonth(), value.getDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

export function formatLongDate(value: Date | string, withYear = true): string {
  const date = typeof value === "string" ? parseISO(value) : value;
  return format(date, withYear ? "EEEE d MMMM yyyy" : "EEEE d MMMM", { locale: fr });
}

export function formatShortDate(value: Date | string): string {
  const date = typeof value === "string" ? parseISO(value) : value;
  return format(date, "d MMM yyyy", { locale: fr });
}

export function formatDayMonth(value: Date | string): string {
  const date = typeof value === "string" ? parseISO(value) : value;
  return format(date, "d MMM", { locale: fr });
}

export function formatTime(value: Date | string): string {
  const date = typeof value === "string" ? parseISO(value) : value;
  return format(date, "HH:mm");
}

export function formatWeekRange(weekStart: string): string {
  const { start, end } = getWeekRange(weekStart);
  const sameMonth = start.getMonth() === end.getMonth();
  const sameYear = start.getFullYear() === end.getFullYear();
  if (sameMonth) {
    return `${start.getDate()} – ${end.getDate()} ${format(end, "MMMM yyyy", { locale: fr })}`;
  }
  if (sameYear) {
    return `${format(start, "d MMM", { locale: fr })} – ${format(end, "d MMM yyyy", { locale: fr })}`;
  }
  return `${format(start, "d MMM yyyy", { locale: fr })} – ${format(end, "d MMM yyyy", { locale: fr })}`;
}

export function relativeDayLabel(value: Date | string): string {
  const date = typeof value === "string" ? parseISO(value) : value;
  if (isToday(date)) return "Aujourd'hui";
  if (isTomorrow(date)) return "Demain";
  if (isYesterday(date)) return "Hier";
  return format(date, "EEEE d MMMM", { locale: fr });
}

export function relativeShortDate(value: Date | string): string {
  const date = typeof value === "string" ? parseISO(value) : value;
  const diff = differenceInCalendarDays(date, new Date());
  if (diff === 0) return "Aujourd'hui";
  if (diff === 1) return "Demain";
  if (diff === -1) return "Hier";
  if (diff > 1 && diff < 7) return `Dans ${diff} jours`;
  if (diff < -1 && diff > -7) return `Il y a ${-diff} jours`;
  return format(date, "d MMM yyyy", { locale: fr });
}

export function isDateToday(value: Date | string): boolean {
  return isToday(typeof value === "string" ? parseISO(value) : value);
}

export function isSameCalendarDay(a: Date | string, b: Date | string): boolean {
  const da = typeof a === "string" ? parseISO(a) : a;
  const db = typeof b === "string" ? parseISO(b) : b;
  return isSameDay(da, db);
}

export function isDateInWeek(value: Date | string, weekStart: string): boolean {
  const date = typeof value === "string" ? parseISO(value) : value;
  return isSameWeek(date, parseISO(weekStart), { weekStartsOn: 1 });
}

export function toDate(value: Date | string): Date {
  return typeof value === "string" ? parseISO(value) : value;
}

/** Minutes since local midnight. */
export function minutesOfDay(value: Date | string): number {
  const date = typeof value === "string" ? parseISO(value) : value;
  return date.getHours() * 60 + date.getMinutes();
}

/* -------------------------------------------------------------------------- */
/*                                  Numbers                                   */
/* -------------------------------------------------------------------------- */

export function formatAverage(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return value.toFixed(digits);
}

export function formatGrade(value: number | null | undefined, outOf = 20): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  const trimmed = Math.round(value * 100) / 100;
  return `${trimmed.toString().replace(".", ".")}/${outOf}`;
}

/** Converts a grade to a 0–20 scale when the provider uses another scale. */
export function normalizeTo20(value: number, outOf: number): number {
  if (!outOf || outOf <= 0) return 0;
  return Math.round(((value / outOf) * 20) * 100) / 100;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function initials(firstName: string, lastName: string): string {
  const a = firstName.trim().charAt(0);
  const b = lastName.trim().charAt(0);
  return (a + b).toUpperCase() || "P";
}

/* -------------------------------------------------------------------------- */
/*                                    HTML                                    */
/* -------------------------------------------------------------------------- */

const NAMED_ENTITIES: Record<string, string> = {
  nbsp: " ",
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  oelig: "œ",
  OElig: "Œ",
  eacute: "é",
  egrave: "è",
  agrave: "à",
  ccedil: "ç",
  ugrave: "ù",
  ecirc: "ê",
  ocirc: "ô",
  icirc: "î",
  acirc: "â",
  amp_: "&",
  laquo: "«",
  raquo: "»",
  euro: "€",
  hellip: "…",
  rsquo: "’",
  lsquo: "‘",
  ldquo: "“",
  rdquo: "”",
  ndash: "–",
  mdash: "—",
  times: "×",
  deg: "°",
};

export function decodeEntities(input: string): string {
  return input
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : "";
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : "";
    })
    .replace(/&([a-zA-Z_]+);/g, (match, name) => NAMED_ENTITIES[name] ?? match);
}

/** Removes scripts/styles and returns readable plain text from provider HTML. */
export function stripHtml(input: string | null | undefined): string {
  if (!input) return "";
  const text = decodeEntities(
    String(input)
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<\/(p|div|li|h[1-6]|tr|br)>/gi, " ")
      .replace(/<br\s*\/?>/gi, " ")
      .replace(/<[^>]+>/g, " "),
  );
  return text.replace(/\s+/g, " ").trim();
}

const BLOCKED_TAGS = [
  "script",
  "style",
  "iframe",
  "object",
  "embed",
  "form",
  "input",
  "button",
  "select",
  "textarea",
  "link",
  "meta",
  "base",
  "svg",
  "math",
  "template",
  "noscript",
];

const ALLOWED_TAGS = new Set([
  "p",
  "br",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "ul",
  "ol",
  "li",
  "a",
  "h1",
  "h2",
  "h3",
  "h4",
  "blockquote",
  "code",
  "pre",
  "span",
  "div",
  "hr",
  "table",
  "thead",
  "tbody",
  "tr",
  "td",
  "th",
]);

/**
 * Small allow-list sanitizer for school-provider HTML (news, homework).
 * It is intentionally conservative: unknown tags are removed, text is kept.
 */
export function sanitizeHtml(input: string | null | undefined): string {
  if (!input) return "";
  let html = String(input);

  // Drop comments and blocked elements with their content.
  html = html.replace(/<!--[\s\S]*?-->/g, "");
  for (const tag of BLOCKED_TAGS) {
    html = html.replace(new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*?<\\/${tag}>`, "gi"), "");
    html = html.replace(new RegExp(`<${tag}\\b[^>]*\\/?>`, "gi"), "");
  }

  // Sanitize remaining tags.
  html = html.replace(/<\/?([a-zA-Z0-9]+)([^>]*)>/g, (match, rawTag: string, rawAttrs: string) => {
    const tag = rawTag.toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) return "";
    if (match.startsWith("</")) return `</${tag}>`;
    if (tag === "br" || tag === "hr") return `<${tag} />`;

    let attrs = "";
    if (tag === "a") {
      const href = /href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(rawAttrs);
      const raw = (href?.[1] ?? href?.[2] ?? href?.[3] ?? "").trim();
      if (/^(https?:|mailto:)/i.test(raw)) {
        attrs = ` href="${raw.replace(/"/g, "&quot;")}" target="_blank" rel="noopener noreferrer nofollow"`;
      }
    }
    return `<${tag}${attrs}>`;
  });

  // Collapse consecutive line breaks.
  html = html.replace(/(<br\s*\/?>\s*){3,}/gi, "<br /><br />").trim();
  return html || `<p>${decodeEntities(String(input).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim())}</p>`;
}

/** True when the string is HTML rather than plain text. */
export function looksLikeHtml(input: string): boolean {
  return /<\/?[a-z][\s\S]*>/i.test(input);
}

export function readingTime(text: string): number {
  const words = stripHtml(text).split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

export function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

/** Formats a French school name for display (keeps acronyms upper-case). */
export function formatSchoolName(input: string): string {
  if (!input) return "";
  const small = new Set(["de", "du", "des", "la", "le", "les", "et", "en", "au", "aux", "sur", "sous", "par", "pour"]);
  return input
    .trim()
    .replace(/\s+/g, " ")
    .split(" ")
    .map((token, i) => {
      if (!token || token === "-") return token;
      const lead = token.match(/^[^A-ZÀ-Ÿa-zà-ÿ]*/i)?.[0] ?? "";
      const trail = token.match(/[^A-ZÀ-Ÿa-zà-ÿ]*$/i)?.[0] ?? "";
      const core = token.slice(lead.length, token.length - trail.length);
      if (!core) return token;
      const lower = core.toLowerCase();
      const letters = lower.replace(/[^a-zà-ÿ]/g, "");
      const isFirst = i === 0 || lead.length > 0;
      if (/^([a-zA-ZÀ-ÿ]\.){2,}$/.test(lower) || /^[a-z]{2,5}\.$/.test(lower)) {
        return lead + core.toUpperCase() + trail;
      }
      if (lower.length <= 3 && !small.has(letters)) return lead + core.toUpperCase() + trail;
      if (!isFirst && small.has(letters)) return lead + lower + trail;
      return (
        lead +
        lower
          .split("-")
          .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
          .join("-") +
        trail
      );
    })
    .join(" ")
    .trim();
}

/** Normalize a user-entered Pronote URL. */
export function normalizePronoteUrl(input: string): string {
  let value = input.trim();
  if (!/^https?:\/\//i.test(value)) value = `https://${value}`;
  return value.replace(/\/+$/, "");
}
