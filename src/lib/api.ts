import { NextResponse } from "next/server";
import { ZodError, type ZodType } from "zod";
import { ProviderError } from "@/lib/providers/errors";
import type { ApiError } from "@/lib/types";

/** Convertit une erreur quelconque en réponse JSON normalisée. */
export function errorResponse(error: unknown): NextResponse<ApiError> {
  if (error instanceof ProviderError) {
    return NextResponse.json({ error: { code: error.code, message: error.message } }, { status: error.status });
  }
  if (error instanceof ZodError) {
    return NextResponse.json(
      { error: { code: "invalid_request", message: "Les informations envoyées sont incomplètes ou invalides." } },
      { status: 400 },
    );
  }
  console.error("[api] erreur inattendue:", error);
  return NextResponse.json(
    { error: { code: "internal_error", message: "Une erreur inattendue est survenue. Réessayez dans un instant." } },
    { status: 500 },
  );
}

/** Lit et valide le corps JSON d'une requête. */
export async function parseBody<T>(request: Request, schema: ZodType<T>): Promise<T> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    throw new ProviderError("invalid_request", "Le corps de la requête est invalide.", 400);
  }
  const result = schema.safeParse(raw);
  if (!result.success) {
    throw new ProviderError("invalid_request", "Les informations envoyées sont incomplètes ou invalides.", 400);
  }
  return result.data;
}

/** Refuse les requêtes POST provenant d'une autre origine (protection CSRF complémentaire). */
export function assertTrustedOrigin(request: Request): void {
  const origin = request.headers.get("origin");
  if (!origin) return;
  const host = request.headers.get("host");
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    throw new ProviderError("invalid_origin", "Origine de la requête non autorisée.", 403);
  }
  if (host && originHost !== host) {
    throw new ProviderError("invalid_origin", "Origine de la requête non autorisée.", 403);
  }
}

/** En-têtes communs des réponses API contenant des données personnelles. */
export function noStore(response: NextResponse): NextResponse {
  response.headers.set("Cache-Control", "no-store, max-age=0");
  return response;
}
