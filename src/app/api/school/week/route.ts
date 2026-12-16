import { NextResponse } from "next/server";
import { parseISO } from "date-fns";
import { errorResponse, noStore } from "@/lib/api";
import { ProviderError } from "@/lib/providers/errors";
import { weekForSession } from "@/lib/providers";
import {
  clearSessionCookies,
  readSession,
  withSessionToken,
  writeSession,
} from "@/lib/session";
import { forgetSessionRuntime, withSessionLock } from "@/lib/runtime";
import { weekKey } from "@/lib/utils";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const rawWeekStart = url.searchParams.get("weekStart") ?? "";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(rawWeekStart)) {
      throw new ProviderError("invalid_week", "La date de semaine demandée est invalide.", 400);
    }
    const parsed = parseISO(rawWeekStart);
    if (Number.isNaN(parsed.getTime())) {
      throw new ProviderError("invalid_week", "La date de semaine demandée est invalide.", 400);
    }
    const weekStart = weekKey(parsed);

    const session = await readSession();
    if (!session) {
      throw new ProviderError("no_session", "Connectez-vous pour accéder à vos données scolaires.", 401);
    }

    const { week, newToken } = await withSessionLock(session.sid, () => weekForSession(session, weekStart));
    const response = NextResponse.json({ week });
    const updated = withSessionToken(session, newToken);
    if (updated !== session) await writeSession(response, updated);
    return noStore(response);
  } catch (error) {
    const response = errorResponse(error) as NextResponse;
    if (error instanceof ProviderError && error.code === "session_expired") {
      const session = await readSession().catch(() => null);
      if (session) forgetSessionRuntime(session.sid);
      await clearSessionCookies(response);
    }
    return noStore(response);
  }
}
