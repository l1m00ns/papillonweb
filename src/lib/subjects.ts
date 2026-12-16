import lessonFormats from "@/data/lesson_formats.json";
import type { ProviderId } from "@/lib/types";

interface LessonFormat {
  label: string;
  pretty: string;
  emoji: string;
  formats: string[];
}

/**
 * Palette officielle Papillon (utils/subjects/colors.ts) — utilisée pour
 * attribuer une couleur stable à chaque matière.
 */
export const SUBJECT_COLORS = [
  "#C50017",
  "#DA2400",
  "#DD6B00",
  "#E8901C",
  "#E8B048",
  "#6BAE00",
  "#37BB12",
  "#12BB67",
  "#26B290",
  "#26ABB2",
  "#2DB9D8",
  "#009EC5",
  "#007FDA",
  "#3A56D0",
  "#7600CA",
  "#962DD8",
  "#B300CA",
  "#C50066",
  "#DD004A",
  "#DD0030",
];

function normalize(value: string): string {
  return value
    .split(/\s*[>|]\s*/)[0]
    .toLowerCase()
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .replace(/[^\w\s]/gi, "")
    .replace(/s$/, "");
}

const lookup = new Map<string, { pretty: string; emoji: string }>();
for (const format of lessonFormats as LessonFormat[]) {
  const data = { pretty: format.pretty, emoji: format.emoji };
  const label = normalize(format.label);
  if (!lookup.has(label)) lookup.set(label, data);
  for (const variant of format.formats) {
    const key = normalize(variant);
    if (!lookup.has(key)) lookup.set(key, data);
  }
}

/** Couleurs choisies pour les matières les plus courantes (identité visuelle). */
const FEATURED_COLORS: Array<[RegExp, string]> = [
  [/^math/, "#3A56D0"],
  [/^fran[cç]ais|^lettres/, "#DD004A"],
  [/^histoire|^g[eé]ographie|^h-g\b/, "#DD6B00"],
  [/^anglais|^lva\b/, "#7600CA"],
  [/^espagnol|^lvb\b|^allemand|^italien/, "#C50066"],
  [/^physique|^chimie/, "#009EC5"],
  [/^sciences de la vie|^svt\b|^biologie/, "#12BB67"],
  [/^sciences [eé]conomiques|^ses\b|^economie|^gestion/, "#E8901C"],
  [/^eps\b|^sport|^éducation physique/, "#DA2400"],
  [/^nsi\b|^num[eé]rique|^informatique|^technologie/, "#2DB9D8"],
  [/^philosophie|^philo\b/, "#B300CA"],
  [/^arts|^musique|^théâtre|^théatre/, "#C50066"],
  [/^orientation|^accompagnement/, "#26B290"],
  [/^cantine|^repas/, "#6BAE00"],
];

/** Emojis choisis pour être lisibles partout (Windows ne dessine pas les drapeaux). */
const CURATED_EMOJIS: Array<[RegExp, string]> = [
  [/^math/, "📐"],
  [/^fran[cç]ais|^lettres/, "📖"],
  [/^histoire.*g[eé]ographie|^hg\b|^h-g/, "🏛️"],
  [/^histoire/, "🏛️"],
  [/^g[eé]ographie/, "🌍"],
  [/^anglais/, "🗣️"],
  [/^espagnol/, "💃"],
  [/^allemand/, "🥨"],
  [/^italien/, "🍝"],
  [/^arabe/, "🕌"],
  [/^chinois/, "🀄"],
  [/^japonais/, "🗾"],
  [/^russe/, "🪆"],
  [/^latin|^grec/, "🏺"],
  [/^physique|^chimie/, "🧪"],
  [/^sciences de la vie|^svt|^biologie|^g[eé]ologie/, "🧬"],
  [/^sciences [eé]conomiques|^ses\b|^economie|^gestion|^management/, "📊"],
  [/^nsi\b|^num[eé]rique|^informatique/, "💻"],
  [/^technologie|^techno/, "🛠️"],
  [/^philosophie|^philo/, "💭"],
  [/^eps\b|^sport|^[eé]ducation physique/, "🏃"],
  [/^arts|^dessin|^peinture/, "🎨"],
  [/^musique/, "🎵"],
  [/^th[eé][aâ]tre/, "🎭"],
  [/^orientation/, "🧭"],
  [/^accompagnement/, "🤝"],
  [/^emc\b|^enseignement moral/, "⚖️"],
  [/^sciences de l.ing[eé]nieur|^ing[eé]nieur/, "⚙️"],
  [/^sant[eé]|^social/, "🩺"],
  [/^cantine|^repas/, "🍽️"],
  [/^cdi\b|^lecture/, "📚"],
  [/^atelier/, "🎨"],
];

