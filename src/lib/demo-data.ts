import {
  addDays,
  addHours,
  addMinutes,
  format,
  isBefore,
  isSameDay,
  parseISO,
  setHours,
  setMinutes,
  startOfDay,
} from "date-fns";
import type {
  AccountInfo,
  AttendanceSummary,
  Course,
  Grade,
  Homework,
  NewsItem,
  Period,
  SchoolData,
  Subject,
  WeekData,
} from "@/lib/types";
import { getSubjectMeta } from "@/lib/subjects";
import { clamp, getWeekRange, getWeekStart, normalizeTo20, weekKey } from "@/lib/utils";

export const DEMO_ACCOUNT: AccountInfo = {
  provider: "demo",
  providerLabel: "Démo",
  firstName: "Léa",
  lastName: "Martin",
  schoolName: "Lycée Chateaubriand",
  className: "Première 2",
  level: "high-school",
};

/* -------------------------------------------------------------------------- */
/*                                   Notes                                    */
/* -------------------------------------------------------------------------- */

interface DemoGradeDef {
  description: string;
  score: number;
  outOf: number;
  coefficient: number;
  classAverage: number;
  min: number;
  max: number;
}

interface DemoSubjectDef {
  id: string;
  name: string;
  coefficient: number;
  classAverage: number;
  grades: DemoGradeDef[];
}

