import {
  Client,
  Invalid2FAKey,
  InvalidCredentials,
  Require2FA,
  type Account,
  type TimetableCourse,
} from "@blockshub/blocksdirecte";
import type {
  AuthChallenge,
  Course,
  CourseStatus,
  Grade,
  Homework,
  NewsItem,
  Period,
  SchoolData,
  StoredAccount,
  Subject,
  WeekData,
} from "@/lib/types";
import type { StoredSession } from "@/lib/session";
import { getSubjectMeta } from "@/lib/subjects";
import {
  formatSchoolName,
  getWeekRange,
  normalizeTo20,
  sanitizeHtml,
  stripHtml,
  weekKey,
} from "@/lib/utils";
import {
  createChallenge,
  deleteChallenge,
  getChallenge,
  registerFailedAttempt,
  rememberLatestToken,
} from "@/lib/runtime";
import { ProviderError, sessionExpiredError, withTimeout } from "@/lib/providers/errors";
import { addDays, format, setHours, startOfDay } from "date-fns";

export type EcoleDirecteCreds = Extract<StoredSession, { provider: "ecoledirecte" }>["creds"];

type EDMarksData = Awaited<ReturnType<Client["marks"]["getMark"]>>;
type EDMark = EDMarksData["notes"][number];
type EDPeriod = EDMarksData["periodes"][number];

const PROVIDER_LABEL = "ÉcoleDirecte";
const REQUEST_TIMEOUT = 30_000;

/* -------------------------------------------------------------------------- */
/*                                   Utils                                    */
/* -------------------------------------------------------------------------- */

