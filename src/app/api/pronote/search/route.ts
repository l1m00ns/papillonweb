import { NextResponse } from "next/server";
import { z } from "zod";
import { geolocation as pronoteGeolocation } from "@blockshub/pawnote-lts";
import { assertTrustedOrigin, errorResponse, noStore, parseBody } from "@/lib/api";
import { ProviderError, withTimeout } from "@/lib/providers/errors";
import { checkPronoteUrl } from "@/lib/providers/pronote";
import { formatSchoolName, normalizePronoteUrl } from "@/lib/utils";
import type { PronoteSchool } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  query: z.string().trim().max(160).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
});

function looksLikeUrl(value: string): boolean {
  return /^https?:\/\//i.test(value) || /^[\w-]+(\.[\w-]+)+(\/\S*)?$/i.test(value);
}

async function geocodeFrenchCity(query: string): Promise<{ latitude: number; longitude: number } | null> {
  try {
    const response = await fetch(
      `https://api-adresse.data.gouv.fr/search/?q=${encodeURIComponent(query)}&limit=1&type=municipality`,
      { signal: AbortSignal.timeout(6000), headers: { Accept: "application/json" } },
    );
    if (!response.ok) return null;
    const payload = (await response.json()) as {
      features?: Array<{ geometry?: { coordinates?: [number, number] } }>;
    };
    const coordinates = payload.features?.[0]?.geometry?.coordinates;
    if (!coordinates || coordinates.length < 2) return null;
    return { latitude: coordinates[1], longitude: coordinates[0] };
  } catch {
    return null;
  }
}

async function searchNearby(position: { latitude: number; longitude: number }): Promise<PronoteSchool[]> {
  try {
    const instances = await withTimeout(
      pronoteGeolocation(position),
      12_000,
      "La recherche d'établissements PRONOTE met trop de temps à répondre.",
    );
    return (instances ?? []).slice(0, 15).map((instance) => ({
      name: formatSchoolName(instance.name || "Établissement PRONOTE"),
      url: normalizePronoteUrl(instance.url),
      distance: instance.distance,
      postalCode: instance.postalCode,
    }));
  } catch (error) {
    if (error instanceof ProviderError) throw error;
    console.error("[pronote/search] géolocalisation:", error);
    throw new ProviderError(
      "search_unavailable",
      "La recherche d'établissements PRONOTE est momentanément indisponible. Vous pouvez saisir l'URL Pronote directement.",
      502,
    );
  }
}

export async function POST(request: Request) {
  try {
    assertTrustedOrigin(request);
    const body = await parseBody(request, schema);

    // 1. Recherche à partir de la position du navigateur.
    if (typeof body.latitude === "number" && typeof body.longitude === "number") {
      const schools = await searchNearby({ latitude: body.latitude, longitude: body.longitude });
      return noStore(NextResponse.json({ schools }));
    }

    const query = body.query?.trim() ?? "";
    if (!query) {
      return noStore(NextResponse.json({ schools: [] satisfies PronoteSchool[] }));
    }

    // 2. URL ou nom de domaine saisi directement.
    if (looksLikeUrl(query)) {
      const url = normalizePronoteUrl(query);
      let parsed: URL;
      try {
        parsed = new URL(url);
      } catch {
        throw new ProviderError("invalid_url", "L'URL Pronote saisie est invalide.", 400);
      }
      if (!parsed.hostname.includes(".") && parsed.hostname !== "localhost") {
        throw new ProviderError("invalid_url", "L'URL Pronote saisie est invalide.", 400);
      }
      const reachable = await checkPronoteUrl(url);
      if (!reachable) {
        throw new ProviderError(
          "unreachable",
          "Aucun serveur PRONOTE n'a répondu à cette adresse. Vérifiez l'URL de votre établissement.",
          502,
        );
      }
      return noStore(
        NextResponse.json({
          schools: [{ name: "Espace PRONOTE", url }] satisfies PronoteSchool[],
        }),
      );
    }

    // 3. Nom de ville ou code postal → coordonnées (API Adresse) → instances PRONOTE proches.
    const coordinates = await geocodeFrenchCity(query);
    if (!coordinates) {
      return noStore(NextResponse.json({ schools: [] satisfies PronoteSchool[] }));
    }
    const schools = await searchNearby(coordinates);
    return noStore(NextResponse.json({ schools }));
  } catch (error) {
    return errorResponse(error);
  }
}
