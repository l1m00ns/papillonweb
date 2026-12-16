import type {
  DiscussionDetail,
  DiscussionSummary,
  LockerAssignment,
  ResourceItem,
  SchoolData,
  VieScolaireData,
  WeekData,
} from "@/lib/types";
import { ProviderError } from "@/lib/providers/errors";
import {
  getSessionToken,
  withSessionToken,
  type StoredSession,
} from "@/lib/session";
import { getLatestToken } from "@/lib/runtime";
import {
  fetchPronoteBootstrap,
  fetchPronoteDiscussions,
  fetchPronoteLocker,
  fetchPronoteResources,
  fetchPronoteVieScolaire,
  fetchPronoteWeek,
  sendPronoteDiscussionMessage,
  setPronoteHomeworkDone,
  uploadPronoteLockerFile,
} from "@/lib/providers/pronote";
import {
  fetchEcoleDirecteBootstrap,
  fetchEcoleDirecteWeek,
  setEcoleDirecteHomeworkDone,
} from "@/lib/providers/ecoledirecte";
import {
  fetchSkolengoBootstrap,
  fetchSkolengoWeek,
  setSkolengoHomeworkDone,
} from "@/lib/providers/skolengo";

/** Remplace le jeton du cookie par le dernier jeton rotatif connu pour cette session. */
export function withLatestSessionToken(session: StoredSession): StoredSession {
  const token = getLatestToken(session.sid, getSessionToken(session));
  return withSessionToken(session, token);
}

export async function bootstrapForSession(
  session: StoredSession,
  weekStart?: string,
): Promise<{ data: SchoolData; newToken: string }> {
  const current = withLatestSessionToken(session);
  switch (current.provider) {
    case "pronote": {
      const { data, token } = await fetchPronoteBootstrap(current.sid, current.creds, weekStart);
      return { data, newToken: token };
    }
    case "ecoledirecte": {
      const { data, token } = await fetchEcoleDirecteBootstrap(current.sid, current.creds, weekStart);
      return { data, newToken: token };
    }
    case "skolengo": {
      const { data, token } = await fetchSkolengoBootstrap(current.sid, current.creds, weekStart);
      return { data, newToken: token };
    }
  }
}

export async function weekForSession(
  session: StoredSession,
  weekStart: string,
): Promise<{ week: WeekData; newToken: string }> {
  const current = withLatestSessionToken(session);
  switch (current.provider) {
    case "pronote": {
      const { week, token } = await fetchPronoteWeek(current.sid, current.creds, weekStart);
      return { week: { ...week, weekStart }, newToken: token };
    }
    case "ecoledirecte": {
      const { week, token } = await fetchEcoleDirecteWeek(current.sid, current.creds, weekStart);
      return { week: { ...week, weekStart }, newToken: token };
    }
    case "skolengo": {
      const { week, token } = await fetchSkolengoWeek(current.sid, current.creds, weekStart);
      return { week: { ...week, weekStart }, newToken: token };
    }
  }
}

export async function toggleHomeworkForSession(
  session: StoredSession,
  homeworkId: string,
  done: boolean,
  weekStart: string,
): Promise<{ newToken: string }> {
  const current = withLatestSessionToken(session);
  switch (current.provider) {
    case "pronote": {
      const { token } = await setPronoteHomeworkDone(current.sid, current.creds, homeworkId, done);
      return { newToken: token };
    }
    case "ecoledirecte": {
      const { token } = await setEcoleDirecteHomeworkDone(current.sid, current.creds, homeworkId, done);
      return { newToken: token };
    }
    case "skolengo": {
      const { token } = await setSkolengoHomeworkDone(current.sid, current.creds, homeworkId, done, weekStart);
      return { newToken: token };
    }
  }
}

/* -------------------------------------------------------------------------- */
/*                     Vie scolaire, messagerie, ressources                   */
/* -------------------------------------------------------------------------- */

const EMPTY_VIE_SCOLAIRE: VieScolaireData = {
  items: [],
  counts: { absences: 0, delays: 0, observations: 0, punishments: 0, precautions: 0, unjustified: 0 },
};

export async function vieScolaireForSession(
  session: StoredSession,
): Promise<{ data: VieScolaireData; newToken: string }> {
  const current = withLatestSessionToken(session);
  if (current.provider !== "pronote") {
    return { data: EMPTY_VIE_SCOLAIRE, newToken: getSessionToken(current) };
  }
  const { data, token } = await fetchPronoteVieScolaire(current.sid, current.creds);
  return { data, newToken: token };
}

export async function discussionsForSession(
  session: StoredSession,
  discussionId?: string,
): Promise<{ items?: DiscussionSummary[]; detail?: DiscussionDetail; newToken: string }> {
  const current = withLatestSessionToken(session);
  if (current.provider !== "pronote") {
    if (discussionId) throw new ProviderError("not_supported", "La messagerie n'est disponible que pour les comptes PRONOTE.", 422);
    return { items: [], newToken: getSessionToken(current) };
  }
  const { items, detail, token } = await fetchPronoteDiscussions(current.sid, current.creds, discussionId);
  return { items, detail, newToken: token };
}

export async function sendDiscussionForSession(
  session: StoredSession,
  input: { discussionId: string; content: string; includeParentsAndStudents?: boolean },
): Promise<{ newToken: string }> {
  const current = withLatestSessionToken(session);
  if (current.provider !== "pronote") {
    throw new ProviderError("not_supported", "L'envoi de messages n'est disponible que pour les comptes PRONOTE.", 422);
  }
  const { token } = await sendPronoteDiscussionMessage(current.sid, current.creds, input);
  return { newToken: token };
}

export async function resourcesForSession(
  session: StoredSession,
  weekStart: string,
): Promise<{ resources: ResourceItem[]; newToken: string }> {
  const current = withLatestSessionToken(session);
  if (current.provider !== "pronote") {
    return { resources: [], newToken: getSessionToken(current) };
  }
  const { resources, token } = await fetchPronoteResources(current.sid, current.creds, weekStart);
  return { resources, newToken: token };
}

export async function lockerForSession(
  session: StoredSession,
  weekStart: string,
): Promise<{ assignments: LockerAssignment[]; newToken: string }> {
  const current = withLatestSessionToken(session);
  if (current.provider !== "pronote") {
    return { assignments: [], newToken: getSessionToken(current) };
  }
  const { assignments, token } = await fetchPronoteLocker(current.sid, current.creds, weekStart);
  return { assignments, newToken: token };
}

export async function uploadLockerForSession(
  session: StoredSession,
  assignmentId: string,
  file: Blob,
  fileName: string,
): Promise<{ newToken: string }> {
  const current = withLatestSessionToken(session);
  if (current.provider !== "pronote") {
    throw new ProviderError("not_supported", "Le casier numérique n'est disponible que pour les comptes PRONOTE.", 422);
  }
  const { token } = await uploadPronoteLockerFile(current.sid, current.creds, assignmentId, file, fileName);
  return { newToken: token };
}