const DEMO_SUBJECTS: DemoSubjectDef[] = [
  {
    id: "maths",
    name: "Mathématiques",
    coefficient: 4,
    classAverage: 12.4,
    grades: [
      { description: "DS n°4 — Suites et dérivation", score: 15.5, outOf: 20, coefficient: 3, classAverage: 11.8, min: 4, max: 19 },
      { description: "Interrogation — Dérivation", score: 14, outOf: 20, coefficient: 1, classAverage: 12.6, min: 5.5, max: 18.5 },
      { description: "DM — Étude de fonction", score: 18.5, outOf: 20, coefficient: 1, classAverage: 14.9, min: 9, max: 20 },
      { description: "DS n°3 — Second degré", score: 13.5, outOf: 20, coefficient: 3, classAverage: 11.9, min: 3.5, max: 18 },
    ],
  },
  {
    id: "francais",
    name: "Français",
    coefficient: 4,
    classAverage: 12.8,
    grades: [
      { description: "Commentaire littéraire — Manon Lescaut", score: 15, outOf: 20, coefficient: 3, classAverage: 12.1, min: 5, max: 17.5 },
      { description: "Dissertation — Le théâtre et ses illusions", score: 12.5, outOf: 20, coefficient: 3, classAverage: 12.4, min: 4.5, max: 16.5 },
      { description: "Oral — Lecture expressive", score: 16.5, outOf: 20, coefficient: 1, classAverage: 14.2, min: 9, max: 19 },
      { description: "Question de grammaire", score: 17, outOf: 20, coefficient: 1, classAverage: 14.6, min: 8, max: 20 },
    ],
  },
  {
    id: "histoire-geo",
    name: "Histoire-Géographie",
    coefficient: 3,
    classAverage: 13.1,
    grades: [
      { description: "Composition — Les révolutions atlantiques", score: 16, outOf: 20, coefficient: 2, classAverage: 12.4, min: 5, max: 18 },
      { description: "Croquis — Un monde mondialisé", score: 17.5, outOf: 20, coefficient: 2, classAverage: 13.8, min: 7, max: 19 },
      { description: "Interrogation — Repères chronologiques", score: 15, outOf: 20, coefficient: 1, classAverage: 13.2, min: 6, max: 19.5 },
    ],
  },
  {
    id: "anglais",
    name: "Anglais LVA",
    coefficient: 2,
    classAverage: 13.7,
    grades: [
      { description: "Compréhension orale — BBC podcast", score: 18, outOf: 20, coefficient: 1, classAverage: 13.9, min: 6, max: 20 },
      { description: "Expression écrite — A debate on AI", score: 17, outOf: 20, coefficient: 2, classAverage: 13.4, min: 5, max: 18.5 },
      { description: "Grammaire — Irregular verbs", score: 18.5, outOf: 20, coefficient: 1, classAverage: 14.8, min: 8, max: 20 },
    ],
  },
  {
    id: "espagnol",
    name: "Espagnol LVB",
    coefficient: 2,
    classAverage: 13.4,
    grades: [
      { description: "Expresión oral — Mi ciudad ideal", score: 16, outOf: 20, coefficient: 2, classAverage: 13.6, min: 7, max: 18.5 },
      { description: "Vocabulaire — La vida cotidiana", score: 15.5, outOf: 20, coefficient: 1, classAverage: 13.1, min: 6.5, max: 19 },
      { description: "Comprensión escrita", score: 17, outOf: 20, coefficient: 1, classAverage: 13.5, min: 7, max: 19 },
    ],
  },
  {
    id: "physique-chimie",
    name: "Physique-Chimie",
    coefficient: 3,
    classAverage: 12.1,
    grades: [
      { description: "DS — Ondes et signaux", score: 13, outOf: 20, coefficient: 3, classAverage: 11.4, min: 3, max: 18.5 },
      { description: "TP — Réfraction de la lumière", score: 16.5, outOf: 20, coefficient: 1, classAverage: 13.8, min: 8, max: 19 },
      { description: "Interrogation — Optique géométrique", score: 15.5, outOf: 20, coefficient: 1, classAverage: 12.2, min: 5, max: 20 },
    ],
  },
  {
    id: "svt",
    name: "SVT",
    coefficient: 2,
    classAverage: 13.0,
    grades: [
      { description: "DS — La Terre, la vie et l'organisation du vivant", score: 15.5, outOf: 20, coefficient: 3, classAverage: 12.6, min: 5, max: 18 },
      { description: "Compte rendu de TP — La cellule", score: 16.5, outOf: 20, coefficient: 1, classAverage: 14.1, min: 9, max: 19.5 },
    ],
  },
  {
    id: "ses",
    name: "SES",
    coefficient: 3,
    classAverage: 13.3,
    grades: [
      { description: "Dissertation — Qu'est-ce qui fait socialiser ?", score: 15, outOf: 20, coefficient: 3, classAverage: 12.7, min: 5, max: 17.5 },
      { description: "EC1 — Les marchés concurrentiels", score: 17, outOf: 20, coefficient: 2, classAverage: 13.6, min: 6, max: 18.5 },
      { description: "Interrogation — Notions clés", score: 15.5, outOf: 20, coefficient: 1, classAverage: 13.8, min: 7, max: 20 },
    ],
  },
  {
    id: "eps",
    name: "EPS",
    coefficient: 2,
    classAverage: 14.2,
    grades: [
      { description: "Cycle badminton — Match de référence", score: 17, outOf: 20, coefficient: 1, classAverage: 14.6, min: 9, max: 19 },
      { description: "Demi-fond — 500 mètres", score: 16, outOf: 20, coefficient: 1, classAverage: 14.0, min: 10, max: 18.5 },
    ],
  },
  {
    id: "nsi",
    name: "NSI",
    coefficient: 3,
    classAverage: 14.8,
    grades: [
      { description: "Projet — Application web de gestion", score: 19, outOf: 20, coefficient: 3, classAverage: 15.6, min: 8, max: 20 },
      { description: "DS — Structures de données", score: 17, outOf: 20, coefficient: 2, classAverage: 14.1, min: 5, max: 19 },
      { description: "TP — Premier endpoint d'API", score: 18, outOf: 20, coefficient: 1, classAverage: 15.4, min: 9, max: 20 },
    ],
  },
];

function weightedAverage(
  entries: Array<{ value: number | null | undefined; coefficient: number; outOf?: number }>,
): number | null {
  let total = 0;
  let weights = 0;
  for (const entry of entries) {
    if (entry.value === null || entry.value === undefined || !Number.isFinite(entry.value)) continue;
    if (entry.coefficient <= 0) continue;
    const normalized = normalizeTo20(entry.value, entry.outOf ?? 20);
    total += normalized * entry.coefficient;
    weights += entry.coefficient;
  }
  return weights > 0 ? Math.round((total / weights) * 100) / 100 : null;
}

function schoolYear(now: Date): number {
  return now.getMonth() >= 7 ? now.getFullYear() : now.getFullYear() - 1;
}

interface PeriodDef {
  id: string;
  name: string;
  start: Date;
  end: Date;
}

function getPeriodDefs(now: Date): PeriodDef[] {
  const year = schoolYear(now);
  return [
    { id: "trimestre-1", name: "Trimestre 1", start: new Date(year, 8, 1, 8), end: new Date(year, 11, 19, 18) },
    { id: "trimestre-2", name: "Trimestre 2", start: new Date(year + 1, 0, 5, 8), end: new Date(year + 1, 2, 27, 18) },
    { id: "trimestre-3", name: "Trimestre 3", start: new Date(year + 1, 3, 6, 8), end: new Date(year + 1, 6, 3, 18) },
  ];
}

