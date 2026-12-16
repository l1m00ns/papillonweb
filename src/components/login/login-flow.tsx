"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  Butterfly,
  Check,
  ChevronRight,
  Ghost,
  Lock,
  Login,
  Sparkles,
} from "@getpapillon/papicons";
import { toast } from "sonner";
import { BrandLockup } from "@/components/brand/brand-lockup";
import { ServiceIcon } from "@/components/ui/service-icon";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { AmbientBackdrop } from "@/components/ui/ambient-backdrop";
import { LoadingScreen } from "@/components/ui/loading-screen";
import { buttonClassName } from "@/components/ui/button";
import { DemoButton } from "@/components/landing/demo-button";
import { LoginForm } from "@/components/login/login-form";
import { PronotePanel } from "@/components/login/pronote-panel";
import { useCustomizationStore } from "@/stores/use-customization-store";
import { ChallengeView } from "@/components/login/challenge-view";
import { SkolengoPanel } from "@/components/login/skolengo-panel";
import type { RealService } from "@/components/login/login-ui";
import { easeOutPapillon } from "@/lib/motion";
import { PROVIDERS } from "@/lib/subjects";
import { getJson } from "@/lib/client-api";
import type { AccountInfo, AuthChallenge } from "@/lib/types";
import { useAppStore } from "@/stores/use-app-store";
import { useDemoStore } from "@/stores/use-demo-store";

const REAL_SERVICES: RealService[] = ["pronote", "ecoledirecte", "skolengo"];
const VIEW_TRANSITION = { duration: 0.3, ease: easeOutPapillon };

interface LoginFlowProps {
  initialService?: RealService | null;
  autoDemo?: boolean;
  expired?: boolean;
}

type View = "select" | "form" | "challenge";

