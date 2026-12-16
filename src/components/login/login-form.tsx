"use client";

import { useState, type FormEvent } from "react";
import {
  ChevronDown,
  Eye,
  EyeOff,
  Globe,
  Info,
  Lock,
  MapPin,
  Search,
  User,
} from "@getpapillon/papicons";
import { Button } from "@/components/ui/button";
import { ClientApiError, postJson } from "@/lib/client-api";
import type { AuthChallenge, PronoteSchool } from "@/lib/types";
import {
  BackButton,
  INPUT_BASE,
  INPUT_WRAPPER,
  LoginErrorAlert,
  SecurityNote,
  ServiceHeading,
  type RealService,
} from "@/components/login/login-ui";
import { cn } from "@/lib/utils";

interface AuthResponse {
  status: "ok" | "challenge";
  challenge?: AuthChallenge;
}

interface LoginFormProps {
  service: Exclude<RealService, "skolengo">;
  onBack: () => void;
  onChallenge: (challenge: AuthChallenge) => void;
  onSuccess: () => void;
}

export function LoginForm({ service, onBack, onChallenge, onSuccess }: LoginFormProps) {
  const [url, setUrl] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isPronote = service === "pronote";

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (loading) return;
    setError(null);
    if (isPronote && !url.trim()) {
      setError("Renseigne l'URL PRONOTE de ton établissement.");
      return;
    }
    if (!username.trim() || !password) {
      setError("Renseigne ton identifiant et ton mot de passe.");
      return;
    }
    setLoading(true);
    try {
      const payload = isPronote
        ? { url: url.trim(), username: username.trim(), password }
        : { username: username.trim(), password };
      const response = await postJson<AuthResponse>(
        isPronote ? "/api/auth/pronote/login" : "/api/auth/ecoledirecte/login",
        payload,
      );
      if (response.status === "challenge" && response.challenge) {
        onChallenge(response.challenge);
        return;
      }
      onSuccess();
    } catch (caught) {
      if (caught instanceof ClientApiError) setError(caught.message);
      else setError("Une erreur inattendue est survenue. Réessaie dans un instant.");
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <BackButton label="Changer de service" onClick={onBack} />

      <ServiceHeading
        service={service}
        title={isPronote ? "Connexion à PRONOTE" : "Connexion à ÉcoleDirecte"}
        subtitle={
          isPronote
            ? "Entre l'URL de ton établissement et tes identifiants d'élève."
            : "Entre tes identifiants d'élève ÉcoleDirecte."
        }
      />

      <SecurityNote>
        {isPronote
          ? "Tes identifiants servent uniquement à ouvrir ta session PRONOTE. Ils ne sont jamais enregistrés."
          : "Tes identifiants servent uniquement à ouvrir ta session ÉcoleDirecte. Ils ne sont jamais enregistrés."}
      </SecurityNote>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        {isPronote && (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="pronote-url" className="px-1 text-[0.82rem] font-medium text-foreground">
              URL de l&apos;établissement
            </label>
            <div className={INPUT_WRAPPER}>
              <Globe aria-hidden className="pointer-events-none absolute left-4 size-4.5 text-muted" />
              <input
                id="pronote-url"
                name="url"
                type="url"
                inputMode="url"
                autoComplete="url"
                spellCheck={false}
                placeholder="https://0123456X.index-education.net/pronote"
                value={url}
                onChange={(event) => {
                  setUrl(event.target.value);
                  if (error) setError(null);
                }}
                className={cn(INPUT_BASE, "pl-11")}
                disabled={loading}
              />
            </div>
            <PronoteUrlHelper
              disabled={loading}
              onSelect={(selectedUrl) => {
                setUrl(selectedUrl);
                if (error) setError(null);
              }}
            />
          </div>
        )}

        <div className="flex flex-col gap-1.5">
          <label htmlFor="login-username" className="px-1 text-[0.82rem] font-medium text-foreground">
            {isPronote ? "Identifiant PRONOTE" : "Identifiant ÉcoleDirecte"}
          </label>
          <div className={INPUT_WRAPPER}>
            <User aria-hidden className="pointer-events-none absolute left-4 size-4.5 text-muted" />
            <input
              id="login-username"
              name="username"
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              placeholder={isPronote ? "Ex. l.martin42" : "Ton identifiant"}
              value={username}
              onChange={(event) => {
                setUsername(event.target.value);
                if (error) setError(null);
              }}
              className={cn(INPUT_BASE, "pl-11")}
              disabled={loading}
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="login-password" className="px-1 text-[0.82rem] font-medium text-foreground">
            Mot de passe
          </label>
          <div className={INPUT_WRAPPER}>
            <Lock aria-hidden className="pointer-events-none absolute left-4 size-4.5 text-muted" />
            <input
              id="login-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Ton mot de passe"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                if (error) setError(null);
              }}
              className={cn(INPUT_BASE, "pr-12 pl-11")}
              disabled={loading}
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
              className="absolute right-2.5 grid size-8 place-items-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-foreground"
            >
              {showPassword ? <EyeOff aria-hidden className="size-4.5" /> : <Eye aria-hidden className="size-4.5" />}
            </button>
          </div>
        </div>

        <LoginErrorAlert message={error} />

        <Button type="submit" size="lg" loading={loading} className="mt-1 w-full">
          {loading ? `Connexion à ${isPronote ? "PRONOTE" : "ÉcoleDirecte"}…` : "Se connecter"}
        </Button>
      </form>

      <div className="flex items-start gap-2.5 rounded-2xl border border-border bg-surface-2/60 px-3.5 py-3 text-[0.8rem]/relaxed text-muted">
        <Info aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" />
        <span>
          {isPronote
            ? "Si ton compte est protégé, PRONOTE te demandera un code PIN ou une validation dans l'application après cette étape."
            : "Si ton compte est protégé, ÉcoleDirecte te posera une question de sécurité juste après cette étape."}
        </span>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                        Aide : trouver une URL Pronote                      */
