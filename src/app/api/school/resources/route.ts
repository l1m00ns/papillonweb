import { NextResponse } from "next/server";
import { parseISO } from "date-fns";
import { noStore } from "@/lib/api";
import { apiErrorResponse, finalizeSessionResponse, withApiSession } from "@/lib/api-session";
import { resourcesForSession } from "@/lib/providers";
import { ProviderError } from "@/lib/providers/errors";
import { weekKey } from "@/lib/utils";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const raw = url.searchParams.get("weekStart") ?? "";
    let weekStart = weekKey();
    if (raw) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) throw new ProviderError("invalid_week", "La date de semaine demandée est invalide.", 400);
      const parsed = parseISO(raw);
      if (Number.isNaN(parsed.getTime())) throw new ProviderError("invalid_week", "La date de semaine demandée est invalide.", 400);
      weekStart = weekKey(parsed);
    }
    const { data, session, newToken } = await withApiSession(async (current) => {
      const { resources, newToken: token } = await resourcesForSession(current, weekStart);
      return { data: resources, newToken: token };
    });
    const response = NextResponse.json({ resources: data, weekStart });
    await finalizeSessionResponse(response, session, newToken);
    return noStore(response);
  } catch (error) {
    return apiErrorResponse(error);
  }
}
