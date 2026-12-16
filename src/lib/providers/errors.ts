/** Erreur métier normalisée renvoyée par les adaptateurs fournisseurs. */
export class ProviderError extends Error {
  code: string;
  status: number;

  constructor(code: string, message: string, status = 400) {
    super(message);
    this.name = "ProviderError";
    this.code = code;
    this.status = status;
  }
}

/** Ajoute une limite de temps à une promesse (les bibliothèques n'ont pas d'AbortSignal). */
export async function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new ProviderError("timeout", message, 504)), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export function sessionExpiredError(providerLabel: string): ProviderError {
  return new ProviderError(
    "session_expired",
    `Votre session ${providerLabel} a expiré. Reconnectez-vous pour continuer.`,
    401,
  );
}
