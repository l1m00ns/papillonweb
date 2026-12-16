import { NextResponse } from "next/server";
import { z } from "zod";
import { assertTrustedOrigin, errorResponse, noStore, parseBody } from "@/lib/api";
import { startPronoteEntLogin } from "@/lib/providers/pronote";
import { writeSession, type StoredSession } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  url: z.string().trim().min(1),
  username: z.string().trim().min(1),
  password: z.string().min(1),
});

export async function POST(request: Request) {
  try {
    assertTrustedOrigin(request);
    const body = await parseBody(request, schema);
    const result = await startPronoteEntLogin(body);

    if (result.kind === "challenge") {
      return noStore(NextResponse.json({ status: "challenge", challenge: result.challenge }));
    }

    const session: StoredSession = {
      v: 1,
      sid: crypto.randomUUID(),
      provider: "pronote",
      account: result.account,
      creds: result.creds,
      createdAt: new Date().toISOString(),
    };
    const response = NextResponse.json({ status: "ok", account: result.account });
    await writeSession(response, session);
    return noStore(response);
  } catch (error) {
    return errorResponse(error);
  }
}