function parseNumeric(value: string | number | null | undefined): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value !== "string") return null;
  const normalized = value.replace(/\u00a0/g, " ").trim().replace(",", ".");
  if (!normalized) return null;
  const parsed = Number.parseFloat(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

function formatGradeStatus(value: string | number | null | undefined): string | undefined {
  if (typeof value !== "string") return undefined;
  const normalized = value.replace(/\u00a0/g, " ").trim();
  if (!normalized) return undefined;
  switch (normalized.toLowerCase()) {
    case "abs":
    case "abs.":
      return "Absent";
    case "disp":
    case "disp.":
      return "Dispensé";
    case "n.not":
    case "n.not.":
      return "Non noté";
    default:
      return normalized;
  }
}

function mapEDError(error: unknown, context: "login" | "refresh" | "data" = "data"): ProviderError {
  if (error instanceof ProviderError) return error;
  if (error instanceof Require2FA) {
    if (context === "data") {
      return new ProviderError(
        "security_challenge",
        "ÉcoleDirecte demande une validation de sécurité. Reconnectez-vous pour continuer.",
        401,
      );
    }
    return sessionExpiredError(PROVIDER_LABEL);
  }
  if (error instanceof InvalidCredentials || error instanceof Invalid2FAKey) {
    return context === "login"
      ? new ProviderError("invalid_credentials", "Identifiant ou mot de passe ÉcoleDirecte incorrect.", 401)
      : sessionExpiredError(PROVIDER_LABEL);
  }
  const message = error instanceof Error ? error.message : String(error);
  if (/HTTP[^\d]*401|non autoris|token|session|expir/i.test(message)) {
    return context === "login"
      ? new ProviderError("invalid_credentials", "Identifiant ou mot de passe ÉcoleDirecte incorrect.", 401)
      : sessionExpiredError(PROVIDER_LABEL);
  }
  if (/429|too many|rate/i.test(message)) {
    return new ProviderError("rate_limited", "ÉcoleDirecte limite les connexions pour le moment. Réessayez dans quelques minutes.", 429);
  }
  if (/HTTP[^\d]*5\d\d|ECONN|fetch failed|timeout|aborted/i.test(message)) {
    return new ProviderError("server_busy", "ÉcoleDirecte est momentanément indisponible. Réessayez plus tard.", 503);
  }
  console.error(`[ecoledirecte] erreur (${context}):`, error);
  return new ProviderError("provider_error", "ÉcoleDirecte n'a pas répondu correctement. Réessayez dans un instant.", 502);
}

function buildAccount(account: Account): StoredAccount {
  return {
    provider: "ecoledirecte",
    providerLabel: PROVIDER_LABEL,
    firstName: account.prenom?.trim() || "Élève",
    lastName: account.nom?.trim() || "",
    schoolName:
      formatSchoolName(account.nomEtablissement || account.profile?.nomEtablissement || "") || "Établissement ÉcoleDirecte",
    className: account.profile?.classe?.libelle ?? "",
  };
}

/* -------------------------------------------------------------------------- */
/*                                 Connexion                                  */
/* -------------------------------------------------------------------------- */

export type EcoleDirecteAuthResult =
  | { kind: "success"; account: StoredAccount; creds: EcoleDirecteCreds }
  | { kind: "challenge"; challenge: AuthChallenge };

export async function startEcoleDirecteLogin(input: {
  username: string;
  password: string;
}): Promise<EcoleDirecteAuthResult> {
  const username = input.username.trim();
  if (!username || !input.password) {
    throw new ProviderError("missing_credentials", "Renseignez votre identifiant et votre mot de passe.", 400);
  }
  const deviceUUID = crypto.randomUUID();
  const client = new Client();

  try {
    const tokens = await withTimeout(
      client.auth.loginUsername(username, input.password, undefined, undefined, true, deviceUUID),
      REQUEST_TIMEOUT,
      "ÉcoleDirecte met trop de temps à répondre.",
    );
    client.auth.setAccount(0);
    const account = client.auth.getAccount();
    const token = account.accessToken || tokens.token;
    if (!token) {
      throw new ProviderError("provider_error", "ÉcoleDirecte n'a pas renvoyé de jeton de session.", 502);
    }
    return {
      kind: "success",
      account: buildAccount(account),
      creds: { username, token, deviceUUID },
    };
  } catch (error) {
    if (error instanceof Require2FA) {
      try {
        const questions = await withTimeout(
          client.auth.get2FAQuestion(error.token),
          REQUEST_TIMEOUT,
          "ÉcoleDirecte met trop de temps à répondre.",
        );
        const challengeId = createChallenge({
          kind: "ecoledirecte",
          username,
          password: input.password,
          deviceUUID,
          twoFaToken: error.token,
          question: questions.question ?? "Question de sécurité",
          propositions: questions.propositions ?? [],
        });
        return {
          kind: "challenge",
          challenge: {
            challengeId,
            type: "ecoledirecte_2fa",
            question: questions.question ?? "Question de sécurité",
            propositions: questions.propositions ?? [],
            hint: "Choisissez la bonne réponse à la question de sécurité de votre compte.",
          },
        };
      } catch (questionError) {
        throw mapEDError(questionError, "login");
      }
    }
    throw mapEDError(error, "login");
  }
}

export async function completeEcoleDirecteChallenge(input: {
  challengeId: string;
  response: string;
}): Promise<{ account: StoredAccount; creds: EcoleDirecteCreds }> {
  const challenge = getChallenge(input.challengeId, "ecoledirecte");
  if (!challenge) {
    throw new ProviderError("challenge_expired", "Le défi de sécurité a expiré. Relancez la connexion.", 410);
  }
  const response = (input.response ?? "").trim();
  if (!response) {
    throw new ProviderError("invalid_2fa", "Choisissez une réponse à la question de sécurité.", 400);
  }

  const client = new Client();
  try {
    const keys = await withTimeout(
      client.auth.send2FAQuestion(response, challenge.twoFaToken),
      20_000,
      "ÉcoleDirecte met trop de temps à vérifier la réponse.",
    );
    const tokens = await withTimeout(
      client.auth.loginUsername(
        challenge.username,
        challenge.password,
        keys.cn,
        keys.cv,
        true,
        challenge.deviceUUID,
      ),
      REQUEST_TIMEOUT,
      "ÉcoleDirecte met trop de temps à répondre.",
    );
    client.auth.setAccount(0);
    const account = client.auth.getAccount();
    const token = account.accessToken || tokens.token;
    if (!token) {
      throw new ProviderError("provider_error", "ÉcoleDirecte n'a pas renvoyé de jeton de session.", 502);
    }
    deleteChallenge(input.challengeId);
    return {
      account: buildAccount(account),
      creds: {
        username: challenge.username,
        token,
        deviceUUID: challenge.deviceUUID,
        cn: keys.cn,
        cv: keys.cv,
      },
    };
  } catch (error) {
    if (error instanceof Invalid2FAKey || error instanceof Require2FA) {
      registerFailedAttempt(input.challengeId);
      throw new ProviderError("invalid_2fa", "La réponse choisie n'est pas acceptée. Réessayez avec une autre proposition.", 400);
    }
    if (error instanceof InvalidCredentials) {
      deleteChallenge(input.challengeId);
      throw new ProviderError("invalid_credentials", "Identifiant ou mot de passe ÉcoleDirecte incorrect.", 401);
    }
    // La bibliothèque lève parfois une Error générique pour une mauvaise réponse 2FA.
    const message = error instanceof Error ? error.message : "";
    if (/505|2FA|double.?auth|clé|key/i.test(message)) {
      registerFailedAttempt(input.challengeId);
      throw new ProviderError("invalid_2fa", "La réponse choisie n'est pas acceptée. Réessayez avec une autre proposition.", 400);
    }
    if (error instanceof ProviderError) throw error;
    throw mapEDError(error, "login");
  }
}

/* -------------------------------------------------------------------------- */
/*                            Session & rafraîchissement                      */
/* -------------------------------------------------------------------------- */

type RefreshTokenKind = Parameters<Client["auth"]["refreshToken"]>[1];

async function openEcoleDirecteSession(sid: string, creds: EcoleDirecteCreds): Promise<{
  client: Client;
  account: Account;
  token: string;
}> {
  const client = new Client();
  try {
    await withTimeout(
      client.auth.refreshToken(
        creds.username,
        "E" as RefreshTokenKind,
        creds.token,
        creds.cn,
        creds.cv,
        creds.deviceUUID,
      ),
      REQUEST_TIMEOUT,
      "ÉcoleDirecte met trop de temps à répondre.",
    );
    client.auth.setAccount(0);
    const account = client.auth.getAccount();
    const token = account.accessToken || creds.token;
    rememberLatestToken(sid, token);
    return { client, account, token };
  } catch (error) {
    throw mapEDError(error, "refresh");
  }
}

/* -------------------------------------------------------------------------- */
/*                                  Données                                   */
/* -------------------------------------------------------------------------- */

function gradeScoreFromMark(mark: EDMark): { score: number | null; status?: string } {
  const score = parseNumeric(mark.valeur);
  if (score !== null) return { score };
  return { score: null, status: formatGradeStatus(mark.valeur) ?? "Non noté" };
}

function isMarkInPeriod(mark: EDMark, period: EDPeriod): boolean {
  if (mark.codePeriode) return mark.codePeriode === period.codePeriode;
  if (!mark.date) return false;
  const date = new Date(mark.date);
  if (Number.isNaN(date.getTime())) return false;
  const start = new Date(period.dateDebut);
  const end = new Date(period.dateFin);
  return date >= start && date <= end;
}

function computeEDSubjectAverage(grades: Grade[], useClassAverage: boolean): number | null {
  let total = 0;
  let weights = 0;
  for (const grade of grades) {
    const value = useClassAverage ? grade.classAverage : grade.score;
    if (value === null || value === undefined || grade.isOptional || !Number.isFinite(value)) continue;
    const coefficient = grade.coefficient > 0 ? grade.coefficient : 1;
    total += normalizeTo20(value, grade.outOf || 20) * coefficient;
    weights += coefficient;
  }
  return weights > 0 ? Math.round((total / weights) * 100) / 100 : null;
}

function mapEDPeriods(marksData: Awaited<ReturnType<Client["marks"]["getMark"]>>): Period[] {
  const allPeriods = marksData.periodes ?? [];
  const nonAnnual = allPeriods.filter((period) => !period.annuel);
  const periodsToUse = nonAnnual.length > 0 ? nonAnnual : allPeriods;

  return periodsToUse.map((period) => {
    const report = period.ensembleMatieres;
    const periodMarks = marksData.notes.filter((mark) => isMarkInPeriod(mark, period));

    const mappedGrades: Grade[] = periodMarks.map((mark) => {
      const meta = getSubjectMeta(mark.libelleMatiere || "Matière");
      const scoreInfo = gradeScoreFromMark(mark);
      const outOf = parseNumeric(mark.noteSur) ?? 20;
      const classAvg = parseNumeric(mark.moyenneClasse);
      const min = parseNumeric(mark.minClasse);
      const max = parseNumeric(mark.maxClasse);
      const optional = Boolean(mark.nonSignificatif);
      const description =
        mark.devoir?.trim() || mark.commentaire?.trim() || mark.libelleMatiere?.trim() || mark.typeDevoir?.trim() || "Évaluation";
      return {
        id: String(mark.id),
        subjectId: mark.codeMatiere || meta.name,
        subjectName: meta.name,
        description,
        date: mark.date ? new Date(mark.date).toISOString() : null,
        score: scoreInfo.score,
        outOf: outOf > 0 ? outOf : 20,
        coefficient: parseNumeric(mark.coef) ?? 1,
        classAverage: classAvg !== null ? normalizeTo20(classAvg, outOf > 0 ? outOf : 20) : null,
        min: min !== null ? normalizeTo20(min, outOf > 0 ? outOf : 20) : null,
        max: max !== null ? normalizeTo20(max, outOf > 0 ? outOf : 20) : null,
        status: scoreInfo.status,
        isOptional: optional || undefined,
      } satisfies Grade;
    });

    const subjects: Subject[] = [];
    const seen = new Set<string>();

    for (const discipline of report?.disciplines ?? []) {
      const meta = getSubjectMeta(discipline.discipline || "Matière");
      const subjectId = discipline.codeMatiere || meta.name;
      if (discipline.sousMatiere && seen.has(subjectId)) continue;
      if (seen.has(subjectId)) continue;
      seen.add(subjectId);
      const grades = mappedGrades.filter((grade) => grade.subjectId === subjectId);
      const directAverage = parseNumeric(discipline.moyenne);
      const directClassAverage = parseNumeric(discipline.moyenneClasse);
      const average = directAverage !== null ? directAverage : computeEDSubjectAverage(grades, false);
      const classAverage = directClassAverage !== null ? directClassAverage : computeEDSubjectAverage(grades, true);
      if (grades.length === 0 && average === null) continue;
      const coefficient = parseNumeric(discipline.coef);
      subjects.push({
        id: subjectId,
        name: meta.name,
        average,
        classAverage,
        outOf: 20,
        coefficient: coefficient !== null && coefficient > 0 ? coefficient : undefined,
        grades,
      });
    }

    // Ajoute les matières présentes dans les notes mais absentes du relevé.
    const groups = new Map<string, Grade[]>();
    for (const grade of mappedGrades) {
      if (seen.has(grade.subjectId)) continue;
      const list = groups.get(grade.subjectId) ?? [];
      list.push(grade);
      groups.set(grade.subjectId, list);
    }
    for (const [subjectId, grades] of groups) {
      subjects.push({
        id: subjectId,
        name: grades[0].subjectName,
        average: computeEDSubjectAverage(grades, false),
        classAverage: computeEDSubjectAverage(grades, true),
        outOf: 20,
        grades,
      });
    }

    const computeWeighted = (key: "average" | "classAverage"): number | null => {
      let total = 0;
      let weights = 0;
      for (const subject of subjects) {
        const value = subject[key];
        if (value === null) continue;
        const coefficient = subject.coefficient && subject.coefficient > 0 ? subject.coefficient : 1;
        total += value * coefficient;
        weights += coefficient;
      }
      return weights > 0 ? Math.round((total / weights) * 100) / 100 : null;
    };

    const directOverall = parseNumeric(report?.moyenneGenerale);
    const directClassOverall = parseNumeric(report?.moyenneClasse);

    return {
      id: period.codePeriode || period.idPeriode || period.periode,
      name: period.periode || "Période",
      start: new Date(period.dateDebut).toISOString(),
      end: new Date(period.dateFin).toISOString(),
      average: directOverall !== null ? directOverall : computeWeighted("average"),
      classAverage: directClassOverall !== null ? directClassOverall : computeWeighted("classAverage"),
      subjects,
    } satisfies Period;
  });
}

function pickCurrentPeriodId(periods: Period[]): string | null {
  const now = Date.now();
  for (const period of periods) {
    const start = new Date(period.start).getTime();
    const end = new Date(period.end).getTime();
    if (now >= start && now <= end) return period.id;
  }
  return periods[0]?.id ?? null;
}

function mapEDCourse(item: TimetableCourse): Course | null {
  if (!item.codeMatiere && !item.matiere) return null;
  const meta = getSubjectMeta(item.matiere || item.codeMatiere || "Cours");
  let status: CourseStatus | undefined;
  if (item.isAnnule) status = "canceled";
  else if (item.isModifie) status = "modified";
  return {
    id: `ed-${item.id}`,
    subject: meta.name,
    teacher: item.prof?.trim() || undefined,
    room: item.salle?.trim() || undefined,
    from: new Date(item.start_date).toISOString(),
    to: new Date(item.end_date).toISOString(),
    status,
    group: item.groupe?.trim() || undefined,
    notes: item.text?.trim() || undefined,
    color: meta.color,
  } satisfies Course;
}

async function fetchEDWeekData(
  client: Client,
  weekStart: string,
): Promise<{ timetable: Course[]; homework: Homework[] }> {
  const { start } = getWeekRange(weekStart);

  const timetablePromise = withTimeout(
    client.timetable.getTimetableBetweenDates(start, addDays(start, 6), false),
    REQUEST_TIMEOUT,
    "ÉcoleDirecte n'a pas répondu.",
  );

  const timetable: Course[] = [];
  try {
    const courses = await timetablePromise;
    for (const item of Array.isArray(courses) ? courses : []) {
      const mapped = mapEDCourse(item);
      if (mapped) timetable.push(mapped);
    }
    timetable.sort((a, b) => a.from.localeCompare(b.from));
  } catch (error) {
    console.warn("[ecoledirecte] emploi du temps indisponible:", error);
  }

  const homework: Homework[] = [];
  const seenIds = new Set<string>();
  for (let dayIndex = 0; dayIndex < 7; dayIndex += 1) {
    const day = addDays(start, dayIndex);
    const dateKey = format(day, "yyyy-MM-dd");
    try {
      const dayData = await withTimeout(
        client.homework.getHomeworksForDate(dateKey),
        REQUEST_TIMEOUT,
        "ÉcoleDirecte n'a pas répondu.",
      );
      const list = dayData?.matieres ?? [];
      for (const subject of list) {
        const hw = subject.aFaire;
        if (!hw) continue;
        const id = String(hw.idDevoir);
        if (seenIds.has(id)) continue;
        seenIds.add(id);
        const rawName = subject.matiere?.trim() || subject.entityLibelle?.trim() || "Devoir";
        const meta = getSubjectMeta(rawName);
        const attachments = (hw.documents ?? [])
          .map((document) => document.libelle?.trim() || "")
          .filter(Boolean)
          .map((name) => ({ name }));
        const due = setHours(startOfDay(day), 8);
        homework.push({
          id,
          subject: meta.name,
          description: stripHtml(hw.contenu) || "Devoir à faire",
          dueDate: due.toISOString(),
          done: Boolean(hw.effectue),
          isEvaluation: Boolean(subject.interrogation) || undefined,
          returnFormat: hw.rendreEnLigne ? "online" : undefined,
          attachments: attachments.length > 0 ? attachments : undefined,
          color: meta.color,
        });
      }
    } catch (error) {
      console.warn(`[ecoledirecte] devoirs indisponibles pour ${dateKey}:`, error);
    }
  }

  homework.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  return { timetable, homework };
}

function mapEDTimeline(timeline: Awaited<ReturnType<Client["timeline"]["getPublicTimeline"]>>): NewsItem[] {
  const items: NewsItem[] = [];
  for (const postit of timeline?.postits ?? []) {
    const author = postit.auteur
      ? [postit.auteur.prenom, postit.auteur.particule, postit.auteur.nom].filter(Boolean).join(" ").trim()
      : "";
    const content = sanitizeHtml(postit.contenu ?? "");
    const type = String(postit.type ?? "info");
    const isAlert = /alert/i.test(type);
    const rawTitle = (postit as unknown as { libelle?: string }).libelle?.trim();
    items.push({
      id: `postit-${postit.id}`,
      title: rawTitle || (isAlert ? "Alerte de l'établissement" : "Information de l'établissement"),
      category: isAlert ? "Alerte" : "Vie de l'établissement",
      author: author || "Vie scolaire",
      date: new Date(postit.dateCreation || postit.dateDebut || Date.now()).toISOString(),
      content,
      excerpt: stripHtml(postit.contenu ?? "").slice(0, 180) || "Consultez cette information dans ÉcoleDirecte.",
      read: false,
    });
  }
  for (const event of timeline?.evenements ?? []) {
    items.push({
      id: `event-${event.id}`,
      title: event.libelle || "Événement à venir",
      category: event.theme || "Agenda",
      author: "Établissement",
      date: new Date(event.dateDebut || Date.now()).toISOString(),
      content: `<p>${sanitizeHtml(event.description || event.libelle || "").replace(/<\/?p>/g, "")}</p>${
        event.heureDebut ? `<p><strong>Horaire :</strong> ${event.heureDebut}${event.heureFin ? ` – ${event.heureFin}` : ""}</p>` : ""
      }`,
      excerpt: stripHtml(event.description || event.libelle || "").slice(0, 180),
      read: false,
    });
  }
  return items
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((item, index) => ({ ...item, pinned: index === 0 }))
    .slice(0, 12);
}

export async function fetchEcoleDirecteBootstrap(
  sid: string,
  creds: EcoleDirecteCreds,
  requestedWeekStart?: string,
): Promise<{ data: SchoolData; token: string }> {
  const { client, account, token } = await openEcoleDirecteSession(sid, creds);
  const now = new Date();
  const weekStartDate = requestedWeekStart ? getWeekRange(requestedWeekStart).start : getWeekRange(now).start;
  const weekStart = weekKey(weekStartDate);

  let periods: Period[] = [];
  try {
    const marksData = await withTimeout(client.marks.getMark(), REQUEST_TIMEOUT, "ÉcoleDirecte n'a pas répondu.");
    periods = mapEDPeriods(marksData);
  } catch (error) {
    console.warn("[ecoledirecte] notes indisponibles:", error);
  }

  const { timetable, homework } = await fetchEDWeekData(client, weekStart);

  let news: NewsItem[] = [];
  try {
    const timeline = await withTimeout(
      client.timeline.getPublicTimeline(),
      REQUEST_TIMEOUT,
      "ÉcoleDirecte n'a pas répondu.",
    );
    news = mapEDTimeline(timeline);
  } catch (error) {
    console.warn("[ecoledirecte] actualités indisponibles:", error);
  }

  const data: SchoolData = {
    provider: "ecoledirecte",
    account: { ...buildAccount(account) },
    periods,
    currentPeriodId: pickCurrentPeriodId(periods),
    weekStart,
    timetable,
    homework,
    news,
    fetchedAt: now.toISOString(),
  };

  return { data, token };
}

export async function fetchEcoleDirecteWeek(
  sid: string,
  creds: EcoleDirecteCreds,
  weekStart: string,
): Promise<{ week: WeekData; token: string }> {
  const { client, token } = await openEcoleDirecteSession(sid, creds);
  const { start } = getWeekRange(weekStart);
  const { timetable, homework } = await fetchEDWeekData(client, weekKey(start));
  return {
    week: { weekStart: weekKey(start), timetable, homework },
    token,
  };
}

export async function setEcoleDirecteHomeworkDone(
  sid: string,
  creds: EcoleDirecteCreds,
  homeworkId: string,
  done: boolean,
): Promise<{ token: string }> {
  const numericId = Number.parseInt(homeworkId.replace(/[^\d]/g, ""), 10);
  if (!Number.isFinite(numericId)) {
    throw new ProviderError("invalid_homework", "Ce devoir ne peut pas être mis à jour.", 400);
  }
  const { client, token } = await openEcoleDirecteSession(sid, creds);
  try {
    if (done) await withTimeout(client.homework.markHomeworkAsDone(numericId), REQUEST_TIMEOUT, "ÉcoleDirecte n'a pas répondu.");
    else await withTimeout(client.homework.markHomeworkAsUndone(numericId), REQUEST_TIMEOUT, "ÉcoleDirecte n'a pas répondu.");
    return { token };
  } catch (error) {
    throw mapEDError(error, "data");
  }
}
