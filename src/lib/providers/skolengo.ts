import {
  AttendanceItemState,
  AttendanceItemType,
  GetOIDCAccessTokens,
  GetUserInfo,
  LoginWithToken,
  School as SkolengoSchoolObject,
  SearchSchools,
  type AttendanceItem,
  type School,
  type Skolengo,
} from "skolengojs";
import type {
  AttendanceSummary,
  Course,
  Grade,
  Homework,
  NewsItem,
  Period,
  SchoolData,
  SkolengoSchool,
  StoredAccount,
  Subject,
  WeekData,
} from "@/lib/types";
import type { OidcPendingState, StoredSession } from "@/lib/session";
import { getSubjectMeta } from "@/lib/subjects";
import {
  formatSchoolName,
  getWeekRange,
  normalizeTo20,
  sanitizeHtml,
  stripHtml,
  weekKey,
} from "@/lib/utils";
import { ProviderError, sessionExpiredError, withTimeout } from "@/lib/providers/errors";
import { rememberLatestToken } from "@/lib/runtime";

export type SkolengoCreds = Extract<StoredSession, { provider: "skolengo" }>["creds"];

const PROVIDER_LABEL = "Skolengo";
const REQUEST_TIMEOUT = 30_000;

/* -------------------------------------------------------------------------- */
/*                                  Erreurs                                   */
/* -------------------------------------------------------------------------- */

function mapSkolengoError(error: unknown, context: "login" | "refresh" | "search" | "data" = "data"): ProviderError {
  if (error instanceof ProviderError) return error;
  const message = error instanceof Error ? error.message : String(error);
  if (context === "search") {
    return new ProviderError(
      "search_unavailable",
      "La recherche d'établissements Skolengo est momentanément indisponible. Réessayez dans un instant.",
      502,
    );
  }
  if (context === "login") {
    if (/invalid|expired|state|code|token/i.test(message)) {
      return new ProviderError(
        "skolengo_callback",
        "Le lien de connexion Skolengo est invalide ou a expiré. Relancez la connexion.",
        400,
      );
    }
    if (/fetch failed|ECONN|timeout|aborted|50\d/i.test(message)) {
      return new ProviderError("server_busy", "Skolengo est momentanément indisponible. Réessayez plus tard.", 503);
    }
    return new ProviderError("provider_error", "Skolengo n'a pas répondu correctement. Relancez la connexion.", 502);
  }
  if (/40[13]|invalid_grant|refresh|token|expir|unauthor/i.test(message)) {
    return sessionExpiredError(PROVIDER_LABEL);
  }
  if (/fetch failed|ECONN|timeout|aborted|50\d/i.test(message)) {
    return new ProviderError("server_busy", "Skolengo est momentanément indisponible. Réessayez plus tard.", 503);
  }
  console.error(`[skolengo] erreur (${context}):`, error);
  return new ProviderError("provider_error", "Skolengo n'a pas répondu correctement. Réessayez dans un instant.", 502);
}

/* -------------------------------------------------------------------------- */
/*                          Recherche & flux OIDC                             */
/* -------------------------------------------------------------------------- */

export async function searchSkolengoSchools(query: string): Promise<SkolengoSchool[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];
  try {
    const schools = await withTimeout(
      SearchSchools(trimmed, 15),
      REQUEST_TIMEOUT,
      "La recherche Skolengo met trop de temps à répondre.",
    );
    return schools.map((school) => ({
      id: school.id,
      name: school.name,
      emsCode: school.emsCode,
      oidcWellKnown: school.OIDCWellKnown,
      location: {
        city: school.location?.city ?? "",
        zipCode: school.location?.zipCode ?? "",
        country: school.location?.country ?? "",
        addressLine: school.location?.addressLine ?? "",
      },
      homepage: school.homepage,
    }));
  } catch (error) {
    throw mapSkolengoError(error, "search");
  }
}

