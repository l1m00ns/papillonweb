import type { AccentId, ThemeMode } from "@/lib/types";

export interface AccentMeta {
  id: AccentId;
  label: string;
  color: string;
  darkColor: string;
}

export const ACCENTS: AccentMeta[] = [
  { id: "violet", label: "Violet", color: "#7C4DDB", darkColor: "#3E2479" },
  { id: "green", label: "Vert Papillon", color: "#29947A", darkColor: "#154338" },
  { id: "blue", label: "Bleu océan", color: "#2A6FDB", darkColor: "#153A7A" },
  { id: "rose", label: "Rose", color: "#D64074", darkColor: "#74203E" },
  { id: "amber", label: "Ambre", color: "#C97C12", darkColor: "#6B430B" },
];

export const THEME_OPTIONS: Array<{ id: ThemeMode; label: string; description: string }> = [
  { id: "light", label: "Clair", description: "Lumineux et net" },
  { id: "dark", label: "Sombre", description: "Doux pour les yeux" },
  { id: "system", label: "Système", description: "Comme ton appareil" },
];

export function resolveTheme(theme: ThemeMode): "light" | "dark" {
  if (theme === "system") {
    if (typeof window === "undefined") return "light";
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  return theme;
}

/** Applique le thème et l'accent sur <html> (variables CSS + color-scheme). */
export function applyAppearance(theme: ThemeMode, accent: AccentId): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const resolved = resolveTheme(theme);
  root.dataset.theme = resolved;
  root.dataset.themeMode = theme;
  root.dataset.accent = accent;
  root.style.colorScheme = resolved;
}

/** Script inline anti-FOUC exécuté avant l'hydratation React. */
export const APPEARANCE_INIT_SCRIPT = `
(function(){
  try {
    var raw = localStorage.getItem('papillon-ui-v1');
    var parsed = raw ? JSON.parse(raw) : null;
    var state = parsed && parsed.state ? parsed.state : {};
    var theme = state.theme || 'system';
    var accent = state.accent || 'violet';
    var prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    var resolved = theme === 'system' ? (prefersDark ? 'dark' : 'light') : theme;
    var root = document.documentElement;
    root.dataset.theme = resolved;
    root.dataset.themeMode = theme;
    root.dataset.accent = accent;
    root.style.colorScheme = resolved;
  } catch (e) {}
})();
`;
