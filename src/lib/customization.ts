export type WidgetId =
  | "average"
  | "next-course"
  | "today"
  | "homework"
  | "recent-grades"
  | "subjects"
  | "news"
  | "memos"
  | "reminders"
  | "agenda";

export type WidgetSpan = 4 | 6 | 8 | 12;
export type NavMode = "sidebar" | "top";

export interface WidgetDef {
  id: WidgetId;
  label: string;
  description: string;
  span: WidgetSpan;
}

export const WIDGETS: WidgetDef[] = [
  { id: "average", label: "Moyenne générale", description: "Ta moyenne, sa courbe et tes statistiques clés.", span: 8 },
  { id: "next-course", label: "Prochain cours", description: "Le cours qui arrive, avec salle et professeur.", span: 4 },
  { id: "today", label: "Ma journée", description: "Les cours d'aujourd'hui, heure par heure.", span: 8 },
  { id: "homework", label: "Devoirs à faire", description: "Les devoirs à rendre, que tu peux cocher directement.", span: 4 },
  { id: "recent-grades", label: "Dernières notes", description: "Tes dernières évaluations et la moyenne de classe.", span: 4 },
  { id: "subjects", label: "Mes matières", description: "Tes meilleures moyennes par matière.", span: 4 },
  { id: "news", label: "Actualités", description: "Les deux dernières actualités de l'établissement.", span: 8 },
  { id: "memos", label: "Pense-bêtes", description: "Des notes rapides façon post-it, enregistrées localement.", span: 4 },
  { id: "reminders", label: "Rappels", description: "Tes rappels personnels, avec notification si tu l'autorises.", span: 4 },
  { id: "agenda", label: "Mon agenda", description: "Ton calendrier perso : contrôles, rendez-vous, sorties.", span: 4 },
];

export const DEFAULT_WIDGETS: WidgetId[] = WIDGETS.map((widget) => widget.id);

export const DEFAULT_WIDGET_SPANS: Record<WidgetId, WidgetSpan> = WIDGETS.reduce(
  (acc, widget) => ({ ...acc, [widget.id]: widget.span }),
  {} as Record<WidgetId, WidgetSpan>,
);

export const WIDGET_SPAN_OPTIONS: Array<{ value: WidgetSpan; label: string; hint: string }> = [
  { value: 4, label: "S", hint: "Petit · 1/3" },
  { value: 6, label: "M", hint: "Moyen · 1/2" },
  { value: 8, label: "L", hint: "Large · 2/3" },
  { value: 12, label: "XL", hint: "Pleine largeur" },
];

export const WIDGET_SPAN_CLASS: Record<WidgetSpan, string> = {
  4: "lg:col-span-4",
  6: "lg:col-span-6",
  8: "lg:col-span-8",
  12: "lg:col-span-12",
};

export function widgetSpanClass(id: WidgetId, spans?: Partial<Record<WidgetId, WidgetSpan>>): string {
  const span = spans?.[id] ?? WIDGETS.find((widget) => widget.id === id)?.span ?? 6;
  return WIDGET_SPAN_CLASS[span] ?? "lg:col-span-6";
}

export function widgetLabel(id: WidgetId): string {
  return WIDGETS.find((widget) => widget.id === id)?.label ?? id;
}

export const FAVORITE_SUBJECT_OPTIONS = [
  "Mathématiques",
  "Français",
  "Histoire-Géographie",
  "Anglais",
  "Espagnol",
  "Allemand",
  "Physique-Chimie",
  "Sciences de la vie et de la Terre",
  "Sciences économiques et sociales",
  "NSI",
  "Philosophie",
  "EPS",
  "Arts plastiques",
  "Musique",
  "Technologie",
];

export interface BackgroundPreset {
  id: string;
  label: string;
  swatch: string;
  css: string;
}