const SHORT_NAMES: Array<[RegExp, string]> = [
  [/^math/, "Maths"],
  [/^fran[cç]ais|^lettres/, "Français"],
  [/^histoire.*g[eé]ographie|^hg\b|^h-g/, "Hist.-Géo."],
  [/^histoire/, "Histoire"],
  [/^g[eé]ographie/, "Géo"],
  [/^anglais/, "Anglais"],
  [/^espagnol/, "Espagnol"],
  [/^allemand/, "Allemand"],
  [/^italien/, "Italien"],
  [/^physique|^chimie/, "Phys.-Chim."],
  [/^sciences de la vie|^svt|^biologie/, "SVT"],
  [/^sciences [eé]conomiques|^ses\b/, "SES"],
  [/^nsi\b|^num[eé]rique|^informatique/, "NSI"],
  [/^technologie|^techno/, "Techno"],
  [/^philosophie|^philo/, "Philo"],
  [/^eps\b|^sport|[eé]ducation physique/, "EPS"],
  [/^arts/, "Arts"],
  [/^musique/, "Musique"],
  [/^accompagnement/, "Accomp."],
  [/^orientation/, "Orientation"],
  [/^emc\b|^enseignement moral/, "EMC"],
  [/^sciences de l.ing[eé]nieur/, "Sciences ingé."],
];

function isFlagEmoji(value: string): boolean {
  return /[\u{1F1E6}-\u{1F1FF}]/u.test(value);
}