function buildDemoPeriod(period: PeriodDef, index: number, now: Date): Period {
  const boundEnd = isBefore(period.end, now) ? period.end : period.start > now ? period.end : now;
  const totalDays = Math.max(1, (period.end.getTime() - period.start.getTime()) / 86400000);
  const usableDays = Math.max(1, (boundEnd.getTime() - period.start.getTime()) / 86400000);
  const delta = [0, -0.25, -0.1][index] ?? 0;

  const flatGrades = DEMO_SUBJECTS.flatMap((subject) => subject.grades);
  let cursor = 0;

  const subjects: Subject[] = DEMO_SUBJECTS.map((subject, sIdx) => {
    const meta = getSubjectMeta(subject.name);
    const grades: Grade[] = subject.grades.map((gradeDef, gIdx) => {
      const order = cursor / flatGrades.length;
      cursor += 1;
      const fraction = 0.08 + order * 0.86 + (sIdx % 3) * 0.012;
      const date = addHours(period.start, Math.min(usableDays - 0.2, fraction * usableDays) * 24 + (gIdx % 2) * 3);
      const score = Math.round(clamp(gradeDef.score + delta, 0, gradeDef.outOf) * 100) / 100;
      return {
        id: `demo-g-${period.id}-${subject.id}-${gIdx}`,
        subjectId: subject.id,
        subjectName: meta.name,
        description: gradeDef.description,
        date: date.toISOString(),
        score,
        outOf: gradeDef.outOf,
        coefficient: gradeDef.coefficient,
        classAverage: Math.round(clamp(gradeDef.classAverage + delta, 0, gradeDef.outOf) * 100) / 100,
        min: gradeDef.min,
        max: gradeDef.max,
      };
    });

    const average = weightedAverage(grades.map((g) => ({ value: g.score, coefficient: g.coefficient, outOf: g.outOf })));
    const classAverage = weightedAverage(
      grades.map((g) => ({ value: g.classAverage, coefficient: g.coefficient, outOf: g.outOf })),
    );

    return {
      id: subject.id,
      name: meta.name,
      average,
      classAverage,
      outOf: 20,
      coefficient: subject.coefficient,
      grades,
    };
  });

  const overall = weightedAverage(
    subjects.map((subject) => ({
      value: subject.average,
      coefficient: subject.coefficient ?? 1,
    })),
  );
  const classOverall = weightedAverage(
    subjects.map((subject) => ({
      value: subject.classAverage,
      coefficient: subject.coefficient ?? 1,
    })),
  );

  void totalDays;
  return {
    id: period.id,
    name: period.name,
    start: period.start.toISOString(),
    end: period.end.toISOString(),
    average: overall,
    classAverage: classOverall,
    subjects,
  };
}

/* -------------------------------------------------------------------------- */
/*                              Emploi du temps                               */
/* -------------------------------------------------------------------------- */

const SUBJECT_PEOPLE: Record<string, { teacher: string; room: string }> = {
  Mathématiques: { teacher: "Mme Lefèvre", room: "B 204" },
  Français: { teacher: "M. Dubois", room: "A 112" },
  "Histoire-Géographie": { teacher: "Mme Bernard", room: "C 018" },
  "Anglais LVA": { teacher: "Mrs. Carter", room: "B 106" },
  "Espagnol LVB": { teacher: "Sra. Moreno", room: "B 108" },
  "Physique-Chimie": { teacher: "M. Robert", room: "Labo 2" },
  SVT: { teacher: "Mme Moreau", room: "Labo 4" },
  SES: { teacher: "M. Petit", room: "C 202" },
  EPS: { teacher: "M. Lopez", room: "Gymnase" },
  NSI: { teacher: "Mme Girard", room: "Info 1" },
};

interface CourseTemplate {
  subject: string;
  start: [number, number];
  end: [number, number];
  status?: Course["status"];
  group?: string;
  notes?: string;
}