/** Presets d'ambiance : chaque scène est dessinée par <AmbientBackdrop />. */
export const BACKGROUNDS: BackgroundPreset[] = [
  {
    id: "violet",
    label: "Violet lumineux",
    swatch: "radial-gradient(120% 120% at 15% 0%, #c9b6ff 0%, transparent 55%), radial-gradient(90% 100% at 95% 25%, #ffb6e6 0%, transparent 55%), linear-gradient(150deg, #f6f1ff 0%, #e9dcff 50%, #f8f2ff 100%)",
    css: "",
  },
  {
    id: "aurora",
    label: "Aurore",
    swatch: "radial-gradient(110% 110% at 10% 0%, #a7f3e4 0%, transparent 55%), radial-gradient(90% 100% at 95% 20%, #b9c8ff 0%, transparent 55%), linear-gradient(150deg, #f1fcf9 0%, #e6ecff 55%, #f4f1ff 100%)",
    css: "",
  },
  {
    id: "sunset",
    label: "Coucher de soleil",
    swatch: "radial-gradient(110% 110% at 10% 0%, #ffd0a8 0%, transparent 55%), radial-gradient(90% 100% at 95% 20%, #ffb3cf 0%, transparent 55%), linear-gradient(150deg, #fff6ef 0%, #ffe4ee 50%, #f2e6ff 100%)",
    css: "",
  },
  {
    id: "ocean",
    label: "Bleu océan",
    swatch: "radial-gradient(110% 110% at 10% 0%, #a5e4ff 0%, transparent 55%), radial-gradient(90% 100% at 95% 20%, #b5c8ff 0%, transparent 55%), linear-gradient(150deg, #f0f9ff 0%, #e2eeff 55%, #ecebff 100%)",
    css: "",
  },
  {
    id: "forest",
    label: "Sous-bois",
    swatch: "radial-gradient(110% 110% at 10% 0%, #b8f0d2 0%, transparent 55%), radial-gradient(90% 100% at 95% 20%, #cdeeb1 0%, transparent 55%), linear-gradient(150deg, #f2fbf6 0%, #e7f4e9 55%, #f7f6ec 100%)",
    css: "",
  },
  {
    id: "rose",
    label: "Rose poudré",
    swatch: "radial-gradient(110% 110% at 10% 0%, #ffc4de 0%, transparent 55%), radial-gradient(90% 100% at 95% 20%, #dcc4ff 0%, transparent 55%), linear-gradient(150deg, #fff4f9 0%, #fbe3f0 55%, #f3e9ff 100%)",
    css: "",
  },
  {
    id: "mesh",
    label: "Prisme",
    swatch: "radial-gradient(100% 100% at 0% 0%, #d3c4ff 0%, transparent 50%), radial-gradient(90% 90% at 100% 10%, #a9dcff 0%, transparent 50%), radial-gradient(90% 90% at 20% 100%, #ffd0e2 0%, transparent 50%), linear-gradient(150deg, #f8f5ff, #f1f0ff)",
    css: "",
  },
];

export const MEMO_COLORS: Array<{ id: string; label: string; bg: string; border: string }> = [
  { id: "amber", label: "Jaune", bg: "rgba(245,158,11,0.14)", border: "rgba(245,158,11,0.3)" },
  { id: "green", label: "Vert", bg: "color-mix(in oklab, var(--primary) 14%, transparent)", border: "color-mix(in oklab, var(--primary) 32%, transparent)" },
  { id: "blue", label: "Bleu", bg: "rgba(59,130,246,0.14)", border: "rgba(59,130,246,0.3)" },
  { id: "rose", label: "Rose", bg: "rgba(244,63,94,0.12)", border: "rgba(244,63,94,0.28)" },
  { id: "violet", label: "Violet", bg: "rgba(139,92,246,0.14)", border: "rgba(139,92,246,0.3)" },
];

export const EVENT_COLORS = ["#29947A", "#2A6FDB", "#D64074", "#C97C12", "#7C4DDB"];

export const PROFILE_BANNERS = [
  "linear-gradient(135deg, color-mix(in oklab, var(--primary) 82%, #082019) 0%, var(--primary-dark) 100%)",
  "linear-gradient(135deg, #2A6FDB 0%, #153A7A 100%)",
  "linear-gradient(135deg, #D64074 0%, #74203E 100%)",
  "linear-gradient(135deg, #C97C12 0%, #6B430B 100%)",
  "linear-gradient(135deg, #7C4DDB 0%, #3E2479 100%)",
];

export const PROFILE_AVATARS = [
  { src: "/avatars/a1.jpg", label: "Portrait 1" },
  { src: "/avatars/a2.jpg", label: "Portrait 2" },
  { src: "/avatars/a3.jpg", label: "Portrait 3" },
  { src: "/avatars/a4.jpg", label: "Portrait 4" },
  { src: "/avatars/a5.jpg", label: "Portrait 5" },
  { src: "/avatars/a6.jpg", label: "Portrait 6" },
];

/** Conservé pour compatibilité : quelques emojis de secours si aucune photo n'est disponible. */
export const PROFILE_EMOJIS = ["🦋"];

export function hexToCss(color: string): string {
  return color;
}