function hashString(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

function titleCase(input: string): string {
  const cleaned = input
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()
    .replace(/(^|[\s\-'’(])([a-zà-ÿ])/g, (_, p, c: string) => p + c.toUpperCase());
  return cleaned
    .replace(/\b(Lv[ab]?|Lva|Lvb|Svt|Ses|Nsi|Eps|Ulis|Segpa|Dp|Pp|Api)\b/g, (m) => m.toUpperCase())
    .replace(/\bDe La\b/g, "de la")
    .replace(/\bDe\b/g, "de");
}

export interface SubjectMeta {
  name: string;
  shortName: string;
  emoji: string;
  color: string;
}

/** Renommages personnalisés des matières (synchronisés depuis les préférences locales). */
let subjectNameOverrides: Record<string, string> = {};

export function setSubjectRenames(renames: Record<string, string>): void {
  subjectNameOverrides = { ...renames };
}

/** Renvoie un nom lisible, un emoji et une couleur stable pour une matière. */
export function getSubjectMeta(rawName: string): SubjectMeta {
  const raw = (rawName || "Matière").trim();
  const key = normalize(raw);
  const found = lookup.get(key);

  let name = raw;
  if (found) {
    name = found.pretty;
  } else if (raw === raw.toUpperCase()) {
    name = titleCase(raw);
  } else {
    name = raw.charAt(0).toUpperCase() + raw.slice(1);
  }

  // Harmonisation typographique de quelques matières courantes.
  const plainName = normalize(name);
  const rawLower = raw.toLowerCase();
  if (plainName.startsWith("svt") || plainName.startsWith("sciences de la vie") || /\bsvt\b/.test(rawLower)) {
    name = "Sciences de la vie et de la Terre";
  } else if (plainName.startsWith("sciences economique") || /\bses\b/.test(rawLower)) {
    name = "Sciences économiques et sociales";
  } else if (plainName.startsWith("education physique") || /\beps\b/.test(rawLower)) {
    name = "EPS";
  }
  if (/^anglais\b/.test(rawLower) && /\blva\b/.test(rawLower)) name = "Anglais LVA";
  else if (/^espagnol\b/.test(rawLower) && /\blvb\b/.test(rawLower)) name = "Espagnol LVB";

  const lower = name.toLowerCase();
  let emoji = "";
  for (const [pattern, candidate] of CURATED_EMOJIS) {
    if (pattern.test(lower)) {
      emoji = candidate;
      break;
    }
  }
  if (!emoji && found?.emoji && !isFlagEmoji(found.emoji)) emoji = found.emoji;
  emoji ||= "📚";

  let shortName = name;
  for (const [pattern, candidate] of SHORT_NAMES) {
    if (pattern.test(lower)) {
      shortName = candidate;
      break;
    }
  }

  let color = "";
  for (const [pattern, candidate] of FEATURED_COLORS) {
    if (pattern.test(lower)) {
      color = candidate;
      break;
    }
  }
  color ||= SUBJECT_COLORS[hashString(key || raw) % SUBJECT_COLORS.length];

  const override = subjectNameOverrides[name] ?? subjectNameOverrides[raw];
  if (override) {
    name = override;
    if (override.length <= 14) shortName = override;
  }

  return { name, shortName, emoji, color };
}

/** Convertit une couleur hexadécimale en rgba(). */
export function hexToRgba(hex: string, alpha: number): string {
  const value = hex.replace("#", "");
  const full = value.length === 3 ? value.split("").map((c) => c + c).join("") : value;
  const num = parseInt(full, 16);
  if (!Number.isFinite(num)) return `rgba(41, 148, 122, ${alpha})`;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** Mix a hex color with white (positive) or black (negative), amount -1..1. */
export function adjustColor(hex: string, amount: number): string {
  const value = hex.replace("#", "");
  const full = value.length === 3 ? value.split("").map((c) => c + c).join("") : value;
  const num = parseInt(full, 16);
  if (!Number.isFinite(num)) return hex;
  let r = (num >> 16) & 255;
  let g = (num >> 8) & 255;
  let b = num & 255;
  const target = amount < 0 ? 0 : 255;
  const ratio = Math.abs(amount);
  r = Math.round(r + (target - r) * ratio);
  g = Math.round(g + (target - g) * ratio);
  b = Math.round(b + (target - b) * ratio);
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

export interface ProviderMeta {
  id: ProviderId;
  label: string;
  shortLabel: string;
  color: string;
  soft: string;
  logo: string;
  description: string;
}

export const PROVIDERS: Record<ProviderId, ProviderMeta> = {
  pronote: {
    id: "pronote",
    label: "PRONOTE",
    shortLabel: "Pronote",
    color: "#008673",
    soft: "#E5F4F1",
    logo: "/services/pronote.png",
    description: "Index Éducation · recherche par ville ou URL",
  },
  ecoledirecte: {
    id: "ecoledirecte",
    label: "ÉcoleDirecte",
    shortLabel: "ÉcoleDirecte",
    color: "#1788BC",
    soft: "#E7F4FA",
    logo: "/services/ecoledirecte.png",
    description: "Aplim · identifiants et double authentification",
  },
  skolengo: {
    id: "skolengo",
    label: "Skolengo",
    shortLabel: "Skolengo",
    color: "#5B4FE9",
    soft: "#EEECFD",
    logo: "/services/skolengo.png",
    description: "Kosmos · connexion sécurisée Mon ENT",
  },
  demo: {
    id: "demo",
    label: "Démo",
    shortLabel: "Démo",
    color: "#29947A",
    soft: "#E7F5F0",
    logo: "/brand/icon.png",
    description: "Un compte d'exemple pour explorer PapillonWeb",
  },
};

export const DEMO_LEVELS = [
  {
    key: "middle-school",
    label: "Collégien",
    description: "De la 6e à la 3e",
    color: "#008CFF",
    emoji: "🎒",
  },
  {
    key: "high-school",
    label: "Lycéen",
    description: "Seconde, première ou terminale",
    color: "#F0AE00",
    emoji: "📚",
  },
  {
    key: "university",
    label: "Étudiant",
    description: "Université, IUT, prépa, BTS",
    color: "#22B455",
    emoji: "🎓",
  },
] as const;