const COURSE_TEMPLATES: CourseTemplate[][] = [
  // Lundi
  [
    { subject: "Mathématiques", start: [8, 0], end: [10, 0], status: "evaluated", notes: "DS n°5 — 2 h" },
    { subject: "Français", start: [10, 15], end: [12, 15] },
    { subject: "Histoire-Géographie", start: [13, 30], end: [14, 30] },
    { subject: "Anglais LVA", start: [14, 30], end: [15, 30] },
    { subject: "NSI", start: [15, 45], end: [16, 45] },
  ],
  // Mardi
  [
    { subject: "Physique-Chimie", start: [8, 0], end: [10, 0] },
    { subject: "SVT", start: [10, 15], end: [11, 15] },
    { subject: "Espagnol LVB", start: [11, 15], end: [12, 15] },
    { subject: "SES", start: [13, 30], end: [15, 30] },
    { subject: "EPS", start: [15, 45], end: [16, 45] },
  ],
  // Mercredi
  [
    { subject: "Mathématiques", start: [8, 0], end: [9, 0] },
    { subject: "Français", start: [9, 0], end: [10, 0] },
    { subject: "Anglais LVA", start: [10, 15], end: [11, 15] },
  ],
  // Jeudi
  [
    { subject: "NSI", start: [8, 0], end: [10, 0] },
    { subject: "SES", start: [10, 15], end: [12, 15] },
    { subject: "Histoire-Géographie", start: [13, 30], end: [14, 30] },
    { subject: "Physique-Chimie", start: [14, 30], end: [16, 30], group: "Groupe 2" },
  ],
  // Vendredi
  [
    { subject: "Espagnol LVB", start: [8, 0], end: [9, 0] },
    { subject: "SVT", start: [9, 0], end: [10, 0] },
    { subject: "EPS", start: [10, 15], end: [11, 15] },
    { subject: "Mathématiques", start: [11, 15], end: [12, 15] },
    { subject: "Français", start: [13, 30], end: [14, 30] },
    { subject: "Anglais LVA", start: [14, 30], end: [15, 30], status: "canceled", notes: "Professeure absente" },
  ],
];

function atTime(day: Date, hour: number, minute = 0): Date {
  return setMinutes(setHours(startOfDay(day), hour), minute);
}

function buildDemoCourses(weekStartDate: Date): Course[] {
  const { start } = getWeekRange(weekStartDate);
  const weekNumber = Math.round(
    (getWeekStart(start).getTime() - getWeekStart(new Date()).getTime()) / (7 * 86400000),
  );
  const courses: Course[] = [];

  COURSE_TEMPLATES.forEach((dayTemplates, dayIndex) => {
    const day = addDays(start, dayIndex);
    dayTemplates.forEach((template, tIndex) => {
      // Petite variation d'une semaine à l'autre pour donner vie à la démo.
      const rotated = weekNumber % 2 !== 0 && dayIndex === 1 && tIndex === 1 ? "Anglais LVA" : template.subject;
      const subject = rotated;
      const people = SUBJECT_PEOPLE[subject] ?? { teacher: "Équipe pédagogique", room: "Salle 01" };
      const meta = getSubjectMeta(subject);
      const isCanceled = template.status === "canceled";
      courses.push({
        id: `demo-c-${weekKey(start)}-${dayIndex}-${tIndex}`,
        subject: meta.name,
        teacher: people.teacher,
        room: people.room,
        from: atTime(day, template.start[0], template.start[1]).toISOString(),
        to: atTime(day, template.end[0], template.end[1]).toISOString(),
        status: template.status,
        group: template.group,
        notes: template.notes ?? (isCanceled ? "Cours annulé" : undefined),
        color: meta.color,
      });
    });
  });

  return courses.sort((a, b) => a.from.localeCompare(b.from));
}

/* -------------------------------------------------------------------------- */
/*                                  Devoirs                                   */
/* -------------------------------------------------------------------------- */

interface HomeworkTemplate {
  subject: string;
  dayOffset: number;
  hour: number;
  minute?: number;
  description: string;
  isEvaluation?: boolean;
  returnFormat?: Homework["returnFormat"];
  attachments?: Homework["attachments"];
}

