"use client";

import { useState, type FormEvent } from "react";
import { Bell, Check, Clock, HelpCircle, Lock } from "@getpapillon/papicons";
import { Button } from "@/components/ui/button";
import { ClientApiError, postJson } from "@/lib/client-api";
import type { AuthChallenge } from "@/lib/types";
import {
  BackButton,
  LoginErrorAlert,
  SecurityNote,
  ServiceHeading,
  type RealService,
} from "@/components/login/login-ui";
import { cn } from "@/lib/utils";

interface ChallengeViewProps {
  service: RealService;
  challenge: AuthChallenge;
  onCancel: () => void;
  onSuccess: () => void;
}

interface ChallengeResponse {
  status: "ok";
}

export function ChallengeView({ service, challenge, onCancel, onSuccess }: ChallengeViewProps) {
  const [pin, setPin] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expired, setExpired] = useState(false);

  const isPronote = challenge.type !== "ecoledirecte_2fa";
  const endpoint = isPronote ? "/api/auth/pronote/challenge" : "/api/auth/ecoledirecte/challenge";

  async function submit(body: { pin?: string; response?: string }) {
    if (loading || expired) return;
    setLoading(true);
    setError(null);
    try {
      await postJson<ChallengeResponse>(endpoint, { challengeId: challenge.challengeId, ...body });
      onSuccess();
    } catch (caught) {
      setLoading(false);
      if (caught instanceof ClientApiError) {
        setError(caught.message);
        if (caught.code === "challenge_expired" || caught.code === "oidc_expired") setExpired(true);
      } else {
        setError("Une erreur inattendue est survenue. Réessaie dans un instant.");
      }
    }
  }

  function handlePinSubmit(event: FormEvent) {
    event.preventDefault();
    if (pin.length < 4) {
      setError("Saisis le code PIN à 4 chiffres minimum affiché par PRONOTE.");
      return;
    }
    void submit({ pin });
  }

  function handleQuestionSubmit(event: FormEvent) {
    event.preventDefault();
    if (!selected) {
      setError("Choisis une réponse parmi les propositions.");
      return;
    }
    void submit({ response: selected });
  }

  return (
    <div className="flex flex-col gap-6">
      <BackButton label="Revenir à la connexion" onClick={onCancel} />

      <ServiceHeading
        service={service}
        title="Vérification en deux étapes"
        subtitle={
          challenge.type === "pronote_pin"
            ? "Ton compte PRONOTE est protégé par un code PIN."
            : challenge.type === "pronote_notification"
              ? "Ton compte PRONOTE demande une validation sur ton téléphone."
              : "ÉcoleDirecte vérifie que c'est bien toi."
        }
      />

      {/* Code PIN PRONOTE */}
      {challenge.type === "pronote_pin" && (
        <form onSubmit={handlePinSubmit} className="flex flex-col gap-4" noValidate>
          <div className="flex flex-col items-center gap-2.5 rounded-3xl border border-border bg-surface px-5 py-7 text-center shadow-soft">
            <span className="grid size-12 place-items-center rounded-2xl bg-primary-soft text-primary">
              <Lock aria-hidden className="size-5.5" />
            </span>
            <p className="text-[0.98rem] font-semibold">Saisis le code PIN affiché par PRONOTE</p>
            <p className="max-w-xs text-[0.82rem]/relaxed text-muted">{challenge.hint}</p>
            <input
              autoFocus
              value={pin}
              onChange={(event) => {
                setPin(event.target.value.replace(/\D/g, "").slice(0, 8));
                if (error) setError(null);
              }}
              inputMode="numeric"
              autoComplete="one-time-code"
              aria-label="Code PIN PRONOTE"
              placeholder="••••"
              disabled={loading || expired}
              className="mt-2 h-15 w-48 rounded-2xl border border-border bg-background text-center text-[1.7rem] font-semibold tracking-[0.42em] outline-none transition-[border-color,box-shadow] placeholder:text-muted/35 focus:border-primary focus:shadow-[0_0_0_4px_color-mix(in_oklab,var(--primary)_14%,transparent)]"
            />
            <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1 text-[0.7rem] font-medium text-muted">
              <Clock aria-hidden className="size-3.5" />
              Le défi reste valable 10 minutes
            </div>
          </div>

          <LoginErrorAlert message={error} />

          {expired ? (
            <Button type="button" size="lg" className="w-full" onClick={onCancel}>
              Recommencer la connexion
            </Button>
          ) : (
            <Button type="submit" size="lg" loading={loading} disabled={pin.length < 4} className="w-full">
              Valider le code
            </Button>
          )}
        </form>
      )}

      {/* Notification PRONOTE */}
      {challenge.type === "pronote_notification" && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col items-center gap-3 rounded-3xl border border-border bg-surface px-5 py-7 text-center shadow-soft">
            <span className="relative grid size-14 place-items-center rounded-2xl bg-amber-500/12 text-amber-600 dark:text-amber-300">
              <span className="absolute inset-0 animate-ping rounded-2xl bg-amber-500/10 [animation-duration:2.2s]" />
              <Bell aria-hidden className="relative size-6" />
            </span>
            <h2 className="text-[1.05rem] font-semibold">Accepte la demande dans PRONOTE</h2>
            <p className="max-w-sm text-[0.88rem]/relaxed text-muted">{challenge.hint}</p>
            <div className="mt-1 inline-flex items-center gap-2 rounded-full bg-surface-2 px-3 py-1.5 text-[0.74rem] font-medium text-muted">
              <span className="size-1.5 animate-pulse-dot rounded-full bg-primary" />
              En attente de ta validation
            </div>
          </div>

          <LoginErrorAlert message={error} />

          {expired ? (
            <Button type="button" size="lg" className="w-full" onClick={onCancel}>
              Recommencer la connexion
            </Button>
          ) : (
            <Button
              type="button"
              size="lg"
              loading={loading}
              className="w-full"
              onClick={() => void submit({})}
            >
              J&apos;ai validé dans PRONOTE
            </Button>
          )}
        </div>
      )}

      {/* Question de sécurité ÉcoleDirecte */}
      {challenge.type === "ecoledirecte_2fa" && (
        <form onSubmit={handleQuestionSubmit} className="flex flex-col gap-4" noValidate>
          <SecurityNote>
            Pour protéger ton compte, ÉcoleDirecte demande de répondre à ta question de sécurité personnelle.
          </SecurityNote>

          <div className="flex flex-col gap-3 rounded-3xl border border-border bg-surface p-5 shadow-soft">
            <span className="grid size-11 place-items-center rounded-2xl bg-primary-soft text-primary">
              <HelpCircle aria-hidden className="size-5.5" />
            </span>
            <div>
              <p className="text-[0.72rem] font-semibold tracking-[0.12em] text-muted uppercase">Question de sécurité</p>
              <p className="mt-1.5 text-[1rem] leading-snug font-semibold">{challenge.question}</p>
            </div>

            <div className="mt-1 flex flex-col gap-2" role="radiogroup" aria-label="Réponses proposées">
              {(challenge.propositions ?? []).map((proposition, index) => {
                const isSelected = selected === proposition;
                return (
                  <button
                    key={`${proposition}-${index}`}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    disabled={loading || expired}
                    onClick={() => {
                      setSelected(proposition);
                      if (error) setError(null);
                    }}
                    className={cn(
                      "flex items-center gap-3 rounded-2xl border px-3.5 py-3 text-left text-[0.9rem] font-medium transition-colors",
                      isSelected
                        ? "border-primary bg-primary-soft text-primary-ink"
                        : "border-border bg-background hover:border-foreground/20 hover:bg-surface-2/70",
                    )}
                  >
                    <span
                      className={cn(
                        "grid size-7 shrink-0 place-items-center rounded-full text-[0.75rem] font-semibold",
                        isSelected ? "bg-primary text-on-primary" : "bg-surface-2 text-muted",
                      )}
                    >
                      {isSelected ? <Check aria-hidden className="size-3.5" /> : index + 1}
                    </span>
                    <span className="min-w-0 flex-1">{proposition}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <LoginErrorAlert message={error} />

          {expired ? (
            <Button type="button" size="lg" className="w-full" onClick={onCancel}>
              Recommencer la connexion
            </Button>
          ) : (
            <Button type="submit" size="lg" loading={loading} disabled={!selected} className="w-full">
              Valider ma réponse
            </Button>
          )}
        </form>
      )}
    </div>
  );
}
