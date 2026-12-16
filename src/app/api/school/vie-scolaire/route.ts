import { NextResponse } from "next/server";
import { noStore } from "@/lib/api";
import { apiErrorResponse, finalizeSessionResponse, withApiSession } from "@/lib/api-session";
import { vieScolaireForSession } from "@/lib/providers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { data, session, newToken } = await withApiSession(async (current) => {
      const { data: vie, newToken: token } = await vieScolaireForSession(current);
      return { data: vie, newToken: token };
    });
    const response = NextResponse.json({ data });
    await finalizeSessionResponse(response, session, newToken);
    return noStore(response);
  } catch (error) {
    return apiErrorResponse(error);
  }
}