const HOMEWORK_TEMPLATES: HomeworkTemplate[] = [
  {
    subject: "Mathématiques",
    dayOffset: 0,
    hour: 8,
    description: "Faire les exercices 42 à 47 page 128. Détailler les calculs dans le cahier.",
  },
  {
    subject: "Anglais LVA",
    dayOffset: 0,
    hour: 14,
    description: "Apprendre le vocabulaire de la séquence « Living in London » et préparer l'expression orale.",
  },
  {
    subject: "NSI",
    dayOffset: 0,
    hour: 15,
    minute: 45,
    description: "Terminer l'endpoint de l'API et pousser le projet sur le dépôt de la classe.",
    returnFormat: "online",
    attachments: [{ name: "sujet-projet-api.pdf" }],
  },
  {
    subject: "Français",
    dayOffset: 1,
    hour: 10,
    description: "Lire les chapitres 6 et 7 de Germinal et préparer trois citations commentées.",
  },
  {
    subject: "Histoire-Géographie",
    dayOffset: 1,
    hour: 13,
    minute: 30,
    description: "Réviser le chapitre sur les révolutions atlantiques et compléter la frise chronologique.",
    isEvaluation: true,
  },
  {
    subject: "SES",
    dayOffset: 1,
    hour: 13,
    minute: 30,
    description: "Lire le dossier documentaire sur la socialisation et répondre aux questions 1 à 4.",
  },
  {
    subject: "Physique-Chimie",
    dayOffset: 2,
    hour: 8,
    description: "Rédiger le compte rendu du TP sur la réfraction de la lumière (schéma + calculs).",
    returnFormat: "online",
    attachments: [{ name: "compte-rendu-type.docx" }],
  },
  {
    subject: "Espagnol LVB",
    dayOffset: 2,
    hour: 10,
    minute: 15,
    description: "Apprendre la liste de vocabulaire de l'unité 3 : la vida cotidiana.",
  },
  {
    subject: "Mathématiques",
    dayOffset: 3,
    hour: 8,
    description: "DM n°6 : étudier la fonction f(x) = (2x + 1)/(x − 3) et tracer sa courbe.",
    returnFormat: "paper",
  },
  {
    subject: "SVT",
    dayOffset: 3,
    hour: 9,
    description: "Revoir le schéma légendé de la cellule et la fiche méthode sur les mitoses.",
  },
  {
    subject: "Anglais LVA",
    dayOffset: 3,
    hour: 14,
    minute: 30,
    description: "Préparer une présentation orale de 3 minutes sur une innovation qui a changé le monde.",
    isEvaluation: true,
  },
  {
    subject: "NSI",
    dayOffset: 4,
    hour: 8,
    description: "Avancer le projet web : page d'accueil, filtres et intégration des données.",
    returnFormat: "online",
  },
  {
    subject: "Français",
    dayOffset: 4,
    hour: 13,
    minute: 30,
    description: "Apprendre « Le Dormeur du val » d'Arthur Rimbaud et préparer une lecture expressive.",
  },
  {
    subject: "Histoire-Géographie",
    dayOffset: 4,
    hour: 13,
    minute: 30,
    description: "Réviser pour le devoir surveillé : repères, acteurs et enjeux de la mondialisation.",
    isEvaluation: true,
  },
  {
    subject: "Espagnol LVB",
    dayOffset: 4,
    hour: 8,
    description: "Écrire dix phrases sur les activités du week-end au futur proche.",
  },
];

function buildDemoHomeworks(weekStartDate: Date): Homework[] {
  const { start } = getWeekRange(weekStartDate);
  const currentWeek = getWeekStart(new Date());
  const offsetWeeks = Math.round((getWeekStart(start).getTime() - currentWeek.getTime()) / (7 * 86400000));
  const today = startOfDay(new Date());

  return HOMEWORK_TEMPLATES.map((template, index) => {
    const meta = getSubjectMeta(template.subject);
    const due = setMinutes(setHours(addDays(start, template.dayOffset), template.hour), template.minute ?? 0);
    let done = false;
    if (offsetWeeks < 0) done = true;
    else if (offsetWeeks === 0) {
      if (isBefore(due, addHours(today, 8))) done = true;
      else if (isSameDay(due, today) && template.hour <= 10) done = index % 2 === 0;
    }
    return {
      id: `demo-hw-${weekKey(start)}-${index}`,
      subject: meta.name,
      description: template.description,
      dueDate: due.toISOString(),
      done,
      isEvaluation: template.isEvaluation,
      returnFormat: template.returnFormat,
      attachments: template.attachments,
      color: meta.color,
    };
  }).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}

/* -------------------------------------------------------------------------- */
/*                                Actualités                                  */
/* -------------------------------------------------------------------------- */

