import type { AssistantAction } from "@/lib/assistant-tools";
import type { WidgetId, WidgetSpan } from "@/lib/customization";

export interface LocalAssistantResult {
  reply: string;
  actions: AssistantAction[];
}

function normalize(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’]/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

const WEEKDAYS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];

const DATE_PHRASES: RegExp[] = [
  /\b(?:dans|pour)\s+\d+\s*(?:minutes?|min|heures?|h|jours?|semaines?)\b/g,
  /\b(?:pour\s+|a\s+|le\s+|ce\s+|cet\s+|cette\s+)?(?:apres-demain|demain|aujourd'hui|ce soir|ce matin|cet apres-midi)\b/g,
  /\b(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)(?:\s+prochain)?\b/g,
  /(?:^|\s)(?:[aà]|vers|pour|des)?\s*\d{1,2}\s*(?:h|:)\s*\d{0,2}\b/g,
  /\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/g,
  /(?:^|\s)(?:[aà]|vers|pour)?\s*(?:midi|minuit)\b/g,
  /\bprochain\b/g,
];

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function formatDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function parseWhen(raw: string, now: Date, defaultHour = 9): { date: Date; hasDate: boolean; hasTime: boolean } {
  const text = normalize(raw);
  const date = new Date(now);
  date.setSeconds(0, 0);
  let hasDate = false;
  let hasTime = false;

  const relative = text.match(/\bdans\s+(\d+)\s*(minutes?|min|heures?|h|jours?|semaines?)\b/);
  if (relative) {
    const amount = Number(relative[1]);
    const unit = relative[2];
    if (unit.startsWith("min")) date.setMinutes(date.getMinutes() + amount);
    else if (unit.startsWith("h")) date.setHours(date.getHours() + amount);
    else if (unit.startsWith("semaine")) date.setDate(date.getDate() + amount * 7);
    else date.setDate(date.getDate() + amount);
    return { date, hasDate: true, hasTime: true };
  }

  if (/\bapres-demain\b/.test(text)) {
    date.setDate(date.getDate() + 2);
    hasDate = true;
  } else if (/\bdemain\b/.test(text)) {
    date.setDate(date.getDate() + 1);
    hasDate = true;
  } else if (/\baujourd'hui\b|\bce soir\b|\bce matin\b|\bcet apres-midi\b/.test(text)) {
    hasDate = true;
  }

  const weekday = text.match(/\b(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\b/);
  if (weekday) {
    const target = WEEKDAYS.indexOf(weekday[1]);
    const current = date.getDay();
    let diff = (target - current + 7) % 7;
    if (diff === 0) diff = 7;
    date.setDate(date.getDate() + diff);
    hasDate = true;
  }

  const explicit = text.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);
  if (explicit) {
    const day = Number(explicit[1]);
    const month = Number(explicit[2]) - 1;
    const yearPart = explicit[3];
    let year = yearPart ? Number(yearPart) : date.getFullYear();
    if (yearPart && yearPart.length === 2) year += 2000;
    const candidate = new Date(year, month, day, 9, 0, 0, 0);
    if (Number.isFinite(candidate.getTime()) && month >= 0 && month < 12 && day >= 1 && day <= 31) {
      if (!yearPart && candidate.getTime() < now.getTime() - 86_400_000) candidate.setFullYear(year + 1);
      date.setFullYear(candidate.getFullYear(), candidate.getMonth(), candidate.getDate());
      hasDate = true;
    }
  }

  const time = text.match(/\b(\d{1,2})\s*(?:h|:)\s*(\d{0,2})\b/);
  if (time) {
    const hours = Number(time[1]);
    const minutes = time[2] ? Number(time[2]) : 0;
    if (hours >= 0 && hours <= 23 && minutes >= 0 && minutes <= 59) {
      date.setHours(hours, minutes, 0, 0);
      hasTime = true;
    }
  } else if (/\bmidi\b/.test(text)) {
    date.setHours(12, 0, 0, 0);
    hasTime = true;
  } else if (/\bminuit\b/.test(text)) {
    date.setHours(0, 0, 0, 0);
    hasTime = true;
  } else if (/\bce soir\b/.test(text)) {
    date.setHours(19, 0, 0, 0);
    hasTime = true;
  } else if (/\bce matin\b/.test(text)) {
    date.setHours(8, 0, 0, 0);
    hasTime = true;
  } else if (/\bcet apres-midi\b/.test(text)) {
    date.setHours(14, 0, 0, 0);
    hasTime = true;
  }

  if (!hasTime) {
    date.setHours(defaultHour, 0, 0, 0);
    if (!hasDate && date.getTime() <= now.getTime()) date.setDate(date.getDate() + 1);
  } else if (!hasDate && date.getTime() <= now.getTime()) {
    date.setDate(date.getDate() + 1);
  }

  return { date, hasDate, hasTime };
}

function cleanTitle(raw: string, fallback: string): string {
  let title = raw;
  for (const pattern of DATE_PHRASES) title = title.replace(pattern, " ");
  title = title.replace(/\s+/g, " ").trim();
  let previous = "";
  while (previous !== title) {
    previous = title;
    title = title
      .replace(/^[\s:,-]*(?:pour|[aà]|au|aux|le|la|les|un|une|de|d'|ce|cet|cette|:|-)\s+/i, "")
      .replace(/(?:^|\s)(?:pour|[aà]|au|aux|le|la|les|un|une|de|d'|ce|cet|cette|stp|s'il te plait|merci)[\s:,-]*$/i, "")
      .replace(/^[\s:,-]+|[\s:,-]+$/g, "")
      .trim();
  }
  return title || fallback;
}

const PAGE_PATTERNS: Array<[RegExp, string, string]> = [
  [/emploi du temps|planning|\bedt\b/, "/app/emploi-du-temps", "l'emploi du temps"],
  [/\bnotes?\b|\bbulletin\b|\bmoyennes?\b/, "/app/notes", "les notes"],
  [/\bdevoirs?\b/, "/app/devoirs", "les devoirs"],
  [/\baccueil\b|vue d'ensemble|tableau de bord/, "/app", "l'accueil"],
  [/\bactualites?\b|\bnews\b/, "/app/actualites", "les actualités"],
  [/\bmessagerie\b|\bmessages?\b|\bdiscussions?\b/, "/app/messagerie", "la messagerie"],
  [/vie scolaire|\bcarnet\b|\babsences?\b/, "/app/vie-scolaire", "la vie scolaire"],
  [/\bressources?\b|\bcasier\b|\bdocuments?\b/, "/app/ressources", "les ressources"],
  [/\borganisation\b|\bpense-betes?\b/, "/app/organisation", "l'organisation"],
  [/\bassistant\b|\bchatbot\b/, "/app/assistant", "l'assistant IA"],
  [/\bparametres?\b|\breglages?\b/, "/app/parametres", "les paramètres"],
];

const WIDGET_PATTERNS: Array<[RegExp, string, string]> = [
  [/moyenne|note/, "average", "Moyenne générale"],
  [/prochain cours|cours suivant/, "next-course", "Prochain cours"],
  [/journee|ma journee/, "today", "Ma journée"],
  [/devoirs?/, "homework", "Devoirs à faire"],
  [/dernieres? notes?|notes recentes|recentes evaluations?/, "recent-grades", "Dernières notes"],
  [/matieres?/, "subjects", "Mes matières"],
  [/actualites?|news/, "news", "Actualités"],
  [/pense-betes?|memos?/, "memos", "Pense-bêtes"],
  [/rappels?/, "reminders", "Rappels"],
  [/agenda/, "agenda", "Mon agenda"],
];

const ACCENT_WORDS: Array<[RegExp, "green" | "blue" | "violet" | "rose" | "amber", string]> = [
  [/\bvert\b|\bgreen\b/, "green", "vert"],
  [/\bbleu\b|\bblue\b/, "blue", "bleu"],
  [/\bviolet\b|\bpurple\b/, "violet", "violet"],
  [/\brose\b|\bpink\b/, "rose", "rose"],
  [/\bambre\b|\bamber\b|\borange\b/, "amber", "ambre"],
];

const BACKGROUND_WORDS: Array<[RegExp, string, string]> = [
  [/aurore|aurora/, "aurora", "Aurore"],
  [/coucher de soleil|sunset/, "sunset", "Coucher de soleil"],
  [/ocean|mer/, "ocean", "Océan"],
  [/foret|forest/, "forest", "Forêt"],
  [/rose poudre|rose poudré/, "rose", "Rose poudré"],
  [/mesh/, "mesh", "Mesh"],
  [/signature|aucun|par defaut|defaut/, "none", "Signature"],
];

const HELP_TEXT =
  "Je peux exécuter des actions dans PapillonWeb : ouvrir une page, créer un pense-bête, un rappel ou un événement, cocher un devoir, renommer une matière, changer le thème, l'accent, l'arrière-plan, la navigation (sidebar ou topbar flottante), la disposition et les widgets, créer des flashcards, ou résumer tes notes, ton emploi du temps, tes devoirs et les actualités. Demande-moi par exemple : « Ajoute un pense-bête : réviser le contrôle de maths ».";

/** Assistant local déterministe (sans clé IA) : comprend les commandes françaises courantes et renvoie des actions MCP. */
export function localAssistantReply(message: string, now: Date = new Date()): LocalAssistantResult {
  const raw = message.trim();
  const n = normalize(raw);
  if (!raw) return { reply: "Dis-moi ce que je peux faire pour toi.", actions: [] };

  if (/\b(aide|help|que peux[- ]tu faire|quelles actions|actions disponibles|commandes)\b/.test(n) || /^(?:\?|menu)$/.test(n)) {
    return { reply: HELP_TEXT, actions: [] };
  }

  /* ------------------------------- Pense-bêtes ------------------------------ */
  if (/pense[- ]?bete|\bmemo\b|post[- ]?it/.test(n)) {
    const match =
      raw.match(
        /(?:ajoute|ajouter|cree|creer|note|ecris|ecrire|mets?|retiens)\s*(?:un\s+|une\s+)?(?:pense[- ]?b[eê]te|memo|post[- ]?it)?\s*(?::|de|disant|que|avec)?\s*(.+)/i,
      ) ?? raw.match(/(?:pense[- ]?b[eê]te|memo|post[- ]?it)\s*(?::|de|disant|que|avec)?\s*(.+)/i);
    let text = match?.[1]?.trim() ?? "";
    let color = "amber";
    for (const [pattern, id] of [
      [/\bjaune\b|\bamber\b/, "amber"],
      [/\bvert\b|\bgreen\b/, "green"],
      [/\bbleu\b|\bblue\b/, "blue"],
      [/\brose\b|\bpink\b/, "rose"],
      [/\bviolet\b|\bpurple\b/, "violet"],
    ] as const) {
      if (pattern.test(n)) {
        color = id;
        break;
      }
    }
    text = text.replace(/\s+(?:en\s+)?(?:jaune|vert|bleu|rose|violet)\s*$/i, "").replace(/^["«\s]+|["»\s]+$/g, "").trim();
    if (!text) {
      return { reply: "Quel texte veux-tu que je note dans ton pense-bête ?", actions: [] };
    }
    return {
      reply: `C'est noté ! J'ai ajouté le pense-bête « ${text} ».`,
      actions: [{ type: "create_memo", text, color }],
    };
  }

  /* --------------------------------- Rappels -------------------------------- */
  if (/rappelle[- ]?moi|\brappel\b/.test(n)) {
    const match = raw.match(/(?:rappelle[- ]?moi|ajoute\s+(?:un\s+)?rappel|cr[eé]e\s+(?:un\s+)?rappel|rappel)\s*(?:de|d'|pour|:)?\s*(.+)/i);
    const body = match?.[1]?.trim() ?? "";
    if (!body) return { reply: "Que dois-je te rappeler, et quand ?", actions: [] };
    const when = parseWhen(body, now, 9);
    const title = cleanTitle(body, "Rappel");
    return {
      reply: `Rappel programmé : « ${title} » le ${when.date.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })} à ${pad(when.date.getHours())}h${pad(when.date.getMinutes())}.`,
      actions: [{ type: "create_reminder", title, dueAt: when.date.toISOString() }],
    };
  }

  /* -------------------------------- Événements ------------------------------ */
  if (/\b(evenement|agenda|rendez-vous|\brdv\b|controle|sortie|match)\b/.test(n) && !/\bwidget\b/.test(n) && /\b(ajoute|ajouter|cree|creer|planifie|programme|mets?|note)\b/.test(n)) {
    const match = raw.match(
      /(?:ajoute|ajouter|cree|creer|planifie|programmer|programme|mets?|note)\s+(?:un\s+|une\s+)?(?:evenement|événement|agenda|rendez-vous|rdv|controle|contrôle|sortie|match)?\s*(?::|pour|le|de)?\s*(.+)/i,
    );
    const body = match?.[1]?.trim() ?? "";
    if (!body) return { reply: "Quel événement veux-tu ajouter, et pour quelle date ?", actions: [] };
    const when = parseWhen(body, now, 9);
    const title = cleanTitle(body, "Événement");
    return {
      reply: `Événement ajouté à ton agenda : « ${title} » le ${when.date.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}${when.hasTime ? ` à ${pad(when.date.getHours())}h${pad(when.date.getMinutes())}` : ""}.`,
      actions: [
        {
          type: "create_event",
          title,
          date: formatDateKey(when.date),
          time: when.hasTime ? `${pad(when.date.getHours())}:${pad(when.date.getMinutes())}` : undefined,
        },
      ],
    };
  }

  /* --------------------------------- Devoirs -------------------------------- */
  if (/\b(devoir|devoirs)\b/.test(n) && /\b(marque|coche|termine|valide|fait|decoche|enleve|retire)\b/.test(n)) {
    const done = !/\b(decoche|decocher|pas fait|a faire|remets?|retire|enleve)\b/.test(n);
    const match = raw.match(/(?:devoirs?|devoir)\s+(?:de|en|pour|:)?\s*(.+?)(?:\s+(?:comme\s+)?(?:fait|termine|terminé|ok|valide|validé))?$/i);
    let target = match?.[1]?.trim() ?? "";
    target = target
      .replace(/^(?:le|la|les|un|une)\s+/i, "")
      .replace(/\s+(?:comme\s+)?(?:fait|termine|terminé|ok|valide|validé).*$/i, "")
      .trim();
    if (!target) return { reply: "Quel devoir veux-tu cocher ? Donne-moi la matière ou un mot-clé.", actions: [] };
    return {
      reply: done ? `Je coche le devoir correspondant à « ${target} ».` : `Je remets à faire le devoir correspondant à « ${target} ».`,
      actions: [{ type: "toggle_homework", match: target, done }],
    };
  }

  /* ------------------------------ Renommer matière -------------------------- */
  const rename = raw.match(/(?:renomme|appelle)\s+(?:la\s+mati[eè]re\s+|le\s+cours\s+|la\s+)?(.+?)\s+en\s+(.+)/i);
  if (rename) {
    const subject = rename[1].replace(/^["«\s]+|["»\s]+$/g, "").trim();
    const name = rename[2].replace(/^["«\s]+|["»\s]+$/g, "").trim();
    if (subject && name) {
      return {
        reply: `J'ai renommé « ${subject} » en « ${name} ».`,
        actions: [{ type: "rename_subject", subject, name }],
      };
    }
  }

  /* --------------------------------- Thème ---------------------------------- */
  if (/\b(theme|mode)\s+(sombre|clair|systeme)\b|\b(dark|light)\b/.test(n)) {
    const theme = /sombre|\bdark\b/.test(n) ? "dark" : /clair|\blight\b/.test(n) ? "light" : "system";
    const label = theme === "dark" ? "sombre" : theme === "light" ? "clair" : "système";
    return { reply: `Thème ${label} activé.`, actions: [{ type: "set_theme", theme }] };
  }

  /* --------------------------------- Accent --------------------------------- */
  if (/\b(accent|couleur|theme)\b/.test(n)) {
    for (const [pattern, accent, label] of ACCENT_WORDS) {
      if (pattern.test(n)) {
        return { reply: `Couleur d'accent passée en ${label}.`, actions: [{ type: "set_accent", accent }] };
      }
    }
  }

  /* ------------------------------ Arrière-plan ------------------------------ */
  if (/\b(fond|arriere[- ]plan|background)\b/.test(n)) {
    for (const [pattern, backgroundId, label] of BACKGROUND_WORDS) {
      if (pattern.test(n)) {
        return { reply: `Arrière-plan « ${label} » appliqué.`, actions: [{ type: "set_background", backgroundId }] };
      }
    }
  }

  /* ------------------------------- Navigation ------------------------------- */
  if (/\b(mode top|topbar|barre (?:du )?haut|menu (?:en )?haut|sans sidebar|sans barre laterale)\b/.test(n)) {
    return { reply: "Navigation passée en topbar flottante.", actions: [{ type: "set_nav_mode", mode: "top" }] };
  }
  if (/\b(mode sidebar|barre laterale|menu a gauche)\b/.test(n)) {
    return { reply: "Navigation passée en barre latérale.", actions: [{ type: "set_nav_mode", mode: "sidebar" }] };
  }

  /* ------------------------------- Disposition ------------------------------ */
  if (/\b(mode liste|disposition liste|en liste)\b/.test(n)) {
    return { reply: "Accueil passé en liste.", actions: [{ type: "set_layout", mode: "list" }] };
  }
  if (/\b(mode grille|disposition grille|en grille)\b/.test(n)) {
    return { reply: "Accueil passé en grille.", actions: [{ type: "set_layout", mode: "grid" }] };
  }

  /* --------------------------------- Widgets -------------------------------- */
  const spanMatch = raw.match(/(?:widget\s+)?(.+?)\s+(?:en|taille)\s+(petit|moyen|large|pleine largeur|\bs\b|\bm\b|\bl\b|\bxl\b)/i);
  if (spanMatch && /\bwidget\b/.test(n)) {
    const target = normalize(spanMatch[1]);
    const size = normalize(spanMatch[2]);
    const span = size === "petit" || size === "s" ? 4 : size === "moyen" || size === "m" ? 6 : size === "large" || size === "l" ? 8 : 12;
    for (const [pattern, widget, label] of WIDGET_PATTERNS) {
      if (pattern.test(target)) {
        return {
          reply: `Widget « ${label} » agrandi (${span}/12 colonnes).`,
          actions: [{ type: "set_widget_span", widget: widget as WidgetId, span: span as WidgetSpan }],
        };
      }
    }
  }

  const widgetMatch = raw.match(/(ajoute|affiche|montre|masque|cache|supprime|enleve|retire|mets?)\s+(?:le\s+|l'|la\s+)?widget\s+(.+)/i);
  if (widgetMatch) {
    const verb = normalize(widgetMatch[1]);
    const visible = ["ajoute", "affiche", "montre", "mets", "met"].includes(verb);
    const target = normalize(widgetMatch[2]);
    for (const [pattern, widget, label] of WIDGET_PATTERNS) {
      if (pattern.test(target)) {
        return {
          reply: visible ? `Widget « ${label} » ajouté à l'accueil.` : `Widget « ${label} » masqué de l'accueil.`,
          actions: [{ type: "set_widget", widget: widget as WidgetId, visible }],
        };
      }
    }
  }

  /* ------------------------------- Flashcards ------------------------------- */
  if (/\bflashcards?\b|cartes? de revision/.test(n) && /\b(cree|creer|genere|generer|fais|prepare|donne)\b/.test(n)) {
    const match = raw.match(/(?:flashcards?|cartes? de revision)\s*(?:sur|de|pour|:)?\s*(.+)/i);
    const text = match?.[1]?.trim() ?? "";
    if (text.length < 30) {
      return {
        reply: "Colle-moi le texte de ton cours après ta demande (au moins quelques phrases) et je crée les flashcards.",
        actions: [],
      };
    }
    return {
      reply: "Je prépare ton jeu de flashcards à partir de ce texte.",
      actions: [{ type: "create_flashcards", text }],
    };
  }

  /* -------------------------------- Résumés --------------------------------- */
  const wantsSummary =
    /\b(quelles?|quels?|combien|resume|resumer|liste|donne[- ]moi|montre[- ]moi|qu'est[- ]ce|est[- ]ce|c'est quoi)\b/.test(n) ||
    /^(?:mes|mon|ma)\s+(?:notes|devoirs|emploi du temps|cours|actualites)/.test(n) ||
    /\?$/.test(n);
  if (wantsSummary) {
    if (/\bdevoirs?\b/.test(n)) return { reply: "Je regarde tes devoirs.", actions: [{ type: "get_summary", topic: "homework" }] };
    if (/\bnotes?\b|\bmoyenne\b|\bbulletin\b/.test(n)) return { reply: "Je regarde tes notes.", actions: [{ type: "get_summary", topic: "grades" }] };
    if (/emploi du temps|\bcours\b|planning|\bedt\b/.test(n)) return { reply: "Je regarde ton emploi du temps.", actions: [{ type: "get_summary", topic: "schedule" }] };
    if (/\bactualites?\b|\bnews\b/.test(n)) return { reply: "Je regarde les actualités.", actions: [{ type: "get_summary", topic: "news" }] };
  }

  /* -------------------------------- Navigation ------------------------------ */
  const wantsNavigate =
    /\b(ouvre|ouvrir|va sur|aller sur|affiche|afficher|emmene|dirige|amene|passe sur|go)\b/.test(n) ||
    /^page\s+/.test(n) ||
    /^(?:notes|emploi du temps|devoirs|actualites|messagerie|vie scolaire|ressources|organisation|assistant|parametres|accueil)$/.test(n);
  if (wantsNavigate) {
    for (const [pattern, page, label] of PAGE_PATTERNS) {
      if (pattern.test(n)) {
        return { reply: `J'ouvre ${label}.`, actions: [{ type: "navigate", page }] };
      }
    }
  }

  return {
    reply:
      "Je n'ai pas compris cette demande. Je peux ouvrir une page, créer un pense-bête, un rappel ou un événement, cocher un devoir, changer le thème ou les widgets, créer des flashcards ou résumer tes données. Dis « aide » pour la liste complète.",
    actions: [],
  };
}
