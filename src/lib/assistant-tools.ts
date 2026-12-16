import type { AccentId, ThemeMode } from "@/lib/types";
import type { NavMode, WidgetId, WidgetSpan } from "@/lib/customization";

export type AssistantAction =
  | { type: "navigate"; page: string }
  | { type: "create_memo"; text: string; color?: string }
  | { type: "create_reminder"; title: string; dueAt: string }
  | { type: "create_event"; title: string; date: string; time?: string; color?: string }
  | { type: "toggle_homework"; match: string; done?: boolean }
  | { type: "rename_subject"; subject: string; name: string }
  | { type: "set_theme"; theme: ThemeMode }
  | { type: "set_accent"; accent: AccentId }
  | { type: "set_background"; backgroundId: string }
  | { type: "set_nav_mode"; mode: NavMode }
  | { type: "set_layout"; mode: "grid" | "list" }
  | { type: "set_widget"; widget: WidgetId; visible: boolean }
  | { type: "move_widget"; widget: WidgetId; direction: "up" | "down" }
  | { type: "set_widget_span"; widget: WidgetId; span: WidgetSpan }
  | { type: "create_flashcards"; subject?: string; text: string }
  | { type: "get_summary"; topic: "grades" | "schedule" | "homework" | "news" };

export interface AssistantToolDef {
  name: string;
  label: string;
  description: string;
  parameters: Record<string, unknown>;
}

const WIDGET_ENUM = [
  "average",
  "next-course",
  "today",
  "homework",
  "recent-grades",
  "subjects",
  "news",
  "memos",
  "reminders",
  "agenda",
];

export const ASSISTANT_TOOLS: AssistantToolDef[] = [
  {
    name: "navigate",
    label: "Ouvrir une page",
    description: "Ouvre une page de PapillonWeb (accueil, notes, emploi du temps, devoirs, etc.).",
    parameters: {
      type: "object",
      properties: {
        page: {
          type: "string",
          enum: [
            "/app",
            "/app/notes",
            "/app/emploi-du-temps",
            "/app/devoirs",
            "/app/organisation",
            "/app/ressources",
            "/app/assistant",
            "/app/messagerie",
            "/app/vie-scolaire",
            "/app/actualites",
            "/app/parametres",
          ],
        },
      },
      required: ["page"],
    },
  },
  {
    name: "create_memo",
    label: "Créer un pense-bête",
    description: "Ajoute un pense-bête coloré sur l'accueil et la page Organisation.",
    parameters: {
      type: "object",
      properties: {
        text: { type: "string" },
        color: { type: "string", enum: ["amber", "green", "blue", "rose", "violet"] },
      },
      required: ["text"],
    },
  },
  {
    name: "create_reminder",
    label: "Créer un rappel",
    description: "Programme un rappel avec une date et une heure (ISO 8601).",
    parameters: {
      type: "object",
      properties: {
        title: { type: "string" },
        dueAt: { type: "string", description: "Date et heure ISO 8601" },
      },
      required: ["title", "dueAt"],
    },
  },
  {
    name: "create_event",
    label: "Ajouter un événement",
    description: "Ajoute un événement dans l'agenda personnel (date yyyy-MM-dd, heure HH:mm facultative).",
    parameters: {
      type: "object",
      properties: {
        title: { type: "string" },
        date: { type: "string", description: "Date yyyy-MM-dd" },
        time: { type: "string", description: "Heure HH:mm facultative" },
        color: { type: "string" },
      },
      required: ["title", "date"],
    },
  },
  {
    name: "toggle_homework",
    label: "Cocher un devoir",
    description: "Marque un devoir comme fait ou à faire, en le retrouvant par matière ou par mot-clé.",
    parameters: {
      type: "object",
      properties: {
        match: { type: "string", description: "Matière ou mot-clé du devoir" },
        done: { type: "boolean" },
      },
      required: ["match"],
    },
  },
  {
    name: "rename_subject",
    label: "Renommer une matière",
    description: "Renomme une matière partout dans PapillonWeb.",
    parameters: {
      type: "object",
      properties: {
        subject: { type: "string" },
        name: { type: "string" },
      },
      required: ["subject", "name"],
    },
  },
  {
    name: "set_theme",
    label: "Changer le thème",
    description: "Passe le thème en clair, sombre ou système.",
    parameters: {
      type: "object",
      properties: { theme: { type: "string", enum: ["light", "dark", "system"] } },
      required: ["theme"],
    },
  },
  {
    name: "set_accent",
    label: "Changer la couleur d'accent",
    description: "Change la couleur principale de l'interface.",
    parameters: {
      type: "object",
      properties: { accent: { type: "string", enum: ["green", "blue", "violet", "rose", "amber"] } },
      required: ["accent"],
    },
  },
  {
    name: "set_background",
    label: "Changer l'arrière-plan",
    description: "Applique un arrière-plan prédéfini.",
    parameters: {
      type: "object",
      properties: {
        backgroundId: { type: "string", enum: ["none", "aurora", "sunset", "ocean", "forest", "rose", "mesh"] },
      },
      required: ["backgroundId"],
    },
  },
  {
    name: "set_nav_mode",
    label: "Changer la navigation",
    description: "Bascule entre la barre latérale et la topbar flottante.",
    parameters: {
      type: "object",
      properties: { mode: { type: "string", enum: ["sidebar", "top"] } },
      required: ["mode"],
    },
  },
  {
    name: "set_layout",
    label: "Changer la disposition",
    description: "Affiche les widgets de l'accueil en grille ou en liste.",
    parameters: {
      type: "object",
      properties: { mode: { type: "string", enum: ["grid", "list"] } },
      required: ["mode"],
    },
  },
  {
    name: "set_widget",
    label: "Afficher ou masquer un widget",
    description: "Ajoute ou retire un widget de l'accueil.",
    parameters: {
      type: "object",
      properties: {
        widget: { type: "string", enum: WIDGET_ENUM },
        visible: { type: "boolean" },
      },
      required: ["widget", "visible"],
    },
  },
  {
    name: "move_widget",
    label: "Déplacer un widget",
    description: "Monte ou descend un widget dans l'accueil.",
    parameters: {
      type: "object",
      properties: {
        widget: { type: "string", enum: WIDGET_ENUM },
        direction: { type: "string", enum: ["up", "down"] },
      },
      required: ["widget", "direction"],
    },
  },
  {
    name: "set_widget_span",
    label: "Redimensionner un widget",
    description: "Change la largeur d'un widget sur la grille de 12 colonnes (4, 6, 8 ou 12).",
    parameters: {
      type: "object",
      properties: {
        widget: { type: "string", enum: WIDGET_ENUM },
        span: { type: "number", enum: [4, 6, 8, 12] },
      },
      required: ["widget", "span"],
    },
  },
  {
    name: "create_flashcards",
    label: "Créer des flashcards",
    description: "Génère et enregistre un jeu de flashcards à partir d'un texte de cours.",
    parameters: {
      type: "object",
      properties: {
        subject: { type: "string" },
        text: { type: "string" },
      },
      required: ["text"],
    },
  },
  {
    name: "get_summary",
    label: "Lire tes données",
    description: "Résume tes notes, ton emploi du temps, tes devoirs ou les actualités.",
    parameters: {
      type: "object",
      properties: { topic: { type: "string", enum: ["grades", "schedule", "homework", "news"] } },
      required: ["topic"],
    },
  },
];

