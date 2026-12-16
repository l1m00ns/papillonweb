import { NextResponse } from "next/server";
import { errorResponse, noStore } from "@/lib/api";
import { ProviderError } from "@/lib/providers/errors";
import { forgetSessionRuntime, getLatestToken, withSessionLock } from "@/lib/runtime";
import {
  clearSessionCookies,
  getSessionToken,
  readSession,
  withSessionToken,
  writeSession,
  type StoredSession,
} from "@/lib/session";

/** Exécute une action authentifiée avec verrou par session et jeton rotatif. */
export async function withApiSession<T>(
  handler: (session: StoredSession) => Promise<{ data: T; newToken: string }>,
): Promise<{ data: T; session: StoredSession; newToken: string }> {
  const session = await readSession();
  if (!session) {
    throw new ProviderError("no_session", "Connectez-vous pour accéder à vos données scolaires.", 401);
  }
  const latest = getLatestToken(session.sid, getSessionToken(session));
  const current = withSessionToken(session, latest);
  try {
    const result = await withSessionLock(current.sid, () => handler(current));
    return { data: result.data, session: current, newToken: result.newToken };
  } catch (error) {
    if (error instanceof ProviderError && error.code === "session_expired") {
      forgetSessionRuntime(current.sid);
    }
    throw error;
  }
}

/** Réécrit le cookie si le jeton a tourné. */
export async function finalizeSessionResponse(response: NextResponse, session: StoredSession, newToken: string) {
  const updated = withSessionToken(session, newToken);
  if (updated !== session) await writeSession(response, updated);
  return response;
}

/** Convertit une erreur en réponse JSON et efface la session expirée. */
export async function apiErrorResponse(error: unknown) {
  const response = errorResponse(error) as NextResponse;
  if (error instanceof ProviderError && error.code === "session_expired") {
    const session = await readSession().catch(() => null);
    if (session) forgetSessionRuntime(session.sid);
    await clearSessionCookies(response);
  }
  return noStore(response);
}
