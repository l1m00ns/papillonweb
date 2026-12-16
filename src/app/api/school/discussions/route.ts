import { NextResponse } from "next/server";
import { z } from "zod";
import { assertTrustedOrigin, noStore, parseBody } from "@/lib/api";
import { apiErrorResponse, finalizeSessionResponse, withApiSession } from "@/lib/api-session";
import { discussionsForSession, sendDiscussionForSession } from "@/lib/providers";
import { ProviderError } from "@/lib/providers/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const id = url.searchParams.get("id")?.trim() || undefined;
    const { data, session, newToken } = await withApiSession(async (current) => {
      const { items, detail, newToken: token } = await discussionsForSession(current, id);
      return { data: { items, detail }, newToken: token };
    });
    if (id && !data.detail) {
      throw new ProviderError("not_found", "Cette discussion est introuvable.", 404);
    }
    const response = NextResponse.json(id ? { detail: data.detail } : { items: data.items ?? [] });
    await finalizeSessionResponse(response, session, newToken);
    return noStore(response);
  } catch (error) {
    return apiErrorResponse(error);
  }
}

const sendSchema = z.object({
  discussionId: z.string().trim().min(1),
  content: z.string().trim().min(1).max(8000),
  includeParentsAndStudents: z.boolean().optional(),
});

export async function POST(request: Request) {
  try {
    assertTrustedOrigin(request);
    const body = await parseBody(request, sendSchema);
    const { data, session, newToken } = await withApiSession(async (current) => {
      const { newToken: token } = await sendDiscussionForSession(current, body);
      return { data: { status: "ok" }, newToken: token };
    });
    const response = NextResponse.json(data);
    await finalizeSessionResponse(response, session, newToken);
    return noStore(response);
  } catch (error) {
    return apiErrorResponse(error);
  }
}
