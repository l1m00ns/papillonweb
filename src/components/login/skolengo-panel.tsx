"use client";

import { useEffect, useRef, useState, type FormEvent, type MouseEvent } from "react";
import {
  Check,
  ExternalLink,
  GraduationHat,
  Info,
  Lock,
  Search,
  Sparkles,
} from "@getpapillon/papicons";
import { Button } from "@/components/ui/button";
import { ClientApiError, postJson } from "@/lib/client-api";
import type { SkolengoSchool } from "@/lib/types";
import {
  BackButton,
  INPUT_BASE,
  INPUT_WRAPPER,
  LoginErrorAlert,
  SecurityNote,
  ServiceHeading,
} from "@/components/login/login-ui";
import { cn } from "@/lib/utils";

interface SkolengoPanelProps {
  onBack: () => void;
  onSuccess: () => void;
}

export function SkolengoPanel({ onBack, onSuccess }: SkolengoPanelProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SkolengoSchool[]>([]);
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [selected, setSelected] = useState<SkolengoSchool | null>(null);

  const [loginURL, setLoginURL] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [callbackUrl, setCallbackUrl] = useState("");
  const [finishing, setFinishing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const callbackRef = useRef<HTMLTextAreaElement>(null);

  // Recherche d'établissement avec debounce.
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setSearched(false);
      setSearching(false);
      setSearchError(null);
      return;
    }
    let cancelled = false;
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const response = await postJson<{ schools: SkolengoSchool[] }>("/api/skolengo/search", { query: trimmed });
        if (cancelled) return;
        setResults(response.schools);
        setSearched(true);
        setSearchError(null);
      } catch (caught) {
        if (cancelled) return;
        setResults([]);
        setSearched(false);
        setSearchError(caught instanceof Error ? caught.message : "La recherche a échoué.");
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 380);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  async function startAuthorization() {
    if (!selected || starting) return;
    setStarting(true);
    setError(null);
    try {
      const response = await postJson<{ loginURL: string }>("/api/auth/skolengo/start", { school: selected });
      setLoginURL(response.loginURL);
      // Ouvre la page sécurisée de l'ENT dans un nouvel onglet.
      window.open(response.loginURL, "_blank", "noopener,noreferrer");
      setTimeout(() => callbackRef.current?.focus(), 350);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Impossible de préparer la connexion Skolengo.");
    } finally {
      setStarting(false);
    }
  }

  async function finishConnection(event: FormEvent) {
    event.preventDefault();
    if (finishing) return;
    const value = callbackUrl.trim();
    if (!value) {
      setError("Colle l'URL de retour Skolengo complète pour finaliser la connexion.");
      return;
    }
    setFinishing(true);
    setError(null);
    try {
      await postJson<{ status: "ok" }>("/api/auth/skolengo/callback", { callback: value });
      onSuccess();
    } catch (caught) {
      setFinishing(false);
      if (caught instanceof ClientApiError) setError(caught.message);
      else setError("Une erreur inattendue est survenue. Réessaie dans un instant.");
    }
  }

  function resetFlow() {
    setLoginURL(null);
    setCallbackUrl("");
    setError(null);
  }

  const handleLinkClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (!loginURL) {
      event.preventDefault();
      return;
    }
    window.open(loginURL, "_blank", "noopener,noreferrer");
  };

  if (loginURL && selected) {
    return (
      <div className="flex flex-col gap-6">
        <BackButton label="Changer de service" onClick={onBack} />

        <ServiceHeading
          service="skolengo"
          title="Finalise la connexion Skolengo"
          subtitle={`${selected.name}${selected.location.city ? ` · ${selected.location.city}` : ""}`}
        />

        <SecurityNote>
          Le code d&apos;autorisation est échangé directement entre Skolengo et le serveur de PapillonWeb (PKCE). Ton
          mot de passe ENT n&apos;est jamais transmis à PapillonWeb.
        </SecurityNote>

        <ol className="flex flex-col gap-3">
          <Step number={1} title="Connecte-toi dans le nouvel onglet">
            Saisis tes identifiants Mon ENT sur la page Skolengo qui vient de s&apos;ouvrir. Si elle ne s&apos;est pas
            ouverte, utilise le bouton ci-dessous.
          </Step>
          <Step number={2} title="Copie l'adresse de retour">
            Une fois connecté, ton navigateur tente d&apos;ouvrir une adresse qui commence par{" "}
            <code className="rounded-md bg-surface-2 px-1.5 py-0.5 text-[0.78rem] text-foreground">skoapp-prod://</code>.
            Copie cette URL complète depuis la barre d&apos;adresse.
          </Step>
          <Step number={3} title="Colle-la ici pour terminer">
            PapillonWeb échange le code reçu contre ta session sécurisée et t&apos;emmène dans ton espace.
          </Step>
        </ol>

        <div className="flex flex-wrap gap-2.5">
          <a
            href={loginURL}
            target="_blank"
            rel="noreferrer noopener"
            onClick={handleLinkClick}
            className="inline-flex h-11 items-center gap-2 rounded-full border border-border bg-surface px-4 text-sm font-medium shadow-soft transition-colors hover:bg-surface-2"
          >
            <ExternalLink aria-hidden className="size-4.5 text-primary" />
            Rouvrir la page Skolengo
          </a>
          <button
            type="button"
            onClick={resetFlow}
            className="inline-flex h-11 items-center rounded-full px-4 text-sm font-medium text-muted transition-colors hover:bg-surface-2 hover:text-foreground"
          >
            Recommencer
          </button>
        </div>

        <form onSubmit={finishConnection} className="flex flex-col gap-3" noValidate>
          <label htmlFor="skolengo-callback" className="px-1 text-[0.82rem] font-medium">
            URL de retour Skolengo
          </label>
          <div className="relative">
            <textarea
              id="skolengo-callback"
              ref={callbackRef}
              value={callbackUrl}
              onChange={(event) => {
                setCallbackUrl(event.target.value);
                if (error) setError(null);
              }}
              placeholder="skoapp-prod://sign-in-callback?code=…&state=…"
              rows={3}
              spellCheck={false}
              disabled={finishing}
              className="w-full resize-none rounded-2xl border border-border bg-surface px-4 py-3 font-mono text-[0.8rem] leading-relaxed text-foreground outline-none transition-[border-color,box-shadow] placeholder:text-muted/55 focus:border-primary focus:shadow-[0_0_0_4px_color-mix(in_oklab,var(--primary)_14%,transparent)]"
            />
            <button
              type="button"
              onClick={async () => {
                try {
                  const text = await navigator.clipboard.readText();
                  if (text) {
                    setCallbackUrl(text.trim());
                    if (error) setError(null);
                  }
                } catch {
                  callbackRef.current?.focus();
                }
              }}
              className="absolute top-2.5 right-2.5 rounded-full border border-border bg-surface px-2.5 py-1 text-[0.7rem] font-medium text-muted transition-colors hover:bg-surface-2 hover:text-foreground"
            >
              Coller
            </button>
          </div>

          <LoginErrorAlert message={error} />

          <Button type="submit" size="lg" loading={finishing} className="w-full">
            Finaliser la connexion
          </Button>
        </form>

        <div className="flex items-start gap-2.5 rounded-2xl border border-border bg-surface-2/60 px-3.5 py-3 text-[0.8rem]/relaxed text-muted">
          <Info aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" />
          <span>
            Le défi de connexion est valable 15 minutes. En cas d&apos;expiration, clique sur « Recommencer » pour
            générer un nouveau lien.
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <BackButton label="Changer de service" onClick={onBack} />

      <ServiceHeading
        service="skolengo"
        title="Connexion à Skolengo"
        subtitle="Retrouve ton ENT (Mon bureau numérique, Mon collège, Mon lycée…)."
      />

      <SecurityNote>
        Skolengo utilise la connexion sécurisée de ton ENT. Tu vas ouvrir sa page dans un nouvel onglet, puis revenir
        ici avec l&apos;URL de retour.
      </SecurityNote>

      <div className="flex flex-col gap-2">
        <label htmlFor="skolengo-school" className="px-1 text-[0.82rem] font-medium">
          Ton établissement
        </label>
        <div className={INPUT_WRAPPER}>
          {searching ? (
            <span className="pointer-events-none absolute left-4 size-4.5 animate-spin rounded-full border-2 border-primary/25 border-t-primary" />
          ) : (
            <Search aria-hidden className="pointer-events-none absolute left-4 size-4.5 text-muted" />
          )}
          <input
            id="skolengo-school"
            type="text"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setSelected(null);
              if (error) setError(null);
            }}
            placeholder="Nom du lycée, ville ou code postal…"
            autoComplete="off"
            spellCheck={false}
            className={cn(INPUT_BASE, "pl-11")}
            aria-controls="skolengo-results"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setSelected(null);
              }}
              className="absolute right-3 rounded-full px-2 py-1 text-[0.72rem] font-medium text-muted hover:bg-surface-2 hover:text-foreground"
            >
              Effacer
            </button>
          )}
        </div>
        <p className="px-1 text-[0.75rem] text-muted">
          Tape au moins deux lettres : les établissements Skolengo correspondants apparaissent automatiquement.
        </p>
      </div>

      {searchError && <LoginErrorAlert message={searchError} />}

      {results.length > 0 && (
        <ul id="skolengo-results" className="flex max-h-[290px] flex-col gap-2 overflow-y-auto pr-0.5">
          {results.map((school) => {
            const isSelected = selected?.id === school.id;
            return (
              <li key={school.id}>
                <button
                  type="button"
                  onClick={() => {
                    setSelected(school);
                    if (error) setError(null);
                  }}
                  aria-pressed={isSelected}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-2xl border px-3.5 py-3 text-left transition-all duration-200",
                    isSelected
                      ? "border-primary bg-primary-soft shadow-soft"
                      : "border-border bg-surface hover:border-foreground/15 hover:bg-surface-2/60",
                  )}
                >
                  <span
                    className={cn(
                      "grid size-10 shrink-0 place-items-center rounded-xl",
                      isSelected ? "bg-primary text-on-primary" : "bg-surface-2 text-muted",
                    )}
                  >
                    {isSelected ? <Check aria-hidden className="size-4.5" /> : <GraduationHat aria-hidden className="size-5" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[0.9rem] leading-snug font-semibold">{school.name}</span>
                    <span className="mt-0.5 block truncate text-[0.77rem] text-muted">
                      {[school.location.city, school.location.zipCode].filter(Boolean).join(" · ") || "Skolengo"}
                      {school.emsCode ? ` · ${school.emsCode}` : ""}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {searched && results.length === 0 && !searchError && (
        <div className="rounded-2xl border border-dashed border-border bg-surface-2/40 px-4 py-5 text-center">
          <p className="text-sm font-medium">Aucun établissement trouvé</p>
          <p className="mt-1 text-[0.8rem] text-muted">
            Essaie avec le nom de la ville, un code postal ou le nom exact de ton ENT.
          </p>
        </div>
      )}

      {query.trim().length >= 2 && !searching && results.length === 0 && !searched && !searchError && (
        <div className="h-1" />
      )}

      <LoginErrorAlert message={error} />

      <Button
        type="button"
        size="lg"
        loading={starting}
        disabled={!selected}
        onClick={startAuthorization}
        className="w-full"
      >
        {starting ? "Préparation de la connexion…" : "Ouvrir la page Skolengo"}
        {!starting && <ExternalLink aria-hidden className="size-4.5" />}
      </Button>

      <div className="flex items-start gap-2.5 rounded-2xl border border-border bg-surface-2/60 px-3.5 py-3 text-[0.8rem]/relaxed text-muted">
        <Sparkles aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" />
        <span>
          Tu n&apos;as pas encore de compte ENT ? Choisis un établissement puis connecte-toi avec les identifiants
          fournis par ton lycée. Sinon, la démo t&apos;attend sans compte.
        </span>
      </div>
    </div>
  );
}

function Step({ number, title, children }: { number: number; title: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-3.5 rounded-2xl border border-border bg-surface p-3.5 shadow-soft">
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary-soft text-[0.8rem] font-semibold text-primary-ink">
        {number}
      </span>
      <div className="min-w-0">
        <p className="text-[0.9rem] font-semibold">{title}</p>
        <p className="mt-1 text-[0.82rem]/relaxed text-muted">{children}</p>
      </div>
    </li>
  );
}
