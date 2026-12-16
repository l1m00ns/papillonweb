import { EncryptJWT, jwtDecrypt } from "jose";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import type { SkolengoSchool, StoredAccount } from "@/lib/types";

export type StoredSession =
  | {
      v: 1;
      sid: string;
      provider: "pronote";
      account: StoredAccount;
      creds: {
        url: string;
        token: string;
        username: string;
        kind: number;
        deviceUUID: string;
      };
      createdAt: string;
    }
  | {
      v: 1;
      sid: string;
      provider: "ecoledirecte";
      account: StoredAccount;
      creds: {
        username: string;
        token: string;
        deviceUUID: string;
        cn?: string;
        cv?: string;
      };
      createdAt: string;
    }
  | {
      v: 1;
      sid: string;
      provider: "skolengo";
      account: StoredAccount;
      creds: {
        refreshToken: string;
        wellKnown: string;
        tokenEndpoint: string;
        emsCode: string;
        school: SkolengoSchool;
      };
      createdAt: string;
    };

const SESSION_COOKIE_PREFIX = "papillon_s";
const OIDC_COOKIE = "papillon_oidc";
const CHUNK_SIZE = 3300;
const MAX_CHUNKS = 6;
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

let warnedAboutSecret = false;

function getSecret(): string {
  const fromEnv = process.env.PAPILLON_SESSION_SECRET?.trim();
  if (fromEnv && fromEnv.length >= 16) return fromEnv;
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "PAPILLON_SESSION_SECRET est manquant. Définissez une clé d'au moins 16 caractères (ex. openssl rand -base64 32).",
    );
  }
  if (!warnedAboutSecret) {
    warnedAboutSecret = true;
    console.warn(
      "[PapillonWeb] PAPILLON_SESSION_SECRET non défini : utilisation d'une clé de développement. Ne pas utiliser en production.",
    );
  }
  return "papillon-web-development-only-secret-key";
}

async function getKey(): Promise<Uint8Array> {
  const data = new TextEncoder().encode(`papillon-web-session:${getSecret()}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return new Uint8Array(digest);
}

export async function sealPayload<T extends object>(payload: T, ttlSeconds: number): Promise<string> {
  const key = await getKey();
  return new EncryptJWT(payload as Record<string, unknown>)
    .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + ttlSeconds)
    .encrypt(key);
}

export async function unsealPayload<T>(token: string): Promise<T | null> {
  try {
    const key = await getKey();
    const { payload } = await jwtDecrypt(token, key, { clockTolerance: 30 });
    return payload as unknown as T;
  } catch {
    return null;
  }
}

function baseCookieOptions(maxAge: number, httpOnly = true) {
  return {
    httpOnly,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  };
}

async function readCookie(name: string): Promise<string | undefined> {
  const store = await cookies();
  return store.get(name)?.value;
}

function writeCookie(response: NextResponse, name: string, value: string, maxAge: number) {
  response.cookies.set(name, value, baseCookieOptions(maxAge));
}

function deleteCookie(response: NextResponse, name: string) {
  response.cookies.set(name, "", { ...baseCookieOptions(0), expires: new Date(0) });
}

/* -------------------------------------------------------------------------- */
/*                               Session cookie                               */
/* -------------------------------------------------------------------------- */

export async function readSession(): Promise<StoredSession | null> {
  try {
    const chunks: string[] = [];
    for (let i = 0; i < MAX_CHUNKS; i += 1) {
      const chunk = await readCookie(`${SESSION_COOKIE_PREFIX}${i}`);
      if (!chunk) break;
      chunks.push(chunk);
    }
    if (chunks.length === 0) return null;
    const session = await unsealPayload<StoredSession>(chunks.join(""));
    if (!session || session.v !== 1) return null;
    return session;
  } catch {
    return null;
  }
}

/** Writes the encrypted session into (possibly chunked) HttpOnly cookies. */
export async function writeSession(response: NextResponse, session: StoredSession): Promise<void> {
  const sealed = await sealPayload(session, SESSION_TTL_SECONDS);
  const chunks = sealed.match(new RegExp(`.{1,${CHUNK_SIZE}}`, "g")) ?? [sealed];
  if (chunks.length > MAX_CHUNKS) {
    throw new Error("Session trop volumineuse pour être stockée dans un cookie.");
  }
  chunks.forEach((chunk, index) => writeCookie(response, `${SESSION_COOKIE_PREFIX}${index}`, chunk, SESSION_TTL_SECONDS));
  for (let i = chunks.length; i < MAX_CHUNKS; i += 1) {
    deleteCookie(response, `${SESSION_COOKIE_PREFIX}${i}`);
  }
}

export function getSessionToken(session: StoredSession): string {
  return session.provider === "skolengo" ? session.creds.refreshToken : session.creds.token;
}

export function withSessionToken(session: StoredSession, token: string): StoredSession {
  if (!token || token === getSessionToken(session)) return session;
  switch (session.provider) {
    case "pronote":
      return { ...session, creds: { ...session.creds, token } };
    case "ecoledirecte":
      return { ...session, creds: { ...session.creds, token } };
    case "skolengo":
      return { ...session, creds: { ...session.creds, refreshToken: token } };
  }
}

export async function clearSessionCookies(response: NextResponse): Promise<void> {
  for (let i = 0; i < MAX_CHUNKS; i += 1) deleteCookie(response, `${SESSION_COOKIE_PREFIX}${i}`);
  deleteCookie(response, OIDC_COOKIE);
}

/* -------------------------------------------------------------------------- */
/*                          OIDC Skolengo (court durée)                       */
/* -------------------------------------------------------------------------- */

export interface OidcPendingState {
  kind: "skolengo_oidc";
  school: SkolengoSchool;
  verifier: string;
  state: string;
  wellKnown: string;
  tokenEndpoint: string;
}

const OIDC_TTL_SECONDS = 15 * 60;

export async function writeOidcState(response: NextResponse, state: OidcPendingState): Promise<void> {
  const sealed = await sealPayload({ ...state, nonce: crypto.randomUUID() }, OIDC_TTL_SECONDS);
  writeCookie(response, OIDC_COOKIE, sealed, OIDC_TTL_SECONDS);
}

export async function readOidcState(): Promise<OidcPendingState | null> {
  const token = await readCookie(OIDC_COOKIE);
  if (!token) return null;
  const state = await unsealPayload<OidcPendingState>(token);
  return state?.kind === "skolengo_oidc" ? state : null;
}

export async function clearOidcState(response: NextResponse): Promise<void> {
  deleteCookie(response, OIDC_COOKIE);
}
