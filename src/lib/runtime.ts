import type { SecurityModal, SessionHandle } from "@blockshub/pawnote-lts";

/**
 * État serveur éphémère (non persistant) :
 * - les défis de double authentification en attente (TTL 10 min) ;
 * - le dernier jeton rotatif connu par session (Pronote / ÉcoleDirecte) ;
 * - un verrou par session pour éviter de consommer deux fois un jeton à usage unique.
 *
 * En déploiement multi-instances, les cookies chiffrés restent la source de vérité :
 * cet état ne fait qu'optimiser et sérialiser les appels dans une même instance.
 */

export interface PendingPronoteChallenge {
  kind: "pronote";
  mode: "pin" | "notification";
  session: SessionHandle;
  handle: SecurityModal;
  deviceUUID: string;
  username: string;
  url: string;
  attempts: number;
  expiresAt: number;
}

export interface PendingEDChallenge {
  kind: "ecoledirecte";
  username: string;
  password: string;
  deviceUUID: string;
  twoFaToken: string;
  question: string;
  propositions: string[];
  attempts: number;
  expiresAt: number;
}

export type PendingChallenge = PendingPronoteChallenge | PendingEDChallenge;

interface RuntimeState {
  challenges: Map<string, PendingChallenge>;
  latestTokens: Map<string, string>;
  locks: Map<string, Promise<void>>;
}

const globalForRuntime = globalThis as typeof globalThis & {
  __papillonWebRuntime?: RuntimeState;
};

function runtime(): RuntimeState {
  if (!globalForRuntime.__papillonWebRuntime) {
    globalForRuntime.__papillonWebRuntime = {
      challenges: new Map(),
      latestTokens: new Map(),
      locks: new Map(),
    };
  }
  return globalForRuntime.__papillonWebRuntime;
}

const CHALLENGE_TTL_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 5;

function cleanupChallenges() {
  const now = Date.now();
  for (const [id, challenge] of runtime().challenges) {
    if (challenge.expiresAt < now) runtime().challenges.delete(id);
  }
}

export type NewChallenge =
  | Omit<PendingPronoteChallenge, "attempts" | "expiresAt">
  | Omit<PendingEDChallenge, "attempts" | "expiresAt">;

export function createChallenge(challenge: NewChallenge): string {
  cleanupChallenges();
  const id = crypto.randomUUID();
  runtime().challenges.set(id, {
    ...challenge,
    attempts: 0,
    expiresAt: Date.now() + CHALLENGE_TTL_MS,
  } as PendingChallenge);
  return id;
}

export function getChallenge<T extends PendingChallenge["kind"]>(
  id: string,
  kind: T,
): Extract<PendingChallenge, { kind: T }> | null {
  cleanupChallenges();
  const challenge = runtime().challenges.get(id);
  if (!challenge || challenge.kind !== kind) return null;
  return challenge as Extract<PendingChallenge, { kind: T }>;
}

export function registerFailedAttempt(id: string): number {
  const challenge = runtime().challenges.get(id);
  if (!challenge) return MAX_ATTEMPTS;
  challenge.attempts += 1;
  if (challenge.attempts >= MAX_ATTEMPTS) {
    runtime().challenges.delete(id);
  }
  return challenge.attempts;
}

export function deleteChallenge(id: string): void {
  runtime().challenges.delete(id);
}

/* --------------------------------- Jetons --------------------------------- */

export function rememberLatestToken(sid: string, token: string): void {
  runtime().latestTokens.set(sid, token);
}

export function getLatestToken(sid: string, fallback: string): string {
  return runtime().latestTokens.get(sid) ?? fallback;
}

export function forgetSessionRuntime(sid: string): void {
  runtime().latestTokens.delete(sid);
}

/* --------------------------------- Verrou --------------------------------- */

export async function withSessionLock<T>(sid: string, task: () => Promise<T>): Promise<T> {
  const state = runtime();
  const previous = state.locks.get(sid) ?? Promise.resolve();
  let release!: () => void;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  const queued = previous.then(() => current);
  state.locks.set(sid, queued);
  await previous;
  try {
    return await task();
  } finally {
    release();
    if (state.locks.get(sid) === queued) {
      state.locks.delete(sid);
    }
  }
}