export const ASSISTANT_TOOL_LABELS: Record<string, string> = Object.fromEntries(
  ASSISTANT_TOOLS.map((tool) => [tool.name, tool.label]),
);

const WIDGET_IDS = new Set<string>(WIDGET_ENUM);
const ACCENTS = new Set(["green", "blue", "violet", "rose", "amber"]);
const THEMES = new Set(["light", "dark", "system"]);
const BACKGROUNDS = new Set(["none", "aurora", "sunset", "ocean", "forest", "rose", "mesh"]);
const PAGES = new Set([
  "/app",
  "/app/notes",
  "/app/emploi-du-temps",
  "/app/devoirs",
  "/app/organisation",
  "/app/ressources",
  "/app/assistant",
  "/app/messagerie",
  "/app/vie-scolaire",
  "/app/actualites",
  "/app/parametres",
]);

function str(value: unknown, max = 400): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, max);
}

/** Convertit un appel d'outil (nom + arguments) en action sûre pour le client. */
export function actionFromToolCall(name: string, rawArgs: unknown): AssistantAction | null {
  const args = rawArgs && typeof rawArgs === "object" ? (rawArgs as Record<string, unknown>) : {};
  switch (name) {
    case "navigate": {
      const page = str(args.page, 80);
      return page && PAGES.has(page) ? { type: "navigate", page } : null;
    }
    case "create_memo": {
      const text = str(args.text, 220);
      if (!text) return null;
      const color = str(args.color, 20) ?? "amber";
      return { type: "create_memo", text, color: ["amber", "green", "blue", "rose", "violet"].includes(color) ? color : "amber" };
    }
    case "create_reminder": {
      const title = str(args.title, 120);
      const dueAt = str(args.dueAt, 40);
      if (!title || !dueAt || Number.isNaN(new Date(dueAt).getTime())) return null;
      return { type: "create_reminder", title, dueAt: new Date(dueAt).toISOString() };
    }
    case "create_event": {
      const title = str(args.title, 120);
      const date = str(args.date, 20);
      if (!title || !date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
      const time = str(args.time, 10);
      const color = str(args.color, 20);
      return {
        type: "create_event",
        title,
        date,
        time: time && /^\d{2}:\d{2}$/.test(time) ? time : undefined,
        color: color && /^#[0-9a-fA-F]{6}$/.test(color) ? color : undefined,
      };
    }
    case "toggle_homework": {
      const match = str(args.match, 120);
      if (!match) return null;
      return { type: "toggle_homework", match, done: typeof args.done === "boolean" ? args.done : true };
    }
    case "rename_subject": {
      const subject = str(args.subject, 80);
      const newName = str(args.name, 40);
      return subject && newName ? { type: "rename_subject", subject, name: newName } : null;
    }
    case "set_theme": {
      const theme = str(args.theme, 20);
      return theme && THEMES.has(theme) ? { type: "set_theme", theme: theme as ThemeMode } : null;
    }
    case "set_accent": {
      const accent = str(args.accent, 20);
      return accent && ACCENTS.has(accent) ? { type: "set_accent", accent: accent as AccentId } : null;
    }
    case "set_background": {
      const backgroundId = str(args.backgroundId, 20);
      return backgroundId && BACKGROUNDS.has(backgroundId) ? { type: "set_background", backgroundId } : null;
    }
    case "set_nav_mode": {
      const mode = str(args.mode, 20);
      return mode === "sidebar" || mode === "top" ? { type: "set_nav_mode", mode } : null;
    }
    case "set_layout": {
      const mode = str(args.mode, 20);
      return mode === "grid" || mode === "list" ? { type: "set_layout", mode } : null;
    }
    case "set_widget": {
      const widget = str(args.widget, 30);
      if (!widget || !WIDGET_IDS.has(widget)) return null;
      return { type: "set_widget", widget: widget as WidgetId, visible: args.visible !== false };
    }
    case "move_widget": {
      const widget = str(args.widget, 30);
      const direction = str(args.direction, 10);
      if (!widget || !WIDGET_IDS.has(widget) || (direction !== "up" && direction !== "down")) return null;
      return { type: "move_widget", widget: widget as WidgetId, direction };
    }
    case "set_widget_span": {
      const widget = str(args.widget, 30);
      const span = Number(args.span);
      if (!widget || !WIDGET_IDS.has(widget) || ![4, 6, 8, 12].includes(span)) return null;
      return { type: "set_widget_span", widget: widget as WidgetId, span: span as WidgetSpan };
    }
    case "create_flashcards": {
      const text = str(args.text, 24_000);
      if (!text || text.length < 30) return null;
      return { type: "create_flashcards", subject: str(args.subject, 80) ?? undefined, text };
    }
    case "get_summary": {
      const topic = str(args.topic, 20);
      return topic === "grades" || topic === "schedule" || topic === "homework" || topic === "news"
        ? { type: "get_summary", topic }
        : null;
    }
    default:
      return null;
  }
}

export function describeAction(action: AssistantAction): string {
  switch (action.type) {
    case "navigate":
      return `Ouvrir ${action.page}`;
    case "create_memo":
      return "Créer un pense-bête";
    case "create_reminder":
      return "Créer un rappel";
    case "create_event":
      return "Ajouter un événement";
    case "toggle_homework":
      return action.done === false ? "Décocher un devoir" : "Cocher un devoir";
    case "rename_subject":
      return `Renommer en « ${action.name} »`;
    case "set_theme":
      return `Thème ${action.theme}`;
    case "set_accent":
      return `Accent ${action.accent}`;
    case "set_background":
      return `Fond ${action.backgroundId}`;
    case "set_nav_mode":
      return action.mode === "top" ? "Passer en topbar flottante" : "Passer en barre latérale";
    case "set_layout":
      return action.mode === "grid" ? "Disposition grille" : "Disposition liste";
    case "set_widget":
      return action.visible ? "Afficher un widget" : "Masquer un widget";
    case "move_widget":
      return "Déplacer un widget";
    case "set_widget_span":
      return `Taille ${action.span}/12`;
    case "create_flashcards":
      return "Créer des flashcards";
    case "get_summary":
      return "Lire tes données";
  }
}
