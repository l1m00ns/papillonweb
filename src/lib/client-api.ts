export class ClientApiError extends Error {
  code: string;
  status: number;

  constructor(message: string, code = "unknown_error", status = 0) {
    super(message);
    this.name = "ClientApiError";
    this.code = code;
    this.status = status;
  }
}

async function parseResponse<T>(response: Response): Promise<T> {
  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    // Réponse vide ou non JSON.
  }
  if (!response.ok) {
    const payload = data as { error?: { code?: string; message?: string } } | null;
    throw new ClientApiError(
      payload?.error?.message ?? "Une erreur est survenue. Réessaie dans un instant.",
      payload?.error?.code ?? "unknown_error",
      response.status,
    );
  }
  return data as T;
}

/** Requête POST JSON avec gestion d'erreur normalisée. */
export async function postJson<T>(url: string, body: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      credentials: "same-origin",
      cache: "no-store",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new ClientApiError("Connexion impossible. Vérifie ton réseau puis réessaie.", "network_error", 0);
  }
  return parseResponse<T>(response);
}

/** Requête GET JSON avec gestion d'erreur normalisée. */
export async function getJson<T>(url: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, { credentials: "same-origin", cache: "no-store" });
  } catch {
    throw new ClientApiError("Connexion impossible. Vérifie ton réseau puis réessaie.", "network_error", 0);
  }
  return parseResponse<T>(response);
}