/* -------------------------------------------------------------------------- */

function formatDistance(meters?: number): string | null {
  if (meters === undefined || !Number.isFinite(meters)) return null;
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1).replace(".", ",")} km`;
}

function PronoteUrlHelper({ disabled, onSelect }: { disabled: boolean; onSelect: (url: string) => void }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PronoteSchool[]>([]);
  const [busy, setBusy] = useState(false);
  const [geoBusy, setGeoBusy] = useState(false);
  const [searched, setSearched] = useState(false);
  const [helperError, setHelperError] = useState<string | null>(null);

  async function search(body: { query?: string; latitude?: number; longitude?: number }) {
    setBusy(true);
    setHelperError(null);
    setSearched(false);
    try {
      const response = await postJson<{ schools: PronoteSchool[] }>("/api/pronote/search", body);
      setResults(response.schools);
      setSearched(true);
    } catch (caught) {
      setResults([]);
      setSearched(false);
      setHelperError(caught instanceof Error ? caught.message : "La recherche a échoué. Réessaie dans un instant.");
    } finally {
      setBusy(false);
    }
  }

  function handleTextSearch() {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setHelperError("Saisis le nom de ta ville, un code postal ou l'URL Pronote.");
      return;
    }
    void search({ query: trimmed });
  }

  function useMyLocation() {
    setHelperError(null);
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setHelperError("La géolocalisation n'est pas disponible dans ce navigateur.");
      return;
    }
    setGeoBusy(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        void search({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        }).finally(() => setGeoBusy(false));
      },
      () => {
        setGeoBusy(false);
        setHelperError("Impossible d'obtenir ta position. Autorise la géolocalisation ou saisis ta ville.");
      },
      { timeout: 9000, maximumAge: 300000 },
    );
  }

  const loading = busy || geoBusy;

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="inline-flex items-center gap-1.5 rounded-full py-0.5 text-[0.82rem] font-medium text-primary transition-colors hover:text-primary-ink"
      >
        <Search aria-hidden className="size-3.5" />
        Je ne connais pas l&apos;URL de mon établissement
        <ChevronDown aria-hidden className={cn("size-3.5 transition-transform", open && "rotate-180")} />
      </button>

      {open && (
        <div className="mt-2.5 flex flex-col gap-3 rounded-2xl border border-border bg-surface-2/60 p-3.5">
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className={cn(INPUT_WRAPPER, "flex-1 bg-surface")}>
              <Search aria-hidden className="pointer-events-none absolute left-3.5 size-4 text-muted" />
              <input
                type="text"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    handleTextSearch();
                  }
                }}
                placeholder="Ville, code postal ou URL Pronote"
                className={cn(INPUT_BASE, "h-10 pl-10 text-sm")}
                disabled={disabled || loading}
                aria-label="Rechercher un établissement PRONOTE"
              />
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="h-10 shrink-0"
              loading={busy}
              disabled={disabled || loading}
              onClick={handleTextSearch}
            >
              Rechercher
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={useMyLocation}
              disabled={disabled || loading}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1.5 text-[0.78rem] font-medium transition-colors hover:bg-surface-2 disabled:opacity-55"
            >
              {geoBusy ? (
                <span className="size-3.5 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
              ) : (
                <MapPin aria-hidden className="size-3.5 text-primary" />
              )}
              Utiliser ma position
            </button>
            <span className="text-[0.72rem] text-muted">ou saisis directement l&apos;adresse fournie par ton lycée.</span>
          </div>

          {helperError && (
            <p role="alert" className="text-[0.8rem]/relaxed text-rose-600 dark:text-rose-300">
              {helperError}
            </p>
          )}

          {results.length > 0 && (
            <ul className="flex max-h-56 flex-col gap-1.5 overflow-y-auto pr-0.5">
              {results.map((school) => (
                <li key={school.url}>
                  <button
                    type="button"
                    onClick={() => {
                      onSelect(school.url);
                      setOpen(false);
                    }}
                    className="flex w-full items-center gap-3 rounded-xl border border-border bg-surface px-3 py-2.5 text-left transition-colors hover:border-primary/40 hover:bg-primary-soft/50"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[0.84rem] font-medium">{school.name}</span>
                      <span className="mt-0.5 block truncate text-[0.72rem] text-muted">{school.url}</span>
                    </span>
                    {formatDistance(school.distance) && (
                      <span className="shrink-0 rounded-full bg-surface-2 px-2 py-0.5 text-[0.68rem] font-medium text-muted">
                        {formatDistance(school.distance)}
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}

          {searched && results.length === 0 && !helperError && (
            <p className="text-[0.8rem]/relaxed text-muted">
              Aucun établissement trouvé. Essaie avec le nom de la ville, un code postal ou l&apos;URL Pronote complète.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
