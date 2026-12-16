import type { ComponentType, ReactNode } from "react";
import Link from "next/link";
import {
  Bookmark,
  Check,
  Clock,
  Folder,
  Globe,
  Grades,
  Grid,
  Lock,
  Palette,
  QrCode,
  Sparkles,
  Tasks,
  Upload,
  User,
} from "@getpapillon/papicons";
import { SectionHeading } from "@/components/landing/section-heading";
import { ServiceIcon } from "@/components/ui/service-icon";
import { PROVIDERS } from "@/lib/subjects";
import type { ProviderId } from "@/lib/types";
import { cn } from "@/lib/utils";

const PROVIDER_IDS: ProviderId[] = ["pronote", "ecoledirecte", "skolengo"];

interface Feature {
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  title: string;
  description: string;
  tint: string;
  span?: string;
  extra?: ReactNode;
}

const FEATURES: Feature[] = [
  {
    icon: Grades,
    title: "Des notes qui parlent vraiment",
    description:
      "Moyenne générale, comparaison avec la classe, évolution au fil des évaluations et détail par matière. Tu vois enfin où tu en es, sans fouiller.",
    tint: "bg-primary/12 text-primary",
    span: "md:col-span-2",
  },
  {
    icon: Sparkles,
    title: "Un assistant IA pour réviser",
    description:
      "Colle un cours ou choisis une actualité : l'assistant crée une fiche, des flashcards et un plan de travail à partir de tes devoirs.",
    tint: "bg-violet-500/12 text-violet-600 dark:text-violet-300",
    span: "md:col-span-1",
  },
  {
    icon: Folder,
    title: "Ressources & casier numérique",
    description:
      "Télécharge les documents de tes professeurs, récupère toute la semaine en ZIP, convertis chaque fichier dans plus de 50 formats et dépose tes devoirs dans PRONOTE.",
    tint: "bg-amber-500/12 text-amber-700 dark:text-amber-300",
    span: "md:col-span-1",
  },
  {
    icon: Palette,
    title: "Une personnalisation totale",
    description:
      "Thème, couleur d'accent, arrière-plan (image incluse), widgets, disposition, matières renommées, sidebar réduite et profil façon Discord : tout se règle de A à Z.",
    tint: "bg-rose-500/12 text-rose-600 dark:text-rose-300",
    span: "md:col-span-2",
  },
  {
    icon: Clock,
    title: "Pensé pour l'organisation",
    description:
      "Pense-bêtes, rappels avec notifications et agenda personnel, enregistrés dans ton navigateur, pour ne plus rien oublier.",
    tint: "bg-schedule/12 text-schedule",
    span: "md:col-span-1",
  },
  {
    icon: Upload,
    title: "Vie scolaire & messagerie",
    description:
      "Absences, retards, observations, punitions et discussions avec tes professeurs, au même endroit que le reste de ton quotidien.",
    tint: "bg-blue-500/12 text-blue-600 dark:text-blue-300",
    span: "md:col-span-1",
  },
];

const CONNECTIONS: Array<{
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  title: string;
  description: string;
}> = [
  {
    icon: Globe,
    title: "Mon ENT / Mon Bureau Numérique",
    description: "PapillonWeb ouvre la page de connexion de ton ENT, comme l'application Papillon.",
  },
  {
    icon: User,
    title: "Identifiant PRONOTE",
    description: "Avec recherche d'établissement par ville, code postal ou géolocalisation.",
  },
  {
    icon: QrCode,
    title: "QR Code PRONOTE",
    description: "Scanne le QR Code depuis l'application mobile, puis saisis le code à 4 chiffres.",
  },
];

