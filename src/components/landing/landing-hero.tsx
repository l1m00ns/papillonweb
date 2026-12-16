"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import {
  Butterfly,
  Calendar,
  ChevronDown,
  Folder,
  Globe,
  Grades,
  Lock,
  Login,
  Palette,
  QrCode,
  Sparkles,
  Tasks,
  User,
} from "@getpapillon/papicons";
import { DemoButton } from "@/components/landing/demo-button";
import { AmbientBackdrop } from "@/components/ui/ambient-backdrop";
import { ServiceIcon } from "@/components/ui/service-icon";
import { buttonClassName } from "@/components/ui/button";
import { easeOutPapillon } from "@/lib/motion";

const TRUST_SERVICES = ["pronote", "ecoledirecte", "skolengo"] as const;

const HIGHLIGHTS = [
  { icon: Grades, title: "Notes & moyennes", text: "Moyenne, écart avec la classe et évolution par période.", tint: "bg-primary/15 text-primary" },
  { icon: Calendar, title: "Emploi du temps", text: "Semaine et journée, cours annulés et évaluations repérés.", tint: "bg-schedule/15 text-schedule" },
  { icon: Tasks, title: "Devoirs & casier numérique", text: "Coche tes devoirs et dépose tes fichiers dans PRONOTE.", tint: "bg-homework/15 text-homework" },
  { icon: Folder, title: "Ressources des professeurs", text: "Téléchargement en ZIP et conversion dans 50+ formats.", tint: "bg-amber-500/15 text-amber-700 dark:text-amber-300" },
  { icon: Sparkles, title: "Assistant IA & flashcards", text: "Fiches de révision, cartes et plan de travail personnalisé.", tint: "bg-violet-500/15 text-violet-600 dark:text-violet-300" },
  { icon: Palette, title: "Organisation & personnalisation", text: "Pense-bêtes, rappels, agenda, widgets, thèmes et profil custom.", tint: "bg-rose-500/15 text-rose-600 dark:text-rose-300" },
];

const METHODS = [
  { icon: Globe, label: "Mon ENT / MBN" },
  { icon: User, label: "Identifiant PRONOTE" },
  { icon: QrCode, label: "QR Code" },
];

