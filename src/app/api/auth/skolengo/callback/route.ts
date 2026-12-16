import { NextResponse } from "next/server";
import { z } from "zod";
import { assertTrustedOrigin, errorResponse, noStore, parseBody } from "@/lib/api";
import { ProviderError } from "@/lib/providers/errors";
import { exchangeSkolengoCode } from "@/lib/providers/skolengo";
import { clearOidcState, readOidcState, writeSession, type StoredSession } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({ callback: z.string().trim().min(1) });

/** Extrait `code` et `state` d'une URL collée (skoapp-prod://…, https://…, ?code=… ou code=…). */
function extractCallbackParams(raw: string): { code: string; state: string } | null {
  const value = raw.trim();
  if (!value) return null;

  let search = "";
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(value)) {
    try {
      const url = new URL(value);
      search = url.search;
      if (!search && url.hash.includes("?")) search = url.hash.slice(url.hash.indexOf("?"));
    } catch {
      const queryIndex = value.indexOf("?");
      search = queryIndex >= 0 ? value.slice(queryIndex) : "";
    }
  } else if (value.startsWith("?")) {
    search = value;
  } else if (value.includes("code=")) {
    search = `?${value.slice(value.indexOf("code="))}`;
  } else {
    search = `?${value}`;
  }

  search = search.replace(/#.*$/, "");
  const params = new URLSearchParams(search);
  const code = params.get("code")?.trim() ?? "";
  const state = params.get("state")?.trim() ?? "";
  if (!code || !state) return null;
  return { code, state };
}

export async function POST(request: Request) {
  try {
    assertTrustedOrigin(request);
    const { callback } = await parseBody(request, schema);
    const params = extractCallbackParams(callback);
    if (!params) {
      throw new ProviderError(
        "invalid_callback",
        "L'URL collée ne contient pas de code d'autorisation Skolengo valide (code et state sont requis).",
        400,
      );
    }

    const oidc = await readOidcState();
    if (!oidc) {
      throw new ProviderError(
        "oidc_expired",
        "La demande de connexion Skolengo a expiré ou a déjà été utilisée. Recommencez la connexion.",
        410,
      );
    }

    const result = await exchangeSkolengoCode({ code: params.code, state: params.state, oidc });
    const session: StoredSession = {
      v: 1,
      sid: crypto.randomUUID(),
      provider: "skolengo",
      account: result.account,
      creds: result.creds,
      createdAt: new Date().toISOString(),
    };

    const response = NextResponse.json({ status: "ok", account: result.account });
    await writeSession(response, session);
    await clearOidcState(response);
    return noStore(response);
  } catch (error) {
    return errorResponse(error);
  }
}
