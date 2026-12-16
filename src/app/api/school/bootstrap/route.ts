import { NextResponse } from "next/server";
import { errorResponse, noStore } from "@/lib/api";
import { ProviderError } from "@/lib/providers/errors";
import { bootstrapForSession } from "@/lib/providers";
import {
  clearSessionCookies,
  readSession,
  withSessionToken,
  writeSession,
} from "@/lib/session";
import { forgetSessionRuntime, withSessionLock } from "@/lib/runtime";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await readSession();
    if (!session) {
      throw new ProviderError("no_session", "Connectez-vous pour accéder à vos données scolaires.", 401);
    }
    const { data, newToken } = await withSessionLock(session.sid, () => bootstrapForSession(session));
    const response = NextResponse.json({ data });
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