export function LandingHero() {
  const reduceMotion = useReducedMotion();
  const rise = (delay: number) => ({
    initial: reduceMotion ? false : { opacity: 0, y: 22 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.75, delay, ease: easeOutPapillon },
  });

  return (
    <section className="relative isolate overflow-hidden rounded-b-[2.5rem] bg-[#0b0618] pt-28 pb-20 text-white sm:pt-32 lg:rounded-b-[4rem] lg:pt-40 lg:pb-28">
      {/* Nuit violette signature */}
      <AmbientBackdrop preset="violet" variant="dark" className="absolute inset-0 -z-20" />
      <div
        aria-hidden
        className="absolute inset-0 -z-10"
        style={{
          background:
            "radial-gradient(55% 50% at 14% 6%, rgba(124,77,219,0.38), transparent 62%), radial-gradient(42% 45% at 92% 20%, rgba(214,94,214,0.24), transparent 65%), radial-gradient(50% 45% at 55% 105%, rgba(76,110,245,0.22), transparent 70%), linear-gradient(180deg, rgba(8,4,20,0.18) 0%, rgba(8,4,20,0.72) 82%)",
        }}
      />
      <div aria-hidden className="absolute inset-0 -z-10 bg-grid opacity-[0.035]" />

      <div className="mx-auto grid max-w-7xl items-center gap-14 px-5 sm:px-6 lg:grid-cols-[1.02fr_1fr] lg:gap-10 xl:gap-16">
        <div className="flex flex-col items-start text-left">
          <motion.span
            {...rise(0)}
            className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.06] px-4 py-1.5 text-[0.8rem] font-medium text-white/80 backdrop-blur-md"
          >
            <Butterfly aria-hidden className="size-4 text-primary" />
            Projet indépendant · non officiel
          </motion.span>

          <motion.h1
            {...rise(0.08)}
            className="mt-6 text-[2.65rem] leading-[1.02] font-semibold tracking-[-0.035em] text-balance sm:text-6xl xl:text-[4.5rem]"
          >
            Ton lycée,
            <span className="block text-white/45">
              dans ton{" "}
              <span className="relative inline-block text-white">
                navigateur
                <svg
                  aria-hidden
                  viewBox="0 0 260 16"
                  fill="none"
                  className="absolute -bottom-2 left-0 h-3.5 w-full text-primary sm:-bottom-3"
                  preserveAspectRatio="none"
                >
                  <path
                    d="M4 11.5C56 3.5 150 2.5 256 8.5"
                    stroke="currentColor"
                    strokeWidth="5"
                    strokeLinecap="round"
                    opacity="0.85"
                  />
                </svg>
              </span>
              .
            </span>
          </motion.h1>

          <motion.p {...rise(0.16)} className="mt-7 max-w-xl text-base/relaxed text-white/62 sm:text-lg/normal">
            Notes, emploi du temps, devoirs, ressources, vie scolaire et messagerie réunis dans une interface soignée et
            entièrement personnalisable. Connexion par ton ENT, identifiant PRONOTE ou QR Code, sans installation et sans
            mot de passe stocké.
          </motion.p>

          <motion.div {...rise(0.24)} className="mt-8 flex flex-wrap items-center gap-3">
            <DemoButton variant="night" size="lg" />
            <Link
              href="/login"
              className={buttonClassName(
                "outline",
                "lg",
                "border-white/20 bg-white/[0.04] text-white backdrop-blur-sm hover:bg-white/10",
              )}
            >
              <Login aria-hidden className="size-5" />
              Se connecter
            </Link>
          </motion.div>

          <motion.div {...rise(0.32)} className="mt-9 flex flex-wrap items-center gap-x-5 gap-y-3 text-[0.85rem] text-white/55">
            <div className="flex items-center gap-2.5">
              <span className="flex -space-x-2">
                {TRUST_SERVICES.map((provider) => (
                  <ServiceIcon
                    key={provider}
                    provider={provider}
                    className="size-7 rounded-full ring-2 ring-[#0b0618]"
                  />
                ))}
              </span>
              <span>PRONOTE, ÉcoleDirecte &amp; Skolengo</span>
            </div>
            <span aria-hidden className="hidden h-4 w-px bg-white/15 sm:block" />
            <span className="inline-flex items-center gap-1.5">
              <Lock aria-hidden className="size-4 text-primary" />
              Aucun mot de passe stocké
            </span>
          </motion.div>
        </div>

        {/* Panneau de présentation honnête, sans fausses données */}
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 26, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.85, delay: 0.18, ease: easeOutPapillon }}
          className="relative mx-auto w-full max-w-[560px]"
        >
          <div aria-hidden className="absolute -inset-8 -z-10 rounded-full bg-primary/20 blur-[90px]" />
          <div className="rounded-[1.9rem] border border-white/10 bg-white/[0.045] p-5 shadow-[0_50px_110px_-40px_rgba(0,0,0,0.85)] backdrop-blur-xl sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[0.68rem] font-semibold tracking-[0.16em] text-white/45 uppercase">
                  Dans PapillonWeb
                </p>
                <h2 className="mt-1 text-[1.25rem] leading-tight font-semibold tracking-tight sm:text-[1.4rem]">
                  Un espace complet, clair et à toi.
                </h2>
              </div>
              <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary text-white shadow-[0_14px_30px_-14px_var(--primary)]">
                <Butterfly aria-hidden className="size-5.5" />
              </span>
            </div>

            <ul className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {HIGHLIGHTS.map((item) => {
                const Icon = item.icon;
                return (
                  <li
                    key={item.title}
                    className="flex items-start gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.04] p-3"
                  >
                    <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${item.tint}`}>
                      <Icon aria-hidden className="size-4.5" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[0.84rem] leading-tight font-semibold text-white/95">{item.title}</span>
                      <span className="mt-0.5 block text-[0.74rem]/snug text-white/50">{item.text}</span>
                    </span>
                  </li>
                );
              })}
            </ul>

            <div className="mt-4 rounded-2xl border border-white/[0.08] bg-black/20 p-4">
              <p className="text-[0.68rem] font-semibold tracking-[0.14em] text-white/45 uppercase">
                Trois façons de se connecter
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {METHODS.map((method) => {
                  const Icon = method.icon;
                  return (
                    <span
                      key={method.label}
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.06] px-3 py-1.5 text-[0.78rem] font-medium text-white/85"
                    >
                      <Icon aria-hidden className="size-3.5 text-primary" />
                      {method.label}
                    </span>
                  );
                })}
              </div>
              <p className="mt-2.5 text-[0.76rem]/relaxed text-white/50">
                Choisis ton établissement par recherche ou géolocalisation, connecte-toi, puis personnalise ton profil et
                ton espace en quelques étapes.
              </p>
            </div>
          </div>
        </motion.div>
      </div>

      <a
        href="#fonctionnalites"
        aria-label="Découvrir les fonctionnalités"
        className="mx-auto mt-16 hidden w-fit flex-col items-center gap-1 text-[0.7rem] font-medium tracking-[0.18em] text-white/35 uppercase transition-colors hover:text-white/70 lg:flex"
      >
        Découvrir
        <ChevronDown aria-hidden className="size-4 animate-bounce [animation-duration:2s]" />
      </a>
    </section>
  );
}