function toSchoolObject(school: SkolengoSchool): SkolengoSchoolObject {
  return new SkolengoSchoolObject(
    school.id,
    school.name,
    school.emsCode,
    school.oidcWellKnown,
    {
      city: school.location.city ?? "",
      zipCode: school.location.zipCode,
      country: school.location.country,
      addressLine: school.location.addressLine ?? null,
    },
    school.homepage,
  );
}

/**
 * Démarre le flux OIDC Skolengo avec PKCE. L'utilisateur ouvre l'URL d'autorisation
 * dans son navigateur, puis colle l'URL finale `skoapp-prod://sign-in-callback?code=…&state=…`.
 */
export async function createSkolengoAuthorization(school: SkolengoSchool): Promise<{
  loginURL: string;
  oidc: OidcPendingState;
}> {
  try {
    const flow = await withTimeout(
      toSchoolObject(school).initializeLogin(),
      REQUEST_TIMEOUT,
      "Skolengo met trop de temps à préparer la connexion.",
    );
    const runtimeFlow = flow as unknown as { verifier: string; state: string };
    return {
      loginURL: flow.loginURL,
      oidc: {
        kind: "skolengo_oidc",
        school,
        verifier: runtimeFlow.verifier,
        state: runtimeFlow.state,
        wellKnown: flow.endpoints.wellKnown,
        tokenEndpoint: flow.endpoints.tokenEndpoint,
      },
    };
  } catch (error) {
    throw mapSkolengoError(error, "login");
  }
}

export async function exchangeSkolengoCode(input: {
  code: string;
  state: string;
  oidc: OidcPendingState;
}): Promise<{ account: StoredAccount; creds: SkolengoCreds }> {
  let receivedState = input.state || "";
  try {
    receivedState = decodeURIComponent(receivedState);
  } catch {
    // state déjà décodé ou caractère % isolé : on garde la valeur brute
  }
  if (!receivedState || receivedState !== input.oidc.state) {
    throw new ProviderError(
      "invalid_state",
      "L'état de sécurité Skolengo ne correspond pas. Recommencez la connexion depuis le début.",
      400,
    );
  }
  if (!input.code) {
    throw new ProviderError("missing_code", "Le code d'autorisation Skolengo est manquant.", 400);
  }

  try {
    const tokens = await withTimeout(
      GetOIDCAccessTokens(input.oidc.tokenEndpoint, input.code, input.oidc.verifier),
      REQUEST_TIMEOUT,
      "Skolengo met trop de temps à valider la connexion.",
    );
    const session = await withTimeout(
      GetUserInfo(
        tokens.access_token,
        tokens.refresh_token,
        input.oidc.wellKnown,
        input.oidc.tokenEndpoint,
        input.oidc.school.emsCode,
      ),
      REQUEST_TIMEOUT,
      "Skolengo met trop de temps à charger le profil.",
    );
    return buildAuthResult(session, input.oidc);
  } catch (error) {
    throw mapSkolengoError(error, "login");
  }
}

function buildAuthResult(session: Skolengo, oidc: OidcPendingState): { account: StoredAccount; creds: SkolengoCreds } {
  const school = oidc.school;
  return {
    account: {
      provider: "skolengo",
      providerLabel: PROVIDER_LABEL,
      firstName: session.firstName?.trim() || "Élève",
      lastName: session.lastName?.trim() || "",
      schoolName: formatSchoolName(session.school?.name || school.name) || "Établissement Skolengo",
      className: session.className ?? "",
    },
    creds: {
      refreshToken: session.refreshToken,
      wellKnown: oidc.wellKnown,
      tokenEndpoint: oidc.tokenEndpoint,
      emsCode: school.emsCode,
      school,
    },
  };
}

/* -------------------------------------------------------------------------- */
/*                                 Session                                    */
/* -------------------------------------------------------------------------- */