export function FeaturesSection() {
  return (
    <section id="fonctionnalites" className="scroll-mt-24 px-5 py-20 sm:px-6 lg:py-28">
      <SectionHeading
        icon={Grid}
        eyebrow="Fonctionnalités"
        title="Tout ton lycée, réuni avec soin"
        description="PapillonWeb reprend l'essentiel de l'application Papillon et l'adapte au navigateur : rapide, lisible, agréable sur tous les écrans."
      />

      {/* Services compatibles */}
      <div className="mx-auto mt-12 grid max-w-4xl gap-3 sm:grid-cols-3">
        {PROVIDER_IDS.map((id) => {
          const meta = PROVIDERS[id];
          return (
            <div
              key={id}
              className="flex items-center gap-3.5 rounded-2xl border border-border bg-surface p-4 shadow-soft transition-transform duration-300 hover:-translate-y-0.5"
            >
              <ServiceIcon provider={id} className="size-12" />
              <div className="min-w-0">
                <p className="flex items-center gap-2 text-[0.95rem] font-semibold">
                  {meta.label}
                  <span className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-2 py-0.5 text-[0.62rem] font-semibold text-primary-ink">
                    <Check aria-hidden className="size-3" /> Compatible
                  </span>
                </p>
                <p className="mt-0.5 truncate text-xs text-muted">{meta.description}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Grille de fonctionnalités */}
      <div className="mx-auto mt-4 grid max-w-6xl gap-4 md:grid-cols-3">
        {FEATURES.map((feature) => {
          const Icon = feature.icon;
          return (
            <article
              key={feature.title}
              className={cn(
                "flex flex-col gap-4 rounded-[1.6rem] border border-border bg-surface p-6 shadow-soft transition-[transform,box-shadow] duration-300 hover:-translate-y-0.5 hover:shadow-lifted",
                feature.span,
              )}
            >
              <span className={cn("grid size-11 place-items-center rounded-2xl", feature.tint)}>
                <Icon aria-hidden className="size-5" />
              </span>
              <div>
                <h3 className="text-lg font-semibold tracking-tight text-balance sm:text-xl">{feature.title}</h3>
                <p className="mt-1.5 text-[0.95rem]/normal text-muted">{feature.description}</p>
              </div>
            </article>
          );
        })}
      </div>

      {/* Méthodes de connexion */}
      <div className="mx-auto mt-14 max-w-6xl">
        <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[0.72rem] font-semibold tracking-[0.14em] text-primary uppercase">Connexion</p>
            <h3 className="mt-1 text-2xl leading-tight font-semibold tracking-tight text-balance sm:text-[1.75rem]">
              Tous les établissements, plusieurs façons d&apos;entrer
            </h3>
          </div>
          <p className="max-w-md text-[0.9rem]/relaxed text-muted">
            Recherche ton établissement, utilise ta position ou scanne le QR Code : PapillonWeb s&apos;adapte à ton
            ENT et te reconnecte proprement si ta session expire.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {CONNECTIONS.map((method) => {
            const Icon = method.icon;
            return (
              <article
                key={method.title}
                className="flex items-start gap-3.5 rounded-[1.5rem] border border-border bg-surface p-5 shadow-soft"
              >
                <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary-soft text-primary">
                  <Icon aria-hidden className="size-5" />
                </span>
                <div className="min-w-0">
                  <h4 className="text-[0.95rem] leading-snug font-semibold">{method.title}</h4>
                  <p className="mt-1 text-[0.84rem]/relaxed text-muted">{method.description}</p>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      <div className="mx-auto mt-12 flex max-w-2xl flex-col items-center gap-3 text-center">
        <Link
          href="/login"
          className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-5 py-2.5 text-sm font-medium shadow-soft transition-colors hover:bg-surface-2"
        >
          <Lock aria-hidden className="size-4 text-primary" />
          Prêt à essayer ? Ouvre le client
          <Sparkles aria-hidden className="size-4 text-primary" />
        </Link>
        <p className="text-xs text-muted">Mode démo disponible immédiatement, sans compte.</p>
      </div>
    </section>
  );
}

export { Bookmark, Tasks };
