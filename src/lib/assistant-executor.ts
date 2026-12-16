import type { AssistantAction } from "@/lib/assistant-tools";
import type { AiStudyResult } from "@/lib/ai-local";
import { postJson } from "@/lib/client-api";
import { widgetLabel } from "@/lib/customization";
import { getSubjectMeta } from "@/lib/subjects";
import {
  coursesForDay,
  formatDecimal,
  formatDueLabel,
  getNextCourse,
  getPeriodById,
  sortHomework,
} from "@/lib/stats";
import { stripHtml } from "@/lib/utils";
import type { SchoolData } from "@/lib/types";
import { useAppStore } from "@/stores/use-app-store";
import { useCustomizationStore } from "@/stores/use-customization-store";
import { useUiStore } from "@/stores/use-ui-store";

function normalize(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const SUBJECT_ALIASES: Array<[RegExp, RegExp]> = [
  [/math/, /math/],
  [/francais|lettres/, /francais|lettres/],
  [/svt|biologie/, /sciences de la vie|svt|biologie/],
  [/ses|economie/, /sciences economiques|ses|economie/],
  [/hist|hg|geo/, /histoire|geographie/],
  [/anglais/, /anglais/],
  [/espagnol/, /espagnol/],
  [/allemand/, /allemand/],
  [/physique|chimie/, /physique|chimie/],
  [/philo/, /philosophie/],
  [/eps|sport/, /eps|sport|education physique/],
  [/nsi|info|techno/, /nsi|numerique|informatique|technologie/],
  [/arts/, /arts/],
  [/musique/, /musique/],
];

/** Compare une matière à une recherche en gérant les abréviations courantes (maths, SVT, SES…). */
function subjectMatches(subject: string, needle: string): boolean {
  const s = normalize(subject);
  const n = normalize(needle).replace(/^(?:les?|la|le)\s+/, "");
  if (!n) return false;
  if (s.includes(n) || n.includes(s)) return true;
  return SUBJECT_ALIASES.some(([queryPattern, subjectPattern]) => queryPattern.test(n) && subjectPattern.test(s));
}

function buildSummary(topic: "grades" | "schedule" | "homework" | "news", data: SchoolData | null): string {
  if (!data) return "Je n'ai pas encore accès à tes données.";
  if (topic === "grades") {
    const period = getPeriodById(data, useAppStore.getState().activePeriodId);
    if (!period || period.subjects.length === 0) return "Aucune note n'est disponible pour le moment.";
    const subjects = period.subjects.filter((subject) => subject.average !== null).sort((a, b) => (b.average ?? 0) - (a.average ?? 0));
    const best = subjects[0];
    const worst = subjects[subjects.length - 1];
    const lines = [
      `Moyenne générale (${period.name}) : ${formatDecimal(period.average)}/20${period.classAverage !== null ? ` · classe ${formatDecimal(period.classAverage)}/20` : ""}.`,
    ];
    if (best) lines.push(`Meilleure matière : ${getSubjectMeta(best.name).name} (${formatDecimal(best.average)}/20).`);
    if (worst && worst.id !== best?.id) lines.push(`À consolider : ${getSubjectMeta(worst.name).name} (${formatDecimal(worst.average)}/20).`);
    lines.push(`${subjects.length} matière${subjects.length > 1 ? "s" : ""} évaluée${subjects.length > 1 ? "s" : ""}.`);
    return lines.join("\n");
  }
  if (topic === "homework") {
    const pending = sortHomework(data.homework.filter((item) => !item.done));
    if (pending.length === 0) return "Tout est fait : aucun devoir en attente pour cette semaine.";
    const lines = pending.slice(0, 5).map((item) => {
      const meta = getSubjectMeta(item.subject);
      const description = stripHtml(item.description).replace(/\s+/g, " ").trim();
      return `• ${meta.name} — ${description.slice(0, 90)}${description.length > 90 ? "…" : ""} (${formatDueLabel(item.dueDate)})`;
    });
    if (pending.length > 5) lines.push(`… et ${pending.length - 5} autre${pending.length - 5 > 1 ? "s" : ""}.`);
    return `${pending.length} devoir${pending.length > 1 ? "s" : ""} en attente :\n${lines.join("\n")}`;
  }
  if (topic === "schedule") {
    const now = new Date();
    const today = coursesForDay(data.timetable, now);
    if (today.length > 0) {
      const lines = today.slice(0, 6).map((course) => {
        const meta = getSubjectMeta(course.subject);
        const start = new Date(course.from);
        const end = new Date(course.to);
        const time = `${String(start.getHours()).padStart(2, "0")}h${String(start.getMinutes()).padStart(2, "0")}–${String(end.getHours()).padStart(2, "0")}h${String(end.getMinutes()).padStart(2, "0")}`;
        return `• ${time} ${meta.name}${course.room ? ` (${course.room})` : ""}${course.status === "canceled" ? " · annulé" : ""}`;
      });
      return `Aujourd'hui, ${today.length} cours :\n${lines.join("\n")}`;
    }
    const next = getNextCourse(data.timetable, now);
    if (next) {
      const meta = getSubjectMeta(next.subject);
      const start = new Date(next.from);
      return `Aucun cours aujourd'hui. Prochain cours : ${meta.name} ${start.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })} à ${String(start.getHours()).padStart(2, "0")}h${String(start.getMinutes()).padStart(2, "0")}${next.room ? ` en ${next.room}` : ""}.`;
    }
    return "Aucun cours prévu cette semaine.";
  }
  const news = [...data.news].sort((a, b) => b.date.localeCompare(a.date));
  if (news.length === 0) return "Aucune actualité pour le moment.";
  const unread = news.filter((item) => !item.read).length;
  const lines = news.slice(0, 3).map((item) => `• ${item.title} (${item.category})`);
  return `${unread} actualité${unread > 1 ? "s" : ""} non lue${unread > 1 ? "s" : ""} sur ${news.length} :\n${lines.join("\n")}`;
}

export interface ExecuteAssistantResult {
  results: string[];
  summary: string | null;
}

/** Exécute les actions MCP renvoyées par l'assistant sur les stores de l'application. */
export async function executeAssistantActions(
  actions: AssistantAction[],
  options: { navigate: (path: string) => void },
): Promise<ExecuteAssistantResult> {
  const results: string[] = [];
  const summaries: string[] = [];
  const custom = useCustomizationStore.getState();
  const ui = useUiStore.getState();
  const app = useAppStore.getState();

  for (const action of actions) {
    try {
      switch (action.type) {
        case "navigate": {
          options.navigate(action.page);
          results.push("Page ouverte");
          break;
        }
        case "create_memo": {
          custom.addMemo(action.text, action.color ?? "amber");
          results.push(`Pense-bête ajouté : « ${action.text.slice(0, 60)}${action.text.length > 60 ? "…" : ""} »`);
          break;
        }
        case "create_reminder": {
          custom.addReminder(action.title, action.dueAt);
          const date = new Date(action.dueAt);
          results.push(
            `Rappel ajouté : « ${action.title} » (${date.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" })} à ${String(date.getHours()).padStart(2, "0")}h${String(date.getMinutes()).padStart(2, "0")})`,
          );
          break;
        }
        case "create_event": {
          custom.addEvent(action.title, action.date, action.time, action.color ?? "#29947A");
          results.push(`Événement ajouté : « ${action.title} »`);
          break;
        }
        case "toggle_homework": {
          const data = useAppStore.getState().data;
          const needle = normalize(action.match);
          const homework = data?.homework ?? [];
          const matches = homework.filter((item) => {
            const description = normalize(stripHtml(item.description));
            return subjectMatches(item.subject, action.match) || description.includes(needle);
          });
          const target = matches.find((item) => item.done !== (action.done ?? true)) ?? matches[0];
          if (!target) {
            results.push(`Aucun devoir trouvé pour « ${action.match} »`);
            break;
          }
          await useAppStore.getState().toggleHomework(target.id, action.done ?? true);
          const meta = getSubjectMeta(target.subject);
          results.push(
            action.done === false
              ? `Devoir remis à faire : ${meta.name}`
              : `Devoir coché : ${meta.name} — ${stripHtml(target.description).slice(0, 50)}${stripHtml(target.description).length > 50 ? "…" : ""}`,
          );
          break;
        }
        case "rename_subject": {
          const data = useAppStore.getState().data;
          const needle = normalize(action.subject);
          let original = action.subject;
          if (data) {
            for (const period of data.periods) {
              for (const subject of period.subjects) {
                if (subjectMatches(subject.name, action.subject)) {
                  original = subject.name;
                  break;
                }
              }
            }
          }
          custom.setSubjectRename(original, action.name);
          results.push(`Matière renommée : « ${action.name} »`);
          break;
        }
        case "set_theme": {
          ui.setTheme(action.theme);
          results.push(`Thème ${action.theme === "dark" ? "sombre" : action.theme === "light" ? "clair" : "système"} activé`);
          break;
        }
        case "set_accent": {
          ui.setAccent(action.accent);
          results.push("Couleur d'accent mise à jour");
          break;
        }
        case "set_background": {
          custom.setBackgroundId(action.backgroundId);
          custom.setBackgroundImage(undefined);
          results.push("Arrière-plan mis à jour");
          break;
        }
        case "set_nav_mode": {
          custom.setNavMode(action.mode);
          results.push(action.mode === "top" ? "Topbar flottante activée" : "Barre latérale activée");
          break;
        }
        case "set_layout": {
          custom.setLayoutMode(action.mode);
          results.push(action.mode === "grid" ? "Accueil en grille" : "Accueil en liste");
          break;
        }
        case "set_widget": {
          const current = useCustomizationStore.getState();
          const isVisible = current.widgets.includes(action.widget);
          if (action.visible && !isVisible) {
            current.toggleWidget(action.widget);
            results.push(`Widget ajouté : ${widgetLabel(action.widget)}`);
          } else if (!action.visible && isVisible) {
            if (current.widgets.length <= 1) {
              results.push("Garde au moins un widget sur l'accueil");
            } else {
              current.toggleWidget(action.widget);
              results.push(`Widget masqué : ${widgetLabel(action.widget)}`);
            }
          } else {
            results.push(`Widget déjà ${action.visible ? "affiché" : "masqué"} : ${widgetLabel(action.widget)}`);
          }
          break;
        }
        case "move_widget": {
          custom.moveWidget(action.widget, action.direction === "up" ? -1 : 1);
          results.push(`Widget déplacé : ${widgetLabel(action.widget)}`);
          break;
        }
        case "set_widget_span": {
          custom.setWidgetSpan(action.widget, action.span);
          results.push(`Taille du widget ${widgetLabel(action.widget)} : ${action.span}/12`);
          break;
        }
        case "create_flashcards": {
          const response = await postJson<{ provider: "ai" | "local"; result: AiStudyResult; aiConfigured: boolean }>(
            "/api/ai/generate",
            { mode: "flashcards", subject: action.subject, text: action.text },
          );
          useCustomizationStore.getState().addDeck({
            title: response.result.title,
            subject: action.subject,
            cards: response.result.cards,
          });
          results.push(`Jeu de flashcards créé : ${response.result.title} (${response.result.cards.length} carte${response.result.cards.length > 1 ? "s" : ""})`);
          break;
        }
        case "get_summary": {
          summaries.push(buildSummary(action.topic, useAppStore.getState().data));
          break;
        }
      }
    } catch (error) {
      results.push(error instanceof Error ? `Action impossible : ${error.message}` : "Action impossible");
    }
  }

  return { results, summary: summaries.length > 0 ? summaries.join("\n\n") : null };
}
