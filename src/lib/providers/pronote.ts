import {
  AccountDisabledError,
  AccessDeniedError,
  AccountKind,
  BadCredentialsError,
  BusyPageError,
  DoubleAuthMode,
  GradeKind,
  PageUnavailableError,
  RateLimitedError,
  SecurityError,
  ServerSideError,
  SessionExpiredError,
  SuspendedIPError,
  TabLocation,
  UnreachableError,
  assignmentStatus,
  assignmentUploadFile,
  assignmentsFromWeek,
  createSessionHandle,
  discussionMessages,
  discussionSendMessage,
  discussions,
  finishLoginManually,
  gradesOverview,
  loginCredentials,
  loginQrCode,
  loginToken,
  news as fetchPronoteNews,
  notebook,
  resourcesFromWeek,
  securityCheckPIN,
  securitySave,
  securitySource,
  timetableFromWeek,
  translateToWeekNumber,
  type GradeValue,
  type GradesOverview,
  type NewsInformation,
  type RefreshInformation,
  type SessionHandle,
  type Timetable,
} from "@blockshub/pawnote-lts";
import type {
  AccountInfo,
  AttendanceSummary,
  AuthChallenge,
  DiscussionDetail,
  DiscussionMessageItem,
  DiscussionSummary,
  LockerAssignment,
  ResourceItem,
  VieScolaireData,
  VieScolaireItem,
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
  normalizePronoteUrl,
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
import { resolveEntLoginWithBrowser } from "@/lib/providers/pronote-ent-browser";

export type PronoteCreds = Extract<StoredSession, { provider: "pronote" }>["creds"];

const PROVIDER_LABEL = "PRONOTE";
const DEVICE_NAME = "PapillonWeb";
const REQUEST_TIMEOUT = 30_000;

/* -------------------------------------------------------------------------- */
/*                                   Compte                                   */
/* -------------------------------------------------------------------------- */

function smartCase(value: string): string {
  const trimmed = value.trim();
  if (!trimmed || trimmed !== trimmed.toUpperCase()) return trimmed;
  return trimmed
    .toLowerCase()
    .replace(/(^|[\s\-'’])([a-zà-ÿ])/g, (_, prefix: string, char: string) => prefix + char.toUpperCase());
}

function splitPronoteName(fullName: string, fallback: string): { firstName: string; lastName: string } {
  const cleaned = (fullName || "").trim().replace(/\s+/g, " ");
  if (!cleaned) return { firstName: fallback, lastName: "" };
  const parts = cleaned.split(" ");
  let boundary = 0;
  while (boundary < parts.length - 1 && /^[A-ZÀ-ÖØ-Þ0-9'’.-]+$/.test(parts[boundary])) boundary += 1;
  if (boundary > 0) {
    return {
      lastName: smartCase(parts.slice(0, boundary).join(" ")),
      firstName: smartCase(parts.slice(boundary).join(" ")),
    };
  }
  if (parts.length >= 2) {
    return { firstName: smartCase(parts[0]), lastName: smartCase(parts.slice(1).join(" ")) };
  }
  return { firstName: smartCase(cleaned), lastName: "" };
}

function buildAccount(session: SessionHandle, refresh: RefreshInformation): StoredAccount {
  const resource = session.user?.resources?.[0];
  const { firstName, lastName } = splitPronoteName(session.user?.name ?? "", refresh.username ?? "");
  const schoolRaw = (resource as unknown as { establishmentName?: string } | undefined)?.establishmentName ?? "";
  const className = (resource as unknown as { className?: string } | undefined)?.className ?? "";
  return {
    provider: "pronote",
    providerLabel: PROVIDER_LABEL,
    firstName: firstName || refresh.username || "Élève",
    lastName,
    schoolName: formatSchoolName(schoolRaw) || "Établissement PRONOTE",
    className,
  };
}

/* -------------------------------------------------------------------------- */
/*                                  Erreurs                                   */
/* -------------------------------------------------------------------------- */

function mapPronoteError(error: unknown): ProviderError {
  if (error instanceof ProviderError) return error;
  if (error instanceof SessionExpiredError || error instanceof BadCredentialsError || error instanceof AccessDeniedError) {
    return sessionExpiredError(PROVIDER_LABEL);
  }
  if (error instanceof AccountDisabledError) {
    return new ProviderError("account_disabled", "Ce compte PRONOTE est désactivé.", 403);
  }
  if (error instanceof SuspendedIPError) {
    return new ProviderError(
      "ip_suspended",
      "PRONOTE a temporairement bloqué les connexions depuis cette adresse. Réessayez plus tard.",
      429,
    );
  }
  if (error instanceof RateLimitedError) {
    return new ProviderError("rate_limited", "PRONOTE limite les connexions pour le moment. Réessayez dans quelques minutes.", 429);
  }
  if (error instanceof UnreachableError) {
    return new ProviderError("unreachable", "Impossible de joindre le serveur PRONOTE. Vérifiez l'URL de l'établissement.", 502);
  }
  if (error instanceof BusyPageError || error instanceof PageUnavailableError || error instanceof ServerSideError) {
    return new ProviderError("server_busy", "Le serveur PRONOTE est momentanément indisponible. Réessayez plus tard.", 503);
  }
  console.error("[pronote] erreur inattendue:", error);
  return new ProviderError("provider_error", "PRONOTE n'a pas répondu correctement. Réessayez dans un instant.", 502);
}

function isSecurityError(error: unknown): error is SecurityError {
  if (error instanceof SecurityError) return true;
  if (typeof error !== "object" || error === null) return false;
  const candidate = error as { handle?: unknown; message?: unknown };
  return (
    typeof candidate.handle === "object" &&
    candidate.handle !== null &&
    "shouldEnterPIN" in candidate.handle &&
    "context" in candidate.handle
  );
}

/* -------------------------------------------------------------------------- */
/*                                 Connexion                                  */
/* -------------------------------------------------------------------------- */

export type PronoteAuthResult =
  | { kind: "success"; account: StoredAccount; creds: PronoteCreds }
  | { kind: "challenge"; challenge: AuthChallenge };

function buildChallengeFromSecurityError(
  error: SecurityError,
  session: SessionHandle,
  deviceUUID: string,
  username: string,
  url: string,
): AuthChallenge {
  const handle = error.handle;
  const base = { kind: "pronote" as const, session, handle, deviceUUID, username, url };

  if (handle.shouldEnterPIN) {
    const challengeId = createChallenge({ ...base, mode: "pin" });
    return {
      challengeId,
      type: "pronote_pin",
      hint: "Saisissez le code à 4 chiffres affiché dans l'application PRONOTE (ou reçu par e-mail/SMS).",
    };
  }

  if (handle.shouldEnterSource) {
    const challengeId = createChallenge({ ...base, mode: "notification" });
    return {
      challengeId,
      type: "pronote_notification",
      hint: "Ouvrez l'application PRONOTE sur votre téléphone, acceptez la demande de connexion, puis validez ci-dessous.",
    };
  }

  throw new ProviderError(
    "pronote_security_unsupported",
    "La configuration de sécurité de ce compte PRONOTE (mot de passe personnalisé ou double authentification avancée) n'est pas prise en charge par PapillonWeb.",
    422,
  );
}

export async function startPronoteLogin(input: {
  url: string;
  username: string;
  password: string;
}): Promise<PronoteAuthResult> {
  const url = normalizePronoteUrl(input.url);
  const username = input.username.trim();
  let hostname = "";
  try {
    hostname = new URL(url).hostname;
  } catch {
    hostname = "";
  }
  if (!url || !/^https?:\/\/[^\s/]+/i.test(url) || (!hostname.includes(".") && hostname !== "localhost")) {
    throw new ProviderError("invalid_url", "L'URL de l'établissement PRONOTE est invalide.", 400);
  }
  if (!username || !input.password) {
    throw new ProviderError("missing_credentials", "Renseignez votre identifiant et votre mot de passe.", 400);
  }

  const deviceUUID = crypto.randomUUID();
  const session = createSessionHandle();

  try {
    const refresh = await withTimeout(
      loginCredentials(session, {
        url,
        username,
        password: input.password,
        kind: AccountKind.STUDENT,
        deviceUUID,
      }),
      REQUEST_TIMEOUT,
      "Le serveur PRONOTE met trop de temps à répondre. Vérifiez l'URL de l'établissement.",
    );
    return {
      kind: "success",
      account: buildAccount(session, refresh),
      creds: { url: refresh.url || url, token: refresh.token, username: refresh.username || username, kind: refresh.kind, deviceUUID },
    };
  } catch (error) {
    if (isSecurityError(error)) {
      return {
        kind: "challenge",
        challenge: buildChallengeFromSecurityError(error, session, deviceUUID, username, url),
      };
    }
    if (error instanceof BadCredentialsError) {
      throw new ProviderError("invalid_credentials", "Identifiant ou mot de passe PRONOTE incorrect.", 401);
    }
    if (error instanceof UnreachableError) {
      throw new ProviderError(
        "unreachable",
        "Impossible de joindre ce serveur PRONOTE. Vérifiez l'URL ou choisissez l'établissement dans la recherche.",
        502,
      );
    }
    throw mapPronoteError(error);
  }
}

export async function completePronoteChallenge(input: {
  challengeId: string;
  pin?: string;
}): Promise<{ account: StoredAccount; creds: PronoteCreds }> {
  const challenge = getChallenge(input.challengeId, "pronote");
  if (!challenge) {
    throw new ProviderError("challenge_expired", "Le défi de sécurité a expiré. Relancez la connexion.", 410);
  }

  const { session, handle, deviceUUID, username, url } = challenge;

  try {
    if (challenge.mode === "pin") {
      const pin = (input.pin ?? "").trim();
      if (!/^\d{4,8}$/.test(pin)) {
        throw new ProviderError("invalid_pin", "Saisissez le code PIN à 4 chiffres affiché par PRONOTE.", 400);
      }
      const valid = await withTimeout(
        securityCheckPIN(session, pin),
        20_000,
        "PRONOTE met trop de temps à vérifier le code PIN.",
      );
      if (!valid) {
        registerFailedAttempt(input.challengeId);
        throw new ProviderError("invalid_pin", "Code PIN incorrect. Vérifiez le code affiché dans PRONOTE.", 400);
      }
      await withTimeout(securitySource(session, DEVICE_NAME), 15_000, "PRONOTE n'a pas répondu.");
      await withTimeout(
        securitySave(session, handle, { pin, deviceName: DEVICE_NAME }),
        REQUEST_TIMEOUT,
        "PRONOTE n'a pas répondu.",
      );
    } else {
      await withTimeout(securitySource(session, DEVICE_NAME), 15_000, "PRONOTE n'a pas répondu.");
      await withTimeout(
        securitySave(session, handle, { mode: DoubleAuthMode.MGDA_NotificationSeulement, deviceName: DEVICE_NAME }),
        REQUEST_TIMEOUT,
        "PRONOTE n'a pas répondu.",
      );
    }

    const refresh = await withTimeout(
      finishLoginManually(session, handle.context.authentication, handle.context.identity, handle.context.initialUsername),
      REQUEST_TIMEOUT,
      "PRONOTE met trop de temps à finaliser la connexion.",
    );
    deleteChallenge(input.challengeId);
    return {
      account: buildAccount(session, refresh),
      creds: {
        url: refresh.url || url,
        token: refresh.token,
        username: refresh.username || username,
        kind: refresh.kind,
        deviceUUID,
      },
    };
  } catch (error) {
    if (isSecurityError(error)) {
      throw new ProviderError(
        "security_pending",
        "La validation de sécurité n'est pas encore terminée. Acceptez la demande dans PRONOTE puis réessayez.",
        409,
      );
    }
    if (error instanceof ProviderError) throw error;
    if (error instanceof BadCredentialsError) {
      throw new ProviderError("invalid_pin", "Le code PIN ou la validation ont été refusés par PRONOTE.", 401);
    }
    throw mapPronoteError(error);
  }
}

/* -------------------------------------------------------------------------- */
/*                              Chargement données                            */
/* -------------------------------------------------------------------------- */

async function openPronoteSession(
  sid: string,
  creds: PronoteCreds,
): Promise<{ handle: SessionHandle; refresh: RefreshInformation }> {
  const handle = createSessionHandle();
  try {
    const refresh = await withTimeout(
      loginToken(handle, {
        url: creds.url,
        token: creds.token,
        username: creds.username,
        kind: creds.kind as AccountKind,
        deviceUUID: creds.deviceUUID,
      }),
      REQUEST_TIMEOUT,
      "PRONOTE met trop de temps à répondre.",
    );
    // Le jeton est à usage unique : on mémorise immédiatement le nouveau jeton pour la session.
    rememberLatestToken(sid, refresh.token);
    return { handle, refresh };
  } catch (error) {
    throw mapPronoteError(error);
  }
}

function valueStatus(value: GradeValue | undefined): { score: number | null; status?: string } {
  if (!value) return { score: null, status: "Non noté" };
  switch (value.kind) {
    case GradeKind.Grade:
    case GradeKind.Congratulations:
      return Number.isFinite(value.points) ? { score: value.points } : { score: null, status: "Non noté" };
    case GradeKind.AbsentZero:
    case GradeKind.UnreturnedZero:
      return { score: 0 };
    case GradeKind.Absent:
      return { score: null, status: "Absent" };
    case GradeKind.Exempted:
      return { score: null, status: "Dispensé" };
    case GradeKind.Unfit:
      return { score: null, status: "Inapte" };
    case GradeKind.Unreturned:
      return { score: null, status: "Non rendu" };
    case GradeKind.NotGraded:
    default:
      return { score: null, status: "Non noté" };
  }
}

function safeDateString(value: unknown): string | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function weightedSubjectAverage(grades: Grade[]): number | null {
  let total = 0;
  let weights = 0;
  for (const grade of grades) {
    if (grade.score === null || grade.isBonus || !Number.isFinite(grade.score)) continue;
    const coefficient = grade.coefficient > 0 ? grade.coefficient : 1;
    total += normalizeTo20(grade.score, grade.outOf || 20) * coefficient;
    weights += coefficient;
  }
  return weights > 0 ? Math.round((total / weights) * 100) / 100 : null;
}

function mapPronotePeriod(
  rawPeriod: { id: string; name: string; startDate: Date; endDate: Date },
  overview: GradesOverview,
): Period {
  const grades: Grade[] = overview.grades
    .filter((grade) => grade.subject?.id)
    .map((grade) => {
      const meta = getSubjectMeta(grade.subject.name);
      const scoreInfo = valueStatus(grade.value);
      const outOfInfo = valueStatus(grade.outOf);
      const outOf = outOfInfo.score && outOfInfo.score > 0 ? outOfInfo.score : 20;
      const classAvg = grade.average ? valueStatus(grade.average).score : null;
      const min = grade.min ? valueStatus(grade.min).score : null;
      const max = grade.max ? valueStatus(grade.max).score : null;
      const optional = Boolean((grade as unknown as { isOptional?: boolean }).isOptional);
      const bonus = Boolean((grade as unknown as { isBonus?: boolean }).isBonus);
      return {
        id: String(grade.id),
        subjectId: grade.subject.id,
        subjectName: meta.name,
        description:
          (grade as unknown as { description?: string }).description ||
          (grade as unknown as { title?: string }).title ||
          stripHtml((grade as unknown as { comment?: string }).comment ?? "") ||
          "Évaluation",
        date: safeDateString(grade.date),
        score: scoreInfo.score,
        outOf,
        coefficient: Number.isFinite(grade.coefficient) && grade.coefficient > 0 ? grade.coefficient : 1,
        classAverage: classAvg !== null ? normalizeTo20(classAvg, outOf) : null,
        min: min !== null ? normalizeTo20(min, outOf) : null,
        max: max !== null ? normalizeTo20(max, outOf) : null,
        status: scoreInfo.status,
        isBonus: bonus || undefined,
        isOptional: optional || undefined,
      };
    });

  const subjects: Subject[] = overview.subjectsAverages
    .map((subjectAvg) => {
      const meta = getSubjectMeta(subjectAvg.subject.name);
      const subjectGrades = grades.filter((grade) => grade.subjectId === subjectAvg.subject.id);
      const outOf = subjectAvg.outOf ? (valueStatus(subjectAvg.outOf).score ?? 20) || 20 : 20;
      const studentValue = subjectAvg.student ? valueStatus(subjectAvg.student).score : null;
      const classValue = subjectAvg.class_average ? valueStatus(subjectAvg.class_average).score : null;
      const average = studentValue !== null ? normalizeTo20(studentValue, outOf) : weightedSubjectAverage(subjectGrades);
      const classAverage = classValue !== null ? normalizeTo20(classValue, outOf) : null;
      return {
        id: subjectAvg.subject.id,
        name: meta.name,
        average,
        classAverage,
        outOf: 20,
        grades: subjectGrades,
      } satisfies Subject;
    })
    .filter((subject) => subject.grades.length > 0 || subject.average !== null);

  // Ajoute d'éventuelles notes dont la matière n'apparaît pas dans subjectsAverages.
  const knownSubjects = new Set(subjects.map((subject) => subject.id));
  const orphanGrades = grades.filter((grade) => !knownSubjects.has(grade.subjectId));
  if (orphanGrades.length > 0) {
    const groups = new Map<string, Grade[]>();
    for (const grade of orphanGrades) {
      const list = groups.get(grade.subjectId) ?? [];
      list.push(grade);
      groups.set(grade.subjectId, list);
    }
    for (const [subjectId, list] of groups) {
      subjects.push({
        id: subjectId,
        name: list[0].subjectName,
        average: weightedSubjectAverage(list),
        classAverage: null,
        outOf: 20,
        grades: list,
      });
    }
  }

  const computedOverall = weightedSubjectAverage(
    subjects
      .filter((subject) => subject.average !== null)
      .map((subject) => ({
        id: subject.id,
        subjectId: subject.id,
        subjectName: subject.name,
        description: "",
        date: null,
        score: subject.average,
        outOf: 20,
        coefficient: subject.coefficient ?? 1,
      })),
  );
  const computedClass = weightedSubjectAverage(
    subjects
      .filter((subject) => subject.classAverage !== null)
      .map((subject) => ({
        id: subject.id,
        subjectId: subject.id,
        subjectName: subject.name,
        description: "",
        date: null,
        score: subject.classAverage,
        outOf: 20,
        coefficient: subject.coefficient ?? 1,
      })),
  );

  const overallRaw = overview.overallAverage ? valueStatus(overview.overallAverage).score : null;
  const classRaw = overview.classAverage ? valueStatus(overview.classAverage).score : null;

  return {
    id: rawPeriod.id,
    name: rawPeriod.name || "Période",
    start: rawPeriod.startDate.toISOString(),
    end: rawPeriod.endDate.toISOString(),
    average: overallRaw !== null ? normalizeTo20(overallRaw, 20) : computedOverall,
    classAverage: classRaw !== null ? normalizeTo20(classRaw, 20) : computedClass,
    subjects,
  };
}

function mapPronoteClass(raw: Timetable["classes"][number]): Course | null {
  if (raw.is !== "lesson") return null;
  const lesson = raw as unknown as {
    subject?: { name?: string };
    teacherNames?: string[];
    classrooms?: string[];
    groupNames?: string[];
    status?: string;
    canceled?: boolean;
    test?: boolean;
    notes?: string;
  };
  const meta = getSubjectMeta(lesson.subject?.name ?? "Cours");
  let status: CourseStatus | undefined;
  if (lesson.canceled || (lesson.status && /annul/i.test(lesson.status))) status = "canceled";
  else if (lesson.test) status = "evaluated";
  else if (lesson.status) status = "modified";

  const teacher = (lesson.teacherNames ?? []).filter(Boolean).join(", ");
  const room = (lesson.classrooms ?? []).filter(Boolean).join(", ");
  const group = (lesson.groupNames ?? []).filter(Boolean).join(", ");

  return {
    id: `p-${raw.id}`,
    subject: meta.name,
    teacher: teacher || undefined,
    room: room || undefined,
    from: raw.startDate.toISOString(),
    to: raw.endDate.toISOString(),
    status,
    group: group || undefined,
    notes: lesson.notes || lesson.status || undefined,
    color: meta.color,
  };
}

function mapPronoteHomework(
  raw: Awaited<ReturnType<typeof assignmentsFromWeek>>[number],
): Homework {
  const meta = getSubjectMeta(raw.subject?.name ?? "Devoir");
  const attachments = (raw.attachments ?? [])
    .map((attachment) => (attachment as unknown as { name?: string }).name ?? "")
    .filter(Boolean)
    .map((name) => ({ name }));
  let returnFormat: Homework["returnFormat"];
  if (raw.return?.kind === 1) returnFormat = "paper";
  else if (raw.return?.kind === 2 || raw.return?.kind === 3 || raw.return?.kind === 4) returnFormat = "online";
  const isEvaluation = Boolean((raw as unknown as { isEvaluation?: boolean }).isEvaluation);
  return {
    id: String(raw.id),
    subject: meta.name,
    description: stripHtml(raw.description) || "Devoir à faire",
    dueDate: raw.deadline.toISOString(),
    done: Boolean(raw.done),
    isEvaluation: isEvaluation || undefined,
    returnFormat,
    attachments: attachments.length > 0 ? attachments : undefined,
    color: meta.color,
  };
}

function mapPronoteNews(items: NewsInformation[]): NewsItem[] {
  return items
    .filter((item) => item.is === "information")
    .map((item, index) => {
      const content = sanitizeHtml(item.content ?? "");
      const excerpt = stripHtml(item.content ?? "").slice(0, 180);
      return {
        id: String(item.id),
        title: item.title || "Information de l'établissement",
        category: item.category?.name || "Actualités",
        author: item.author || "Vie scolaire",
        date: safeDateString(item.creationDate) ?? new Date().toISOString(),
        content,
        excerpt: excerpt || "Consultez cette information dans PRONOTE.",
        read: Boolean(item.read),
        pinned: index === 0,
      } satisfies NewsItem;
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}

function pickCurrentPeriodId(periods: Period[], now: Date): string | null {
  const timestamp = now.getTime();
  for (const period of periods) {
    const start = new Date(period.start).getTime();
    const end = new Date(period.end).getTime();
    if (timestamp >= start && timestamp <= end) return period.id;
  }
  return periods[0]?.id ?? null;
}

function computeAttendance(
  notebookData: Awaited<ReturnType<typeof notebook>> | null,
): AttendanceSummary | undefined {
  if (!notebookData) return undefined;
  const absences = notebookData.absences ?? [];
  const delays = notebookData.delays ?? [];
  return {
    absences: absences.length,
    delays: delays.length,
    justified: [...absences, ...delays].filter((entry) => entry.justified).length,
    observations: (notebookData.observations ?? []).length,
  };
}

export async function fetchPronoteBootstrap(
  sid: string,
  creds: PronoteCreds,
  requestedWeekStart?: string,
): Promise<{ data: SchoolData; token: string }> {
  const { handle, refresh } = await openPronoteSession(sid, creds);
  const now = new Date();
  const weekStartDate = requestedWeekStart ? getWeekRange(requestedWeekStart).start : getWeekRange(now).start;
  const account: AccountInfo = { ...buildAccount(handle, refresh) };
  const resource = handle.user.resources?.[0];
  const tabs = resource?.tabs;

  // --- Notes ---------------------------------------------------------------
  const periods: Period[] = [];
  const gradeTab = tabs?.get(TabLocation.Grades);
  const rawPeriods = gradeTab?.periods ?? [];
  if (gradeTab) {
    for (const rawPeriod of rawPeriods) {
      try {
        const overview = await withTimeout(gradesOverview(handle, rawPeriod), REQUEST_TIMEOUT, "PRONOTE n'a pas répondu.");
        periods.push(mapPronotePeriod(rawPeriod, overview));
      } catch (error) {
        console.warn(`[pronote] notes indisponibles pour ${rawPeriod.name}:`, error);
      }
    }
  }

  // --- Carnet (assiduité) --------------------------------------------------
  let attendance: AttendanceSummary | undefined;
  try {
    const currentRaw =
      rawPeriods.find((period) => now >= period.startDate && now <= period.endDate) ?? rawPeriods[0];
    if (currentRaw) {
      const notebookData = await withTimeout(notebook(handle, currentRaw), REQUEST_TIMEOUT, "PRONOTE n'a pas répondu.");
      attendance = computeAttendance(notebookData);
    }
  } catch (error) {
    console.warn("[pronote] carnet indisponible:", error);
  }

  // --- Emploi du temps + devoirs de la semaine -----------------------------
  const firstMonday = handle.instance?.firstMonday ?? weekStartDate;
  const weekNumber = translateToWeekNumber(weekStartDate, firstMonday);
  const [timetableResult, assignmentsResult] = await Promise.allSettled([
    withTimeout(timetableFromWeek(handle, weekNumber), REQUEST_TIMEOUT, "PRONOTE n'a pas répondu."),
    withTimeout(assignmentsFromWeek(handle, weekNumber), REQUEST_TIMEOUT, "PRONOTE n'a pas répondu."),
  ]);

  const timetable: Course[] =
    timetableResult.status === "fulfilled"
      ? timetableResult.value.classes
          .map(mapPronoteClass)
          .filter((course): course is Course => course !== null)
          .sort((a, b) => a.from.localeCompare(b.from))
      : [];

  const homework: Homework[] =
    assignmentsResult.status === "fulfilled"
      ? assignmentsResult.value.map(mapPronoteHomework).sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      : [];

  if (timetableResult.status === "rejected" && assignmentsResult.status === "rejected") {
    console.warn("[pronote] emploi du temps et devoirs indisponibles:", timetableResult.reason);
  }

  // --- Actualités ----------------------------------------------------------
  let newsItems: NewsItem[] = [];
  try {
    const newsResult = await withTimeout(fetchPronoteNews(handle), REQUEST_TIMEOUT, "PRONOTE n'a pas répondu.");
    newsItems = mapPronoteNews(newsResult.items as NewsInformation[]);
  } catch (error) {
    console.warn("[pronote] actualités indisponibles:", error);
  }

  const data: SchoolData = {
    provider: "pronote",
    account,
    periods,
    currentPeriodId: pickCurrentPeriodId(periods, now),
    weekStart: weekKey(weekStartDate),
    timetable,
    homework,
    news: newsItems,
    attendance,
    fetchedAt: now.toISOString(),
  };

  return { data, token: refresh.token };
}

export async function fetchPronoteWeek(
  sid: string,
  creds: PronoteCreds,
  weekStart: string,
): Promise<{ week: WeekData; token: string }> {
  const { handle, refresh } = await openPronoteSession(sid, creds);
  const { start } = getWeekRange(weekStart);
  const firstMonday = handle.instance?.firstMonday ?? start;
  const weekNumber = translateToWeekNumber(start, firstMonday);

  const [timetableResult, assignmentsResult] = await Promise.allSettled([
    withTimeout(timetableFromWeek(handle, weekNumber), REQUEST_TIMEOUT, "PRONOTE n'a pas répondu."),
    withTimeout(assignmentsFromWeek(handle, weekNumber), REQUEST_TIMEOUT, "PRONOTE n'a pas répondu."),
  ]);

  if (timetableResult.status === "rejected" && assignmentsResult.status === "rejected") {
    throw mapPronoteError(timetableResult.reason);
  }

  const timetable: Course[] =
    timetableResult.status === "fulfilled"
      ? timetableResult.value.classes
          .map(mapPronoteClass)
          .filter((course): course is Course => course !== null)
          .sort((a, b) => a.from.localeCompare(b.from))
      : [];

  const homework: Homework[] =
    assignmentsResult.status === "fulfilled"
      ? assignmentsResult.value.map(mapPronoteHomework).sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      : [];

  return {
    week: { weekStart: weekKey(start), timetable, homework },
    token: refresh.token,
  };
}

export async function setPronoteHomeworkDone(
  sid: string,
  creds: PronoteCreds,
  assignmentId: string,
  done: boolean,
): Promise<{ token: string }> {
  const { handle, refresh } = await openPronoteSession(sid, creds);
  await withTimeout(
    assignmentStatus(handle, assignmentId, done),
    REQUEST_TIMEOUT,
    "PRONOTE n'a pas répondu.",
  );
  return { token: refresh.token };
}

/** Vérification de l'URL d'un établissement via l'API de géolocalisation PRONOTE. */
export async function checkPronoteUrl(url: string): Promise<boolean> {
  try {
    const response = await fetch(`${normalizePronoteUrl(url)}/eleve.html`, {
      method: "GET",
      redirect: "manual",
      signal: AbortSignal.timeout(8000),
      headers: { "User-Agent": "PapillonWeb/1.0" },
    });
    return response.status > 0 && response.status < 500;
  } catch {
    return false;
  }
}

/* -------------------------------------------------------------------------- */
/*                     Connexion ENT / CAS et QR Code PRONOTE                 */
/* -------------------------------------------------------------------------- */

const MOBILE_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 PRONOTE Mobile APP Version/2.0.11";

class SimpleCookieJar {
  private store = new Map<string, Map<string, string>>();

  absorb(response: Response, requestUrl: string) {
    const list = typeof response.headers.getSetCookie === "function" ? response.headers.getSetCookie() : [];
    let fallbackHost = "";
    try {
      fallbackHost = new URL(requestUrl).hostname.toLowerCase();
    } catch {
      return;
    }
    for (const raw of list) {
      const [pair, ...attrs] = raw.split(";");
      const eq = pair.indexOf("=");
      if (eq <= 0) continue;
      const name = pair.slice(0, eq).trim();
      const value = pair.slice(eq + 1).trim();
      let domain = fallbackHost;
      for (const attr of attrs) {
        const [key, val] = attr.split("=");
        if (key.trim().toLowerCase() === "domain" && val) domain = val.trim().replace(/^\./, "").toLowerCase();
      }
      const bucket = this.store.get(domain) ?? new Map<string, string>();
      bucket.set(name, value);
      this.store.set(domain, bucket);
    }
  }

  set(host: string, name: string, value: string) {
    const domain = host.toLowerCase();
    const bucket = this.store.get(domain) ?? new Map<string, string>();
    bucket.set(name, value);
    this.store.set(domain, bucket);
  }

  headerFor(url: string): string {
    let host = "";
    try {
      host = new URL(url).hostname.toLowerCase();
    } catch {
      return "";
    }
    const out: string[] = [];
    for (const [domain, bucket] of this.store) {
      if (host === domain || host.endsWith(`.${domain}`)) {
        for (const [name, value] of bucket) out.push(`${name}=${value}`);
      }
    }
    return out.join("; ");
  }
}

interface WebStepResult {
  url: string;
  status: number;
  body: string;
}

async function webStep(
  jar: SimpleCookieJar,
  method: "GET" | "POST",
  initialUrl: string,
  form?: URLSearchParams,
): Promise<WebStepResult> {
  let currentUrl = initialUrl;
  let currentMethod: "GET" | "POST" = method;
  let currentBody = form;
  for (let hop = 0; hop < 14; hop += 1) {
    const headers: Record<string, string> = {
      "User-Agent": MOBILE_UA,
      Accept: "text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8",
      "Accept-Language": "fr-FR,fr;q=0.9",
    };
    const cookie = jar.headerFor(currentUrl);
    if (cookie) headers.Cookie = cookie;
    if (currentMethod === "POST") headers["Content-Type"] = "application/x-www-form-urlencoded";
    const response = await fetch(currentUrl, {
      method: currentMethod,
      headers,
      body: currentMethod === "POST" ? currentBody?.toString() : undefined,
      redirect: "manual",
      signal: AbortSignal.timeout(20_000),
    });
    jar.absorb(response, currentUrl);
    const location = response.headers.get("location");
    if (response.status >= 300 && response.status < 400 && location) {
      currentUrl = new URL(location, currentUrl).toString();
      if (response.status !== 307 && response.status !== 308) {
        currentMethod = "GET";
        currentBody = undefined;
      }
      continue;
    }
    const body = await response.text();
    // Certaines pages CAS utilisent une redirection JavaScript ou meta refresh.
    const meta = /<meta[^>]+http-equiv=["']refresh["'][^>]+content=["'][^"']*url=([^"'>\s]+)/i.exec(body);
    if (response.status < 400 && meta && hop < 12) {
      currentUrl = new URL(meta[1].replace(/&amp;/g, "&"), currentUrl).toString();
      currentMethod = "GET";
      currentBody = undefined;
      continue;
    }
    return { url: currentUrl, status: response.status, body };
  }
  throw new ProviderError("ent_redirect_loop", "La page de connexion ENT tourne en boucle. Réessaie ou utilise la connexion par QR Code.", 502);
}

interface ParsedLoginForm {
  actionUrl: string;
  fields: Array<{ name: string; value: string; type: string }>;
}

function parseHtmlLoginForm(html: string, pageUrl: string): ParsedLoginForm | null {
  const forms = [...html.matchAll(/<form\b([^>]*)>([\s\S]*?)<\/form>/gi)];
  for (const match of forms) {
    const attrs = match[1];
    const inner = match[2];
    const fields: Array<{ name: string; value: string; type: string }> = [];
    for (const input of inner.matchAll(/<input\b([^>]*)>/gi)) {
      const rawAttrs = input[1];
      const nameMatch = /\bname\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(rawAttrs);
      const name = (nameMatch?.[1] ?? nameMatch?.[2] ?? nameMatch?.[3] ?? "").trim();
      if (!name) continue;
      const valueMatch = /\bvalue\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(rawAttrs);
      const typeMatch = /\btype\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(rawAttrs);
      fields.push({
        name,
        value: valueMatch?.[1] ?? valueMatch?.[2] ?? valueMatch?.[3] ?? "",
        type: (typeMatch?.[1] ?? typeMatch?.[2] ?? typeMatch?.[3] ?? "text").toLowerCase(),
      });
    }
    const hasPassword = fields.some((field) => field.type === "password" || /pass|mdp|pwd/i.test(field.name));
    if (!hasPassword) continue;
    const actionMatch = /\baction\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(attrs);
    const rawAction = (actionMatch?.[1] ?? actionMatch?.[2] ?? actionMatch?.[3] ?? "").trim();
    let actionUrl = pageUrl;
    try {
      actionUrl = rawAction ? new URL(rawAction.replace(/&amp;/g, "&"), pageUrl).toString() : pageUrl;
    } catch {
      actionUrl = pageUrl;
    }
    return { actionUrl, fields };
  }
  return null;
}

function extractObjectAfterKey(text: string, key: string): Record<string, unknown> | null {
  const idx = text.indexOf(key);
  if (idx < 0) return null;
  const start = text.indexOf("{", idx);
  if (start < 0 || start - idx > 80) return null;
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === "{") depth += 1;
    else if (ch === "}") {
      depth -= 1;
      if (depth === 0) {
        try {
          return JSON.parse(text.slice(start, i + 1)) as Record<string, unknown>;
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

function tryParseJson(text: string): Record<string, unknown> | null {
  try {
    const parsed = JSON.parse(text.trim());
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function extractLoginState(text: string): { login: string; token: string } | null {
  const candidates: Array<Record<string, unknown> | null> = [];
  const direct = tryParseJson(text);
  if (direct) {
    candidates.push(direct.loginState as Record<string, unknown> | undefined ?? direct);
    if (direct.state && typeof direct.state === "object") candidates.push(direct.state as Record<string, unknown>);
  }
  candidates.push(extractObjectAfterKey(text, "loginState"));
  for (const candidate of candidates) {
    if (!candidate) continue;
    const status = candidate.status;
    if (status !== undefined && Number(status) !== 0) continue;
    const login = candidate.login ?? candidate.username;
    const token = candidate.mdp ?? candidate.token;
    if (typeof login === "string" && login && typeof token === "string" && token) return { login, token };
  }
  const loginMatch = /"login"\s*:\s*"((?:[^"\\]|\\.)*)"/.exec(text);
  const tokenMatch = /"mdp"\s*:\s*"((?:[^"\\]|\\.)*)"/.exec(text);
  if (loginMatch && tokenMatch) {
    try {
      return { login: JSON.parse(`"${loginMatch[1]}"`) as string, token: JSON.parse(`"${tokenMatch[1]}"`) as string };
    } catch {
      return null;
    }
  }
  return null;
}

function extractCasToken(text: string): string | null {
  const json = tryParseJson(text);
  if (!json) return null;
  const cas = json.CAS ?? json.cas;
  if (cas && typeof cas === "object") {
    const token = (cas as Record<string, unknown>).jetonCAS;
    if (typeof token === "string" && token) return token;
  }
  return null;
}

async function finishPronoteTokenLogin(params: {
  url: string;
  username: string;
  token: string;
  deviceUUID: string;
}): Promise<PronoteAuthResult> {
  const session = createSessionHandle();
  try {
    const refresh = await withTimeout(
      loginToken(session, {
        url: params.url,
        token: params.token,
        username: params.username,
        kind: AccountKind.STUDENT,
        deviceUUID: params.deviceUUID,
      }),
      REQUEST_TIMEOUT,
      "PRONOTE met trop de temps à finaliser la connexion.",
    );
    return {
      kind: "success",
      account: buildAccount(session, refresh),
      creds: {
        url: refresh.url || params.url,
        token: refresh.token,
        username: refresh.username || params.username,
        kind: refresh.kind,
        deviceUUID: params.deviceUUID,
      },
    };
  } catch (error) {
    if (isSecurityError(error)) {
      return {
        kind: "challenge",
        challenge: buildChallengeFromSecurityError(error, session, params.deviceUUID, params.username, params.url),
      };
    }
    if (error instanceof BadCredentialsError) {
      throw new ProviderError("invalid_credentials", "Le jeton PRONOTE a été refusé. Relance la connexion.", 401);
    }
    throw mapPronoteError(error);
  }
}

/**
 * Connexion PRONOTE via l'ENT / le CAS de l'établissement (Mon Bureau Numérique, etc.).
 * Reproduit côté serveur le parcours de l'application mobile : ouverture de InfoMobileApp.json,
 * authentification CAS, récupération du jeton puis de l'état de connexion mobile.
 */
export async function startPronoteEntLogin(input: {
  url: string;
  username: string;
  password: string;
}): Promise<PronoteAuthResult> {
  const url = normalizePronoteUrl(input.url);
  const username = input.username.trim();
  let hostname = "";
  try {
    hostname = new URL(url).hostname;
  } catch {
    hostname = "";
  }
  if (!url || !/^https?:\/\/[^\s/]+/i.test(url) || (!hostname.includes(".") && hostname !== "localhost")) {
    throw new ProviderError("invalid_url", "L'URL de l'établissement PRONOTE est invalide.", 400);
  }
  if (!username || !input.password) {
    throw new ProviderError("missing_credentials", "Renseigne ton identifiant et ton mot de passe ENT.", 400);
  }
  const deviceUUID = crypto.randomUUID();

  // Parcours principal : reproduction du WebView de l'application mobile Papillon
  // (ouverture de la page ENT, connexion CAS, cookies mobile puis mobile.eleve.html).
  const browserResult = await resolveEntLoginWithBrowser({
    url,
    username,
    password: input.password,
    deviceUUID,
  });
  if (browserResult.ok) {
    return finishPronoteTokenLogin({
      url,
      username: browserResult.login,
      token: browserResult.token,
      deviceUUID,
    });
  }
  if (browserResult.reason === "invalid_credentials") {
    throw new ProviderError("invalid_credentials", browserResult.message, 401);
  }

  // Repli sans navigateur : parcours HTTP direct pour les ENT à formulaire simple.
  const jar = new SimpleCookieJar();
  const mobileInfoUrl = `${url}/InfoMobileApp.json?id=0D264427-EEFC-4810-A9E9-346942A862A4`;

  let step: WebStepResult;
  try {
    step = await webStep(jar, "GET", mobileInfoUrl);
  } catch (error) {
    if (error instanceof ProviderError) throw error;
    throw new ProviderError("unreachable", "Impossible de joindre le serveur PRONOTE. Vérifie l'URL de l'établissement.", 502);
  }

  let loginState = extractLoginState(step.body);
  let casToken = extractCasToken(step.body);

  if (!loginState && !casToken) {
    const form = parseHtmlLoginForm(step.body, step.url);
    if (!form) {
      const text = stripHtml(step.body).toLowerCase();
      if (/connexion impossible|identifiant.*incorrect|mot de passe.*incorrect|erreur/.test(text)) {
        throw new ProviderError("ent_unavailable", "Le serveur PRONOTE ou l'ENT a refusé la connexion. Vérifie l'URL ou essaie la connexion par QR Code.", 502);
      }
      throw new ProviderError(
        "ent_not_supported",
        "Cet établissement n'affiche pas de page de connexion ENT standard. Essaie la connexion par QR Code ou par identifiant PRONOTE.",
        422,
      );
    }

    const params = new URLSearchParams();
    const loginField =
      form.fields.find((field) => field.type !== "password" && field.type !== "hidden" && /user|login|ident|email|mail|courriel/i.test(field.name)) ??
      form.fields.find((field) => field.type === "email" || field.type === "text");
    const passwordField = form.fields.find((field) => field.type === "password" || /pass|mdp|pwd/i.test(field.name));
    for (const field of form.fields) {
      if (loginField && field.name === loginField.name) continue;
      if (passwordField && field.name === passwordField.name) continue;
      if (field.type === "submit" || field.type === "button" || field.type === "checkbox" || field.type === "radio") continue;
      params.append(field.name, field.value);
    }
    if (loginField) params.set(loginField.name, username);
    if (passwordField) params.set(passwordField.name, input.password);

    try {
      step = await webStep(jar, "POST", form.actionUrl, params);
    } catch (error) {
      if (error instanceof ProviderError) throw error;
      throw new ProviderError("unreachable", "La page de connexion ENT n'a pas répondu. Réessaie dans un instant.", 502);
    }
    loginState = extractLoginState(step.body);
    casToken = extractCasToken(step.body);

    if (!loginState && !casToken) {
      const text = stripHtml(step.body).toLowerCase();
      const stillHasForm = parseHtmlLoginForm(step.body, step.url) !== null;
      if (stillHasForm || /incorrect|invalide|invalides|échec|echec|connexion impossible|authentification.*(refus|échou)/.test(text)) {
        throw new ProviderError("invalid_credentials", "Identifiant ou mot de passe ENT refusé. Vérifie tes accès Mon ENT / MBN.", 401);
      }
      throw new ProviderError(
        "ent_login_incomplete",
        "La connexion ENT demande une étape supplémentaire (consentement, captcha ou double authentification). Utilise la connexion par QR Code depuis l'application PRONOTE.",
        422,
      );
    }
  }

  if (!loginState && casToken) {
    let host = "";
    try {
      host = new URL(url).hostname;
    } catch {
      host = "";
    }
    if (host) {
      jar.set(host, "appliMobile", "");
      jar.set(host, "validationAppliMobile", casToken);
      jar.set(host, "uuidAppliMobile", deviceUUID);
      jar.set(host, "ielang", "1036");
    }
    let mobileStep: WebStepResult;
    try {
      mobileStep = await webStep(jar, "GET", `${url}/mobile.eleve.html?fd=1`);
    } catch (error) {
      if (error instanceof ProviderError) throw error;
      throw new ProviderError("unreachable", "PRONOTE n'a pas répondu après la connexion ENT. Réessaie.", 502);
    }
    loginState = extractLoginState(mobileStep.body);
    if (!loginState) {
      throw new ProviderError(
        "ent_login_incomplete",
        "La session ENT est ouverte mais PRONOTE n'a pas transmis de jeton mobile. Utilise la connexion par QR Code.",
        422,
      );
    }
  }

  if (!loginState) {
    throw new ProviderError("ent_login_failed", "La connexion ENT n'a pas abouti. Réessaie dans un instant.", 502);
  }
  return finishPronoteTokenLogin({ url, username: loginState.login, token: loginState.token, deviceUUID });
}

/** Connexion PRONOTE par QR Code (application mobile PRONOTE) + code de validation à 4 chiffres. */
export async function startPronoteQrLogin(input: { qr: string; pin: string }): Promise<PronoteAuthResult> {
  const pin = input.pin.replace(/\D/g, "").slice(0, 8);
  if (pin.length < 4) {
    throw new ProviderError("invalid_pin", "Saisis le code de validation à 4 chiffres affiché à côté du QR Code.", 400);
  }
  let decoded: Record<string, unknown> | null = null;
  const raw = input.qr.trim();
  decoded = tryParseJson(raw);
  if (!decoded) {
    const start = raw.indexOf("{");
    const end = raw.lastIndexOf("}");
    if (start >= 0 && end > start) decoded = tryParseJson(raw.slice(start, end + 1));
  }
  const jeton = decoded?.jeton ?? decoded?.token;
  const login = decoded?.login ?? decoded?.username;
  const urlRaw = decoded?.url;
  if (typeof jeton !== "string" || !jeton || typeof login !== "string" || !login || typeof urlRaw !== "string" || !urlRaw) {
    throw new ProviderError(
      "invalid_qr",
      "Le QR Code PRONOTE est illisible. Scanne le QR Code affiché dans l'application PRONOTE ou colle son contenu complet.",
      400,
    );
  }
  const url = normalizePronoteUrl(urlRaw);
  const deviceUUID = crypto.randomUUID();
  const session = createSessionHandle();
  try {
    const refresh = await withTimeout(
      loginQrCode(session, { qr: { jeton, login, url }, pin, deviceUUID }),
      REQUEST_TIMEOUT,
      "PRONOTE met trop de temps à valider le QR Code.",
    );
    return {
      kind: "success",
      account: buildAccount(session, refresh),
      creds: {
        url: refresh.url || url,
        token: refresh.token,
        username: refresh.username || login,
        kind: refresh.kind,
        deviceUUID,
      },
    };
  } catch (error) {
    if (isSecurityError(error)) {
      return {
        kind: "challenge",
        challenge: buildChallengeFromSecurityError(error, session, deviceUUID, login, url),
      };
    }
    if (error instanceof BadCredentialsError) {
      throw new ProviderError("invalid_qr", "QR Code expiré ou code de validation incorrect. Relance la connexion depuis l'application PRONOTE.", 401);
    }
    if (error instanceof UnreachableError) {
      throw new ProviderError("unreachable", "Impossible de joindre ce serveur PRONOTE. Vérifie que le QR Code vient bien de l'application PRONOTE.", 502);
    }
    throw mapPronoteError(error);
  }
}

/* -------------------------------------------------------------------------- */
/*                     Vie scolaire, messagerie, ressources                   */
/* -------------------------------------------------------------------------- */

function currentPronoteRawPeriod(handle: SessionHandle): unknown | null {
  try {
    const resource = handle.user?.resources?.[0] as unknown as { tabs?: Map<TabLocation, { periods?: unknown[] }> } | undefined;
    const periods = resource?.tabs?.get(TabLocation.Grades)?.periods ?? [];
    const now = new Date();
    const inRange = periods.find((period) => {
      const p = period as { startDate?: Date; endDate?: Date };
      return p.startDate && p.endDate && now >= p.startDate && now <= p.endDate;
    });
    return inRange ?? periods[0] ?? null;
  } catch {
    return null;
  }
}

function emptyVieScolaire(): VieScolaireData {
  return {
    items: [],
    counts: { absences: 0, delays: 0, observations: 0, punishments: 0, precautions: 0, unjustified: 0 },
  };
}

export async function fetchPronoteVieScolaire(sid: string, creds: PronoteCreds): Promise<{ data: VieScolaireData; token: string }> {
  const { handle, refresh } = await openPronoteSession(sid, creds);
  const period = currentPronoteRawPeriod(handle);
  if (!period) return { data: emptyVieScolaire(), token: refresh.token };
  let nb: Awaited<ReturnType<typeof notebook>> | null = null;
  try {
    nb = await withTimeout(notebook(handle, period as Parameters<typeof notebook>[1]), REQUEST_TIMEOUT, "PRONOTE n'a pas répondu.");
  } catch (error) {
    throw mapPronoteError(error);
  }
  const items: VieScolaireItem[] = [];
  for (const absence of nb.absences ?? []) {
    items.push({
      id: `absence-${absence.id}`,
      kind: "absence",
      title: absence.reason || "Absence",
      detail: [absence.justified ? "Justifiée" : "Non justifiée", absence.hoursMissed ? `${absence.hoursMissed} h manquée(s)` : ""].filter(Boolean).join(" · "),
      date: absence.startDate.toISOString(),
      endDate: absence.endDate.toISOString(),
      justified: absence.justified,
    });
  }
  for (const delay of nb.delays ?? []) {
    items.push({
      id: `delay-${delay.id}`,
      kind: "delay",
      title: delay.reason || "Retard",
      detail: [delay.justified ? "Justifié" : "Non justifié", delay.minutes ? `${delay.minutes} min` : ""].filter(Boolean).join(" · "),
      date: delay.date.toISOString(),
      justified: delay.justified,
      durationMinutes: delay.minutes,
    });
  }
  for (const obs of nb.observations ?? []) {
    const subjectName = obs.subject?.name ? getSubjectMeta(obs.subject.name).name : undefined;
    items.push({
      id: `obs-${obs.id}`,
      kind: "observation",
      title: obs.name || "Observation",
      detail: [obs.reason, subjectName].filter(Boolean).join(" · ") || undefined,
      date: obs.date.toISOString(),
      subject: subjectName,
    });
  }
  for (const punishment of nb.punishments ?? []) {
    items.push({
      id: `pun-${punishment.id}`,
      kind: "punishment",
      title: punishment.title || "Punition",
      detail: [punishment.workToDo, punishment.circumstances, punishment.durationMinutes ? `${punishment.durationMinutes} min` : ""].filter(Boolean).join(" · ") || undefined,
      date: punishment.dateGiven.toISOString(),
      by: punishment.giver,
    });
  }
  for (const measure of nb.precautionaryMeasures ?? []) {
    items.push({
      id: `prec-${measure.id}`,
      kind: "precaution",
      title: measure.title || "Mesure de précaution",
      detail: [measure.comments, measure.circumstances].filter(Boolean).join(" · ") || undefined,
      date: measure.dateGiven.toISOString(),
      endDate: measure.endDate.toISOString(),
      by: measure.giver,
    });
  }
  items.sort((a, b) => b.date.localeCompare(a.date));
  const periodCast = period as { name?: string };
  return {
    data: {
      items,
      counts: {
        absences: (nb.absences ?? []).length,
        delays: (nb.delays ?? []).length,
        observations: (nb.observations ?? []).length,
        punishments: (nb.punishments ?? []).length,
        precautions: (nb.precautionaryMeasures ?? []).length,
        unjustified: [...(nb.absences ?? []), ...(nb.delays ?? [])].filter((entry) => !entry.justified).length,
      },
      periodName: periodCast.name,
    },
    token: refresh.token,
  };
}

function rawDiscussionKey(raw: { participantsMessageID?: string }, index: number): string {
  return raw.participantsMessageID ? String(raw.participantsMessageID) : `discussion-${index}`;
}

function mapDiscussionSummary(raw: any, index: number): DiscussionSummary {
  return {
    id: rawDiscussionKey(raw, index),
    subject: raw.subject || "Discussion",
    preview: raw.creator ? `Avec ${raw.creator}` : raw.recipientName ? `À ${raw.recipientName}` : "",
    date: raw.date instanceof Date ? raw.date.toISOString() : new Date(raw.date ?? Date.now()).toISOString(),
    unread: Number(raw.numberOfMessagesUnread ?? 0),
    messages: Number(raw.numberOfMessages ?? 0),
    closed: Boolean(raw.closed),
    creator: raw.creator,
  };
}

function mapDiscussionMessage(raw: any): DiscussionMessageItem {
  return {
    id: String(raw.id ?? crypto.randomUUID()),
    author: raw.author?.name ?? "Vous",
    content: sanitizeHtml(raw.content ?? ""),
    date: raw.creationDate instanceof Date ? raw.creationDate.toISOString() : new Date(raw.creationDate ?? Date.now()).toISOString(),
    isMe: !raw.author,
    files: (raw.files ?? []).map((file: any) => ({ name: String(file?.name ?? "Pièce jointe"), url: typeof file?.url === "string" ? file.url : undefined })),
  };
}

export async function fetchPronoteDiscussions(
  sid: string,
  creds: PronoteCreds,
  discussionId?: string,
): Promise<{ items?: DiscussionSummary[]; detail?: DiscussionDetail; token: string }> {
  const { handle, refresh } = await openPronoteSession(sid, creds);
  try {
    const result = await withTimeout(discussions(handle), REQUEST_TIMEOUT, "La messagerie PRONOTE met trop de temps à répondre.");
    const list = result.items ?? [];
    if (!discussionId) {
      return { items: list.map(mapDiscussionSummary).sort((a, b) => b.date.localeCompare(a.date)), token: refresh.token };
    }
    const index = list.findIndex((item, i) => rawDiscussionKey(item as any, i) === discussionId);
    if (index < 0) throw new ProviderError("not_found", "Cette discussion est introuvable.", 404);
    const target = list[index];
    const messages = await withTimeout(discussionMessages(handle, target, true), REQUEST_TIMEOUT, "Impossible de charger les messages.");
    const mapped = (messages.sents ?? []).map(mapDiscussionMessage).sort((a, b) => a.date.localeCompare(b.date));
    const summary = mapDiscussionSummary(target, index);
    return {
      detail: { ...summary, unread: 0, messages: mapped, canReply: Boolean(messages.sendAction !== undefined) && !summary.closed },
      token: refresh.token,
    };
  } catch (error) {
    if (error instanceof ProviderError) throw error;
    throw mapPronoteError(error);
  }
}

export async function sendPronoteDiscussionMessage(
  sid: string,
  creds: PronoteCreds,
  input: { discussionId: string; content: string; includeParentsAndStudents?: boolean },
): Promise<{ token: string }> {
  const { handle, refresh } = await openPronoteSession(sid, creds);
  try {
    const result = await withTimeout(discussions(handle), REQUEST_TIMEOUT, "La messagerie PRONOTE met trop de temps à répondre.");
    const list = result.items ?? [];
    const target = list.find((item, i) => rawDiscussionKey(item as any, i) === input.discussionId);
    if (!target) throw new ProviderError("not_found", "Cette discussion est introuvable.", 404);
    const messages = await withTimeout(discussionMessages(handle, target, true), REQUEST_TIMEOUT, "Impossible de charger les messages.");
    const html = `<p>${input.content.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br />")}</p>`;
    await withTimeout(
      discussionSendMessage(handle, target, html, Boolean(input.includeParentsAndStudents), messages.defaultReplyMessageID),
      REQUEST_TIMEOUT,
      "PRONOTE n'a pas répondu.",
    );
    return { token: refresh.token };
  } catch (error) {
    if (error instanceof ProviderError) throw error;
    throw mapPronoteError(error);
  }
}

export async function fetchPronoteResources(
  sid: string,
  creds: PronoteCreds,
  weekStart: string,
): Promise<{ resources: ResourceItem[]; token: string }> {
  const { handle, refresh } = await openPronoteSession(sid, creds);
  const { start } = getWeekRange(weekStart);
  const firstMonday = handle.instance?.firstMonday ?? start;
  const weekNumber = translateToWeekNumber(start, firstMonday);
  try {
    const raw = await withTimeout(resourcesFromWeek(handle, weekNumber), REQUEST_TIMEOUT, "Les ressources PRONOTE mettent trop de temps à répondre.");
    const resources: ResourceItem[] = raw.map((resource) => {
      const meta = getSubjectMeta(resource.subject?.name ?? "Ressource");
      return {
        id: String(resource.id),
        subject: meta.name,
        teacher: (resource.teachers ?? []).filter(Boolean).join(", ") || undefined,
        from: resource.startDate instanceof Date ? resource.startDate.toISOString() : new Date(resource.startDate).toISOString(),
        to: resource.endDate instanceof Date ? resource.endDate.toISOString() : new Date(resource.endDate).toISOString(),
        haveAssignment: Boolean(resource.haveAssignment),
        assignmentDeadline: resource.assignmentDeadline ? new Date(resource.assignmentDeadline).toISOString() : undefined,
        contents: (resource.contents ?? []).map((content) => ({
          id: String(content.id),
          title: content.title || content.categoryText || "Ressource",
          description: stripHtml(content.description ?? "").slice(0, 1500),
          category: content.categoryText || "Ressource",
          files: (content.files ?? []).map((file: any) => ({ name: String(file?.name ?? "Fichier"), url: typeof file?.url === "string" ? file.url : undefined })),
        })),
      };
    });
    return { resources, token: refresh.token };
  } catch (error) {
    if (error instanceof ProviderError) throw error;
    throw mapPronoteError(error);
  }
}

export async function fetchPronoteLocker(
  sid: string,
  creds: PronoteCreds,
  weekStart: string,
): Promise<{ assignments: LockerAssignment[]; token: string }> {
  const { handle, refresh } = await openPronoteSession(sid, creds);
  const { start } = getWeekRange(weekStart);
  const firstMonday = handle.instance?.firstMonday ?? start;
  const weekNumber = translateToWeekNumber(start, firstMonday);
  try {
    const raw = await withTimeout(assignmentsFromWeek(handle, weekNumber), REQUEST_TIMEOUT, "Le casier numérique PRONOTE met trop de temps à répondre.");
    const assignments: LockerAssignment[] = raw.map((assignment) => {
      const meta = getSubjectMeta(assignment.subject?.name ?? "Devoir");
      return {
        id: String(assignment.id),
        subject: meta.name,
        description: stripHtml(assignment.description) || "Devoir à rendre",
        dueDate: assignment.deadline.toISOString(),
        canUpload: Boolean(assignment.return?.canUpload),
        uploadedName: assignment.return?.uploaded?.name,
        attachments: (assignment.attachments ?? []).map((file: any) => ({ name: String(file?.name ?? "Document"), url: typeof file?.url === "string" ? file.url : undefined })),
      };
    });
    return { assignments, token: refresh.token };
  } catch (error) {
    if (error instanceof ProviderError) throw error;
    throw mapPronoteError(error);
  }
}

export async function uploadPronoteLockerFile(
  sid: string,
  creds: PronoteCreds,
  assignmentId: string,
  file: Blob,
  fileName: string,
): Promise<{ token: string }> {
  const { handle, refresh } = await openPronoteSession(sid, creds);
  try {
    await withTimeout(
      assignmentUploadFile(handle, assignmentId, file as unknown as Parameters<typeof assignmentUploadFile>[2], fileName),
      60_000,
      "L'envoi du fichier à PRONOTE prend trop de temps.",
    );
    return { token: refresh.token };
  } catch (error) {
    if (error instanceof ProviderError) throw error;
    if (error instanceof Error && /size|too large|volumineux/i.test(error.message)) {
      throw new ProviderError("file_too_large", "Le fichier est trop volumineux pour le casier numérique PRONOTE.", 413);
    }
    throw mapPronoteError(error);
  }
}