export function LoginFlow({ initialService = null, autoDemo = false, expired = false }: LoginFlowProps) {
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const [view, setView] = useState<View>(initialService ? "form" : "select");
  const [service, setService] = useState<RealService | null>(initialService);
  const [challenge, setChallenge] = useState<AuthChallenge | null>(null);
  const [existingAccount, setExistingAccount] = useState<AccountInfo | null>(null);
  const [autoRunning, setAutoRunning] = useState(autoDemo);
  const autoStarted = useRef(false);

  // Une session réelle est déjà ouverte : on propose de reprendre la navigation.
  useEffect(() => {
    let cancelled = false;
    getJson<{ authenticated: boolean; account?: AccountInfo }>("/api/auth/session")
      .then((response) => {
        if (!cancelled && response.authenticated && response.account) setExistingAccount(response.account);
      })
      .catch(() => null);
    return () => {
      cancelled = true;
    };
  }, []);

  // Lancement automatique de la démo via /login?demo=1.
  useEffect(() => {
    if (!autoDemo || autoStarted.current) return;
    autoStarted.current = true;
    (async () => {
      try {
        await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" }).catch(() => null);
        useAppStore.getState().reset();
        useDemoStore.getState().startDemo();
        await new Promise((resolve) => setTimeout(resolve, 1750));
        router.replace((useCustomizationStore.getState().onboardingDone ? "/app" : "/onboarding") as Route);
      } catch {
        setAutoRunning(false);
        toast.error("Impossible de lancer la démo", { description: "Réessaie dans un instant." });
      }
    })();
  }, [autoDemo, router]);

  function goToSelect() {
    setChallenge(null);
    setService(null);
    setView("select");
  }

  function selectService(id: RealService) {
    setChallenge(null);
    setService(id);
    setView("form");
  }

  function handleSuccess() {
    useDemoStore.getState().exitDemo();
    useAppStore.getState().reset();
    router.replace((useCustomizationStore.getState().onboardingDone ? "/app" : "/onboarding") as Route);
  }

  if (autoRunning) {
    return <LoadingScreen label="Préparation de la démo…" duration={1750} />;
  }

  return (
    <div className="relative isolate min-h-dvh overflow-x-hidden lg:grid lg:grid-cols-[1.02fr_1fr]">
      <AmbientBackdrop preset="violet" className="absolute inset-0 -z-20" />
      <LoginAside />

      <div className="relative flex min-h-dvh flex-col overflow-hidden px-5 sm:px-8">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-32 -right-24 -z-0 size-80 rounded-full bg-violet-500/14 blur-3xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-32 -left-20 -z-0 size-72 rounded-full bg-fuchsia-400/12 blur-3xl"
        />
        <header className="relative z-10 flex h-16 items-center justify-between gap-3 sm:h-18">
          <Link href="/" className="flex items-center gap-2.5 lg:hidden" aria-label="PapillonWeb, accueil">
            <BrandLockup logoClassName="h-6 text-foreground" />
          </Link>
          <div className="hidden lg:block" />
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link
              href="/"
              className="inline-flex h-10 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium text-muted transition-colors hover:bg-surface-2 hover:text-foreground"
            >
              Retour au site
            </Link>
          </div>
        </header>

        <main className="relative z-10 mx-auto flex w-full max-w-[480px] flex-1 flex-col justify-center py-6 pb-10 lg:py-8">
          {expired && (
            <div
              role="status"
              className="mb-5 flex items-start gap-3 rounded-2xl border border-amber-500/25 bg-amber-500/10 px-4 py-3.5 text-[0.86rem]/relaxed text-amber-800 dark:text-amber-200"
            >
              <Sparkles aria-hidden className="mt-0.5 size-4.5 shrink-0" />
              <span>
                <span className="font-semibold">Ta session a expiré.</span> Reconnecte-toi pour retrouver ton espace,
                tes réglages et ton profil sont conservés.
              </span>
            </div>
          )}
          <AnimatePresence mode="wait" initial={false}>
            {view === "select" && (
              <motion.div
                key="select"
                initial={reduceMotion ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
                transition={VIEW_TRANSITION}
              >
                <SelectView existingAccount={existingAccount} onSelect={selectService} />
              </motion.div>
            )}

            {view === "form" && service === "skolengo" && (
              <motion.div
                key="form-skolengo"
                initial={reduceMotion ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
                transition={VIEW_TRANSITION}
              >
                <SkolengoPanel onBack={goToSelect} onSuccess={handleSuccess} />
              </motion.div>
            )}

            {view === "form" && service === "pronote" && (
              <motion.div
                key="form-pronote"
                initial={reduceMotion ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
                transition={VIEW_TRANSITION}
              >
                <PronotePanel
                  onBack={goToSelect}
                  onChallenge={(nextChallenge) => {
                    setChallenge(nextChallenge);
                    setView("challenge");
                  }}
                  onSuccess={handleSuccess}
                />
              </motion.div>
            )}

            {view === "form" && service === "ecoledirecte" && (
              <motion.div
                key="form-ecoledirecte"
                initial={reduceMotion ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
                transition={VIEW_TRANSITION}
              >
                <LoginForm
                  service="ecoledirecte"
                  onBack={goToSelect}
                  onChallenge={(nextChallenge) => {
                    setChallenge(nextChallenge);
                    setView("challenge");
                  }}
                  onSuccess={handleSuccess}
                />
              </motion.div>
            )}

            {view === "challenge" && service && challenge && (
              <motion.div
                key="challenge"
                initial={reduceMotion ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
                transition={VIEW_TRANSITION}
              >
                <ChallengeView
                  service={service}
                  challenge={challenge}
                  onCancel={goToSelect}
                  onSuccess={handleSuccess}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        <footer className="relative z-10 py-4 text-center text-[0.72rem] text-muted">
          PapillonWeb Client v1.4.0 · projet indépendant (non officiel), inspiré de l&apos;écosystème open source Papillon.
        </footer>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                               Choix du service                             */
/* -------------------------------------------------------------------------- */

function SelectView({
  existingAccount,
  onSelect,
}: {
  existingAccount: AccountInfo | null;
  onSelect: (service: RealService) => void;
}) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2.5">
        <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1 text-[0.72rem] font-semibold tracking-[0.1em] text-muted uppercase shadow-soft">
          <Lock aria-hidden className="size-3.5 text-primary" />
          Connexion sécurisée
        </span>
        <h1 className="text-[2rem] leading-[1.08] font-semibold tracking-[-0.03em] text-balance sm:text-[2.3rem]">
          Bienvenue sur PapillonWeb
        </h1>
        <p className="text-[0.96rem]/relaxed text-muted">
          Choisis ton service scolaire pour accéder à tes notes, ton emploi du temps, tes devoirs et les actualités de
          ton établissement.
        </p>
      </div>

      {existingAccount && (
        <div className="flex flex-col gap-3 rounded-2xl border border-primary/20 bg-primary-soft p-4 sm:flex-row sm:items-center">
          <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-primary text-on-primary">
            <Check aria-hidden className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[0.78rem] font-semibold text-primary-ink">Session déjà active</p>
            <p className="truncate text-sm font-medium">
              {existingAccount.className ? `Compte scolaire · ${existingAccount.className}` : "Compte scolaire"}
            </p>
          </div>
          <Link
            href="/app"
            onClick={() => useAppStore.getState().reset()}
            className={buttonClassName("primary", "sm", "shrink-0")}
          >
            Continuer
            <ArrowRight aria-hidden className="size-4" />
          </Link>
        </div>
      )}

      <div className="flex flex-col gap-2.5">
        <p className="px-1 text-[0.74rem] font-semibold tracking-[0.12em] text-muted uppercase">Avec mon compte scolaire</p>
        {REAL_SERVICES.map((id) => {
          const meta = PROVIDERS[id];
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelect(id)}
              className="group flex w-full items-center gap-3.5 rounded-[1.4rem] border border-border bg-surface p-3.5 text-left shadow-soft transition-[transform,border-color,box-shadow] duration-300 hover:-translate-y-0.5 hover:border-foreground/15 hover:shadow-lifted active:scale-[0.995] sm:gap-4 sm:p-4"
            >
              <ServiceIcon provider={id} className="size-12 shrink-0 sm:size-13" />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <span className="text-[1.02rem] font-semibold tracking-tight">{meta.label}</span>
                </span>
                <span className="mt-0.5 block text-[0.82rem]/snug text-muted">
                  {id === "pronote"
                    ? "Mon ENT / MBN, identifiant PRONOTE ou QR Code"
                    : id === "ecoledirecte"
                      ? "Identifiant, mot de passe et question de sécurité"
                      : "Connexion via la page sécurisée de ton ENT"}
                </span>
              </span>
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-2 text-muted transition-[background-color,color,transform] duration-300 group-hover:bg-primary group-hover:text-on-primary">
                <ChevronRight aria-hidden className="size-4.5" />
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-3 text-[0.74rem] font-medium tracking-[0.1em] text-muted uppercase">
        <span className="h-px flex-1 bg-border" />
        ou
        <span className="h-px flex-1 bg-border" />
      </div>

      <div className="relative overflow-hidden rounded-[1.4rem] border border-primary/20 bg-linear-to-br from-primary-soft via-surface to-surface p-5 shadow-soft">
        <div className="absolute -top-10 -right-8 size-32 rounded-full bg-primary/10 blur-2xl" aria-hidden />
        <div className="relative flex items-start gap-3.5">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary text-on-primary shadow-[0_10px_24px_-12px_var(--primary)]">
            <Butterfly aria-hidden className="size-5.5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-2 text-[1.02rem] font-semibold tracking-tight">
              Découvrir sans compte
              <span className="rounded-full bg-primary/12 px-2 py-0.5 text-[0.62rem] font-semibold tracking-wide text-primary-ink uppercase">
                Démo
              </span>
            </p>
            <p className="mt-1 text-[0.84rem]/relaxed text-muted">
              Explore PapillonWeb avec un compte fictif : notes, emploi du temps, devoirs, ressources et vie scolaire
              inventés pour l&apos;occasion.
            </p>
            <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
              <DemoButton variant="primary" size="sm" className="h-10 px-4" label="Lancer la démo" />
              <span className="inline-flex items-center gap-1.5 text-[0.74rem] text-muted">
                <Sparkles aria-hidden className="size-3.5 text-primary" />
                Aucune donnée réelle utilisée
              </span>
            </div>
          </div>
        </div>
      </div>

      <p className="flex items-start gap-2 px-1 text-[0.76rem]/relaxed text-muted">
        <Lock aria-hidden className="mt-0.5 size-3.5 shrink-0 text-primary" />
        Tes identifiants sont transmis uniquement au serveur de PapillonWeb le temps d&apos;ouvrir ta session auprès
        de ton établissement. Ils ne sont jamais enregistrés.
      </p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                            Panneau de marque (gauche)                      */
/* -------------------------------------------------------------------------- */

function LoginAside() {
  const highlights = [
    "Notes, moyenne et évolution par période",
    "Emploi du temps semaine et journée",
    "Devoirs cochés, synchronisés avec ton service",
    "Actualités de ton établissement, mises en page pour être lues",
  ];

  return (
    <aside className="relative sticky top-0 hidden h-dvh overflow-hidden bg-[#0b0618] text-white lg:flex lg:flex-col lg:justify-between lg:p-10 xl:p-14">
      <AmbientBackdrop preset="violet" variant="dark" className="absolute inset-0 -z-20" />
      <div
        aria-hidden
        className="absolute inset-0 -z-10"
        style={{
          background:
            "radial-gradient(55% 50% at 8% 0%, rgba(124,77,219,0.36), transparent 62%), radial-gradient(45% 45% at 95% 85%, rgba(214,94,214,0.22), transparent 65%), linear-gradient(180deg, rgba(8,4,20,0.22), rgba(8,4,20,0.8) 82%)",
        }}
      />
      <div aria-hidden className="absolute inset-0 -z-10 bg-grid opacity-[0.035]" />

      <Link href="/" className="relative flex w-fit items-center gap-2.5 transition-opacity hover:opacity-80">
        <BrandLockup logoClassName="h-7 text-white" />
      </Link>

      <div className="relative flex flex-col gap-7">
        <span className="inline-flex w-fit items-center gap-2 rounded-full border border-white/12 bg-white/[0.06] px-3.5 py-1.5 text-[0.74rem] font-medium text-white/75 backdrop-blur-md">
          <span className="size-1.5 animate-pulse-dot rounded-full bg-emerald-400" />
          PRONOTE · ÉcoleDirecte · Skolengo
        </span>
        <h2 className="max-w-lg text-[2.7rem] leading-[1.03] font-semibold tracking-[-0.035em] text-balance xl:text-[3.4rem]">
          Ravi de te revoir.
          <span className="block text-white/40">Ton lycée t&apos;attend, sans installation.</span>
        </h2>
        <p className="max-w-md text-[1rem]/relaxed text-white/58">
          Retrouve tout ce qui compte pour ta journée en un seul endroit, avec la même attention du détail que
          l&apos;application Papillon.
        </p>

        <ul className="mt-1 flex max-w-md flex-col gap-3">
          {highlights.map((item) => (
            <li key={item} className="flex items-start gap-3 text-[0.92rem] text-white/78">
              <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-primary/25 text-primary">
                <Check aria-hidden className="size-3.5" />
              </span>
              {item}
            </li>
          ))}
        </ul>
      </div>

      <div className="relative flex flex-col gap-5">
        {/* Méthodes de connexion */}
        <div className="flex max-w-md flex-col gap-2.5 rounded-[1.4rem] border border-white/12 bg-white/[0.055] p-4 backdrop-blur-xl">
          <p className="text-[0.68rem] font-semibold tracking-[0.14em] text-white/45 uppercase">Trois façons de se connecter</p>
          {[
            "Mon ENT / Mon Bureau Numérique, avec recherche d'établissement et géolocalisation",
            "Identifiant et mot de passe PRONOTE classiques",
            "QR Code depuis l'application PRONOTE, avec code à 4 chiffres",
          ].map((line) => (
            <p key={line} className="flex items-start gap-2.5 text-[0.82rem]/snug text-white/72">
              <span className="mt-1 size-1.5 shrink-0 rounded-full bg-primary" />
              {line}
            </p>
          ))}
        </div>

        <div className="flex items-center justify-between gap-4 text-[0.75rem] text-white/38">
          <span className="inline-flex items-center gap-1.5">
            <Ghost aria-hidden className="size-4" />
            Aucun mot de passe stocké
          </span>
          <a
            href="https://papillon.bzh/fr/"
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex items-center gap-1 transition-colors hover:text-white/70"
          >
            <Login aria-hidden className="size-3.5" />
            papillon.bzh
          </a>
        </div>
      </div>
    </aside>
  );
}
