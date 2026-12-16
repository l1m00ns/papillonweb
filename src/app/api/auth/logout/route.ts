import { NextResponse } from "next/server";
import { assertTrustedOrigin, errorResponse, noStore } from "@/lib/api";
import { clearSessionCookies, readSession } from "@/lib/session";
import { forgetSessionRuntime } from "@/lib/runtime";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    assertTrustedOrigin(request);
    const session = await readSession().catch(() => null);
    if (session) forgetSessionRuntime(session.sid);
    const response = NextResponse.json({ status: "ok" });
    await clearSessionCookies(response);
    return noStore(response);
  } catch (error) {
    return errorResponse(error);
  }
}