function buildDemoNews(now: Date): NewsItem[] {
  const hoursAgo = (h: number) => addHours(now, -h).toISOString();
  return [
    {
      id: "demo-news-conseil",
      title: "Conseil de classe du premier trimestre",
      category: "Vie de l'établissement",
      author: "La direction",
      date: hoursAgo(5),
      read: false,
      pinned: true,
      excerpt:
        "Le conseil de classe du premier trimestre se tiendra le jeudi 18 décembre à partir de 17 h 30. Les délégués sont invités à préparer leurs remarques.",
      content:
        "<p>Le conseil de classe du premier trimestre se tiendra <strong>le jeudi 18 décembre à partir de 17 h 30</strong> en salle du conseil.</p><p>Les délégués de classe sont invités à recueillir les remarques de leurs camarades et à les présenter de manière constructive. Un temps d'échange est prévu avec les professeurs et les représentants des parents d'élèves.</p><h3>Informations pratiques</h3><ul><li>Les bulletins seront disponibles sur l'espace numérique le lundi 5 janvier.</li><li>Les rendez-vous parents-professeurs auront lieu les 15 et 16 janvier.</li></ul><p>Bonne fin de trimestre à toutes et à tous !</p>",
    },
    {
      id: "demo-news-cdi",
      title: "Nouveautés au CDI : le rayon bande dessinée s'agrandit",
      category: "CDI",
      author: "Mme Garcia, professeure documentaliste",
      date: hoursAgo(27),
      read: false,
      excerpt:
        "Plus de soixante nouvelles bandes dessinées et romans graphiques sont disponibles au prêt dès cette semaine.",
      content:
        "<p>Grâce au renouvellement annuel du fonds documentaire, le CDI accueille <strong>plus de soixante nouvelles bandes dessinées</strong> et romans graphiques.</p><p>Vous y trouverez des classiques, des adaptations littéraires et une sélection de titres récents autour du thème « Identités et voyages ».</p><ul><li>Prêt autorisé pour trois semaines, renouvelable une fois.</li><li>Deux titres maximum par élève.</li><li>Un club lecture se réunit chaque mardi de 12 h 45 à 13 h 30.</li></ul><p>Venez nombreux découvrir la nouvelle vitrine près de l'entrée !</p>",
    },
    {
      id: "demo-news-orientation",
      title: "Semaine de l'orientation : ateliers et rencontres de métiers",
      category: "Orientation",
      author: "Service orientation",
      date: hoursAgo(50),
      read: true,
      excerpt:
        "Du 12 au 16 janvier, des professionnels et anciens élèves viennent présenter leurs parcours aux élèves de première et terminale.",
      content:
        "<p>Du <strong>12 au 16 janvier</strong>, le lycée organise sa traditionnelle semaine de l'orientation. Des professionnels, des étudiants et d'anciens élèves interviendront pour partager leur expérience.</p><h3>Au programme</h3><ul><li>Lundi : métiers du numérique et de la cybersécurité.</li><li>Mardi : santé, social et paramédical.</li><li>Jeudi : droit, sciences politiques et journalisme.</li><li>Vendredi : forum des formations post-bac.</li></ul><p>Les inscriptions aux ateliers se font auprès de la vie scolaire jusqu'au 9 janvier.</p>",
    },
    {
      id: "demo-news-association",
      title: "Association sportive : inscriptions ouvertes pour le cross du lycée",
      category: "Sport",
      author: "Équipe EPS",
      date: hoursAgo(76),
      read: true,
      excerpt:
        "Le cross annuel aura lieu le vendredi 23 janvier au parc des Gayeulles. Inscriptions jusqu'au 16 janvier.",
      content:
        "<p>Le grand cross du lycée revient cette année ! Il se déroulera <strong>le vendredi 23 janvier après-midi</strong> au parc des Gayeulles.</p><p>Deux parcours sont proposés : 2,5 km pour les premières et secondes, 4 km pour les terminales et les élèves volontaires de l'association sportive.</p><p>Les inscriptions sont ouvertes auprès des professeurs d'EPS jusqu'au 16 janvier. Une autorisation parentale est nécessaire pour les élèves mineurs.</p>",
    },
    {
      id: "demo-news-collecte",
      title: "Collecte solidaire : donnez vos livres et fournitures",
      category: "Projets",
      author: "Conseil de la vie lycéenne",
      date: hoursAgo(104),
      read: true,
      excerpt:
        "Le CVL organise une collecte de livres, romans et fournitures scolaires au profit d'une association locale.",
      content:
        "<p>Le Conseil de la vie lycéenne organise une <strong>collecte solidaire</strong> jusqu'au 20 décembre.</p><p>Déposez vos livres en bon état, romans, bandes dessinées et fournitures scolaires non utilisées dans les bacs prévus à cet effet à l'entrée du CDI et près de la vie scolaire.</p><p>Tous les dons seront remis à l'association « Un cartable pour tous », qui accompagne des familles du quartier.</p><p>Merci pour votre générosité !</p>",
    },
    {
      id: "demo-news-travaux",
      title: "Travaux : la cour sud rouvrira après les vacances",
      category: "Vie de l'établissement",
      author: "Services techniques",
      date: hoursAgo(150),
      read: true,
      excerpt:
        "La réfection de la cour sud arrive à son terme. La cour rouvrira ses portes dès la rentrée de janvier.",
      content:
        "<p>Commencés en octobre, les travaux de réfection de la cour sud touchent à leur fin.</p><p>Le nouveau revêtement, les noues végétalisées et les bancs en bois seront accessibles <strong>dès la rentrée de janvier</strong>. En attendant, merci d'emprunter la cour nord aux intercours.</p>",
    },
  ];
}