async function openSkolengoSession(sid: string, creds: SkolengoCreds): Promise<{ session: Skolengo; token: string }> {
  try {
    const session = await withTimeout(
      LoginWithToken(creds.tokenEndpoint, creds.refreshToken, creds.wellKnown, creds.tokenEndpoint, creds.emsCode),
      REQUEST_TIMEOUT,
      "Skolengo met trop de temps à répondre.",
    );
    const token = session.refreshToken || creds.refreshToken;
    rememberLatestToken(sid, token);
    return { session, token };
  } catch (error) {
    throw mapSkolengoError(error, "refresh");
  }
}

/* -------------------------------------------------------------------------- */
/*                                  Données                                   */
/* -------------------------------------------------------------------------- */

function mapSkolengoPeriod(
  rawPeriod: { id: string; label: string; startDate: Date; endDate: Date },
  rawSubjects: Awaited<ReturnType<Skolengo["GetGradesForPeriod"]>>,
): Period {
  const subjects: Subject[] = rawSubjects
    .map((rawSubject) => {
      const meta = getSubjectMeta(rawSubject.name || "Matière");
      const grades: Grade[] = (rawSubject.grades ?? []).map((grade) => {
        const score = grade.isGraded && Number.isFinite(grade.value) ? grade.value : null;
        return {
          id: String(grade.id),
          subjectId: rawSubject.id,
          subjectName: meta.name,
          description: grade.title || grade.topic || "Évaluation",
          date: grade.date instanceof Date ? grade.date.toISOString() : null,
          score,
          outOf: Number.isFinite(grade.outOf) && grade.outOf > 0 ? grade.outOf : 20,
          coefficient: Number.isFinite(grade.coefficient) && grade.coefficient > 0 ? grade.coefficient : 1,
          classAverage: null,
          min: null,
          max: null,
          status: score === null ? grade.notGradedReason || "Non noté" : undefined,
        } satisfies Grade;
      });
      const outOf = Number.isFinite(rawSubject.outOf) && rawSubject.outOf > 0 ? rawSubject.outOf : 20;
      return {
        id: rawSubject.id,
        name: meta.name,
        average: Number.isFinite(rawSubject.value) ? normalizeTo20(rawSubject.value, outOf) : null,
        classAverage: Number.isFinite(rawSubject.average) ? normalizeTo20(rawSubject.average, outOf) : null,
        outOf: 20,
        coefficient:
          Number.isFinite(rawSubject.coefficient) && rawSubject.coefficient > 0 ? rawSubject.coefficient : undefined,
        grades,
      } satisfies Subject;
    })
    .filter((subject) => subject.grades.length > 0 || subject.average !== null);

  const mean = (values: Array<number | null>): number | null => {
    const valid = values.filter((value): value is number => value !== null && Number.isFinite(value));
    if (valid.length === 0) return null;
    return Math.round((valid.reduce((sum, value) => sum + value, 0) / valid.length) * 100) / 100;
  };

  return {
    id: rawPeriod.id,
    name: rawPeriod.label || "Période",
    start: rawPeriod.startDate.toISOString(),
    end: rawPeriod.endDate.toISOString(),
    average: mean(subjects.map((subject) => subject.average)),
    classAverage: mean(subjects.map((subject) => subject.classAverage)),
    subjects,
  };
}

function pickCurrentPeriodId(periods: Period[]): string | null {
  const now = Date.now();
  for (const period of periods) {
    if (now >= new Date(period.start).getTime() && now <= new Date(period.end).getTime()) return period.id;
  }
  return periods[0]?.id ?? null;
}

function mapSkolengoCourses(days: Awaited<ReturnType<Skolengo["GetTimetable"]>>): Course[] {
  const courses: Course[] = [];
  for (const day of days ?? []) {
    for (const lesson of day.lessons ?? []) {
      const rawName = lesson.subject?.label || lesson.subject?.id || "Cours";
      const meta = getSubjectMeta(rawName);
      const teacher = (lesson.teacher ?? [])
        .map((person) => `${person.firstName ?? ""} ${person.lastName ?? ""}`.trim())
        .filter(Boolean)
        .join(", ");
      courses.push({
        id: `sko-${lesson.id}`,
        subject: meta.name,
        teacher: teacher || undefined,
        room: lesson.room?.trim() || undefined,
        from: new Date(lesson.startDateTime).toISOString(),
        to: new Date(lesson.endDateTime).toISOString(),
        status: lesson.canceled ? "canceled" : undefined,
        color: meta.color,
        notes: lesson.hasHomeworkToDoAfterTheLesson ? "Devoirs à faire pour ce cours" : undefined,
      });
    }
  }
  return courses.sort((a, b) => a.from.localeCompare(b.from));
}

