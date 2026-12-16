import { NextResponse } from "next/server";
import { parseISO } from "date-fns";
import { assertTrustedOrigin, noStore } from "@/lib/api";
import { apiErrorResponse, finalizeSessionResponse, withApiSession } from "@/lib/api-session";
import { lockerForSession, uploadLockerForSession } from "@/lib/providers";
import { ProviderError } from "@/lib/providers/errors";
import { weekKey } from "@/lib/utils";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function parseWeek(raw: string | null): string {
  if (!raw) return weekKey();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) throw new ProviderError("invalid_week", "La date de semaine demandée est invalide.", 400);
  const parsed = parseISO(raw);
  if (Number.isNaN(parsed.getTime())) throw new ProviderError("invalid_week", "La date de semaine demandée est invalide.", 400);
  return weekKey(parsed);
}

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const weekStart = parseWeek(url.searchParams.get("weekStart"));
    const { data, session, newToken } = await withApiSession(async (current) => {
      const { assignments, newToken: token } = await lockerForSession(current, weekStart);
      return { data: assignments, newToken: token };
    });
    const response = NextResponse.json({ assignments: data, weekStart });
    await finalizeSessionResponse(response, session, newToken);
    return noStore(response);
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    assertTrustedOrigin(request);
    const form = await request.formData();
    const assignmentId = String(form.get("assignmentId") ?? "").trim();
    const file = form.get("file");
    if (!assignmentId) throw new ProviderError("invalid_request", "Devoir manquant pour le dépôt de fichier.", 400);
    if (!(file instanceof Blob) || file.size === 0) {
      throw new ProviderError("invalid_file", "Choisis un fichier valide à déposer dans le casier numérique.", 400);
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      throw new ProviderError("file_too_large", "Le fichier dépasse la limite de 15 Mo.", 413);
    }
    const originalName =
      (file as File).name || String(form.get("fileName") ?? "").trim() || "document.pdf";

    const { data, session, newToken } = await withApiSession(async (current) => {
      const { newToken: token } = await uploadLockerForSession(current, assignmentId, file, originalName);
      return { data: { status: "ok", fileName: originalName }, newToken: token };
    });
    const response = NextResponse.json(data);
    await finalizeSessionResponse(response, session, newToken);
    return noStore(response);
  } catch (error) {
    return apiErrorResponse(error);
  }
}
