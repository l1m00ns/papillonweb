import { NextResponse } from "next/server";
import { parseISO } from "date-fns";
import { z } from "zod";
import { assertTrustedOrigin, errorResponse, noStore, parseBody } from "@/lib/api";
import { ProviderError } from "@/lib/providers/errors";
import { toggleHomeworkForSession } from "@/lib/providers";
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

const schema = z.object({
  id: z.string().trim().min(1),
  done: z.boolean(),
  weekStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export async function POST(request: Request) {
  try {
    assertTrustedOrigin(request);
    const body = await parseBody(request, schema);
    const parsedWeek = parseISO(body.weekStart);
    if (Number.isNaN(parsedWeek.getTime())) {
      throw new ProviderError("invalid_week", "La date de semaine demandée est invalide.", 400);
    }
    const weekStart = weekKey(parsedWeek);

    const session = await readSession();
    if (!session) {
      throw new ProviderError("no_session", "Connectez-vous pour modifier vos devoirs.", 401);
    }

    const { newToken } = await withSessionLock(session.sid, () =>
      toggleHomeworkForSession(session, body.id, body.done, weekStart),
    );
    const response = NextResponse.json({ status: "ok" });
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