function mapSkolengoAssignments(
  assignments: Awaited<ReturnType<Skolengo["GetAssignments"]>>,
): Homework[] {
  return (assignments ?? [])
    .map((assignment) => {
      const rawName = assignment.subject?.label || assignment.subject?.id || "Devoir";
      const meta = getSubjectMeta(rawName);
      return {
        id: String(assignment.id),
        subject: meta.name,
        description: stripHtml(assignment.html) || assignment.title || "Devoir à faire",
        dueDate: new Date(assignment.dueDateTime).toISOString(),
        done: Boolean(assignment.done),
        returnFormat: assignment.deliverWorkOnline ? "online" : "paper",
        color: meta.color,
      } satisfies Homework;
    })
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}

function computeSkolengoAttendance(items: AttendanceItem[]): AttendanceSummary | undefined {
  if (!Array.isArray(items)) return undefined;
  const absences = items.filter((item) => item.type === AttendanceItemType.ABSENCE);
  const delays = items.filter((item) => item.type === AttendanceItemType.LATENESS);
  return {
    absences: absences.length,
    delays: delays.length,
    justified: [...absences, ...delays].filter((item) => item.state === AttendanceItemState.LOCKED).length,
    observations: 0,
  };
}

function mapSkolengoNews(items: Awaited<ReturnType<Skolengo["GetNews"]>>): NewsItem[] {
  return (items ?? [])
    .map((item, index) => {
      const content = sanitizeHtml(item.content ?? "");
      const excerpt = (item.shortContent ? stripHtml(item.shortContent) : stripHtml(item.content ?? "")).slice(0, 180);
      return {
        id: String(item.id),
        title: item.title?.trim() || "Actualité de l'établissement",
        category: "Actualités",
        author: item.author?.name?.trim() || "Établissement",
        date: item.publicationDateTime ? new Date(item.publicationDateTime).toISOString() : new Date().toISOString(),
        content,
        excerpt: excerpt || "Consultez cette actualité dans Skolengo.",
        read: false,
        pinned: index === 0,
      } satisfies NewsItem;
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}

export async function fetchSkolengoBootstrap(
  sid: string,
  creds: SkolengoCreds,
  requestedWeekStart?: string,
): Promise<{ data: SchoolData; token: string }> {
  // Un seul rafraîchissement du jeton par bootstrap : toutes les requêtes ont lieu dans la même session.
  const { session, token } = await openSkolengoSession(sid, creds);
  const now = new Date();
  const weekStartDate = requestedWeekStart ? getWeekRange(requestedWeekStart).start : getWeekRange(now).start;
  const { start, end } = getWeekRange(weekStartDate);

  const periods: Period[] = [];
  try {
    const settings = await withTimeout(
      session.GetGradesSettings(),
      REQUEST_TIMEOUT,
      "Skolengo n'a pas répondu.",
    );
    for (const rawPeriod of settings?.periods ?? []) {
      try {
        const rawSubjects = await withTimeout(
          session.GetGradesForPeriod(rawPeriod.id),
          REQUEST_TIMEOUT,
          "Skolengo n'a pas répondu.",
        );
        periods.push(mapSkolengoPeriod(rawPeriod, rawSubjects));
      } catch (error) {
        console.warn(`[skolengo] notes indisponibles pour ${rawPeriod.label}:`, error);
      }
    }
  } catch (error) {
    console.warn("[skolengo] paramètres de notes indisponibles:", error);
  }

  const [timetableResult, assignmentsResult] = await Promise.allSettled([
    withTimeout(session.GetTimetable(start, end), REQUEST_TIMEOUT, "Skolengo n'a pas répondu."),
    withTimeout(session.GetAssignments(start, end), REQUEST_TIMEOUT, "Skolengo n'a pas répondu."),
  ]);

  const timetable = timetableResult.status === "fulfilled" ? mapSkolengoCourses(timetableResult.value) : [];
  const homework = assignmentsResult.status === "fulfilled" ? mapSkolengoAssignments(assignmentsResult.value) : [];

  let news: NewsItem[] = [];
  try {
    const newsResult = await withTimeout(session.GetNews(), REQUEST_TIMEOUT, "Skolengo n'a pas répondu.");
    news = mapSkolengoNews(newsResult);
  } catch (error) {
    console.warn("[skolengo] actualités indisponibles:", error);
  }

  let attendance: AttendanceSummary | undefined;
  try {
    const attendanceItems = await withTimeout(
      session.GetAttendanceItems(),
      REQUEST_TIMEOUT,
      "Skolengo n'a pas répondu.",
    );
    attendance = computeSkolengoAttendance(attendanceItems);
  } catch (error) {
    console.warn("[skolengo] assiduité indisponible:", error);
  }

  const data: SchoolData = {
    provider: "skolengo",
    account: {
      provider: "skolengo",
      providerLabel: PROVIDER_LABEL,
      firstName: session.firstName?.trim() || creds.school.name,
      lastName: session.lastName?.trim() || "",
      schoolName: formatSchoolName(session.school?.name || creds.school.name) || "Établissement Skolengo",
      className: session.className ?? "",
    },
    periods,
    currentPeriodId: pickCurrentPeriodId(periods),
    weekStart: weekKey(weekStartDate),
    timetable,
    homework,
    news,
    attendance,
    fetchedAt: now.toISOString(),
  };

  return { data, token };
}

export async function fetchSkolengoWeek(
  sid: string,
  creds: SkolengoCreds,
  weekStart: string,
): Promise<{ week: WeekData; token: string }> {
  const { session, token } = await openSkolengoSession(sid, creds);
  const { start, end } = getWeekRange(weekStart);
  const [timetableResult, assignmentsResult] = await Promise.allSettled([
    withTimeout(session.GetTimetable(start, end), REQUEST_TIMEOUT, "Skolengo n'a pas répondu."),
    withTimeout(session.GetAssignments(start, end), REQUEST_TIMEOUT, "Skolengo n'a pas répondu."),
  ]);
  if (timetableResult.status === "rejected" && assignmentsResult.status === "rejected") {
    throw mapSkolengoError(timetableResult.reason, "data");
  }
  return {
    week: {
      weekStart: weekKey(start),
      timetable: timetableResult.status === "fulfilled" ? mapSkolengoCourses(timetableResult.value) : [],
      homework: assignmentsResult.status === "fulfilled" ? mapSkolengoAssignments(assignmentsResult.value) : [],
    },
    token,
  };
}

export async function setSkolengoHomeworkDone(
  sid: string,
  creds: SkolengoCreds,
  homeworkId: string,
  done: boolean,
  weekStart: string,
): Promise<{ token: string }> {
  const { session, token } = await openSkolengoSession(sid, creds);
  const { start, end } = getWeekRange(weekStart);
  try {
    const assignments = await withTimeout(
      session.GetAssignments(start, end),
      REQUEST_TIMEOUT,
      "Skolengo n'a pas répondu.",
    );
    const assignment = assignments.find((item) => String(item.id) === homeworkId);
    if (!assignment) {
      throw new ProviderError("homework_not_found", "Ce devoir est introuvable dans Skolengo.", 404);
    }
    await withTimeout(assignment.setCompletion(done), REQUEST_TIMEOUT, "Skolengo n'a pas répondu.");
    return { token };
  } catch (error) {
    throw mapSkolengoError(error, "data");
  }
}

export type { School as SkolengoSchoolClass };