/* -------------------------------------------------------------------------- */
/*                                Export démo                                 */
/* -------------------------------------------------------------------------- */

function pickCurrentPeriod(periods: PeriodDef[], now: Date): string {
  const inRange = periods.find((p) => !isBefore(now, p.start) && !isBefore(p.end, now));
  if (inRange) return inRange.id;
  return periods[0]?.id ?? "trimestre-1";
}

export function buildDemoData(now: Date = new Date()): SchoolData {
  const defs = getPeriodDefs(now);
  const periods = defs.map((def, index) => buildDemoPeriod(def, index, now));
  const currentPeriodId = pickCurrentPeriod(defs, now);
  const currentWeekStart = getWeekStart(now);

  return {
    provider: "demo",
    account: DEMO_ACCOUNT,
    periods,
    currentPeriodId,
    weekStart: format(currentWeekStart, "yyyy-MM-dd"),
    timetable: buildDemoCourses(currentWeekStart),
    homework: buildDemoHomeworks(currentWeekStart),
    news: buildDemoNews(now),
    attendance: {
      absences: 1,
      delays: 2,
      justified: 1,
      observations: 4,
    } satisfies AttendanceSummary,
    fetchedAt: now.toISOString(),
    demo: true,
  };
}

/** Génère l'emploi du temps et les devoirs de n'importe quelle semaine (démo). */
export function getDemoWeek(weekStart: string): WeekData {
  const start = parseISO(weekStart);
  return {
    weekStart: weekKey(start),
    timetable: buildDemoCourses(start),
    homework: buildDemoHomeworks(start),
  };
}

/** Petit utilitaire utilisé par les graphiques de la démo. */
export function demoAverageHistory(period: Period): Array<{ date: string; value: number }> {
  const allGrades = period.subjects
    .flatMap((subject) => subject.grades.map((grade) => ({ ...grade, subject })))
    .filter((grade) => grade.score !== null)
    .sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""));

  if (allGrades.length === 0) return [];
  const bySubject = new Map<string, Array<{ value: number; coefficient: number; outOf?: number }>>();
  for (const subject of period.subjects) bySubject.set(subject.id, []);

  const points: Array<{ date: string; value: number }> = [];
  for (const grade of allGrades) {
    const list = bySubject.get(grade.subjectId) ?? [];
    list.push({ value: grade.score as number, coefficient: grade.coefficient, outOf: grade.outOf });
    bySubject.set(grade.subjectId, list);

    const subjectAverages: Array<{ value: number; coefficient: number }> = [];
    for (const subject of period.subjects) {
      const entries = bySubject.get(subject.id) ?? [];
      const avg = weightedAverage(entries);
      if (avg !== null) subjectAverages.push({ value: avg, coefficient: subject.coefficient ?? 1 });
    }
    const overall = weightedAverage(subjectAverages);
    if (overall !== null) {
      points.push({ date: grade.date ?? new Date().toISOString(), value: overall });
    }
  }
  return points;
}

/** Retourne la date ISO d'un cours démo (utilisé pour les tests visuels). */
export function addMinutesIso(iso: string, minutes: number): string {
  return addMinutes(parseISO(iso), minutes).toISOString();
}
