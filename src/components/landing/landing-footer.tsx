import Link from "next/link";
import type { Route } from "next";
import { ExternalLink, Heart } from "@getpapillon/papicons";
import { Logo } from "@/components/brand/logo";
import { BrandLockup } from "@/components/brand/brand-lockup";
import { AmbientBackdrop } from "@/components/ui/ambient-backdrop";
import { DemoButton } from "@/components/landing/demo-button";

const COLUMNS = [
  {
    title: "Le client",
    links: [
      { label: "Fonctionnalités", href: "#fonctionnalites" },
      { label: "Aperçu de l'interface", href: "#apercu" },
      { label: "Sécurité & confidentialité", href: "#securite" },
      { label: "Questions fréquentes", href: "#faq" },
    ],
  },
  {
    title: "Commencer",
    links: [
      { label: "Ouvrir le client", href: "/login" },
      { label: "Connexion PRONOTE", href: "/login?service=pronote" },
      { label: "Connexion ÉcoleDirecte", href: "/login?service=ecoledirecte" },
      { label: "Connexion Skolengo", href: "/login?service=skolengo" },
    ],
  },
];

const EXTERNAL_LINKS = [
  { label: "Site officiel Papillon", href: "https://papillon.bzh/fr/" },
  { label: "Code source de l'application", href: "https://github.com/PapillonApp/Papillon" },
  { label: "Bibliothèque Pawnote (PRONOTE)", href: "https://github.com/PapillonApp/Pawnote" },
  { label: "Support Papillon", href: "https://support.papillon.bzh/" },
];

export function LandingFooter() {
  return (
    <footer className="relative isolate mt-10 overflow-hidden rounded-t-[2.5rem] bg-[#0b0618] text-white lg:mt-16 lg:rounded-t-[4rem]">
      <AmbientBackdrop preset="violet" variant="dark" className="absolute inset-0 -z-20" />
      <div
        aria-hidden
        className="absolute inset-0 -z-10"
        style={{
          background:
            "radial-gradient(50% 60% at 8% 0%, rgba(124,77,219,0.32), transparent 65%), radial-gradient(40% 50% at 95% 8%, rgba(214,94,214,0.18), transparent 60%), linear-gradient(180deg, rgba(8,4,20,0.15), rgba(8,4,20,0.72) 85%)",
        }}
      />
      <div className="relative mx-auto max-w-7xl px-5 pt-14 pb-8 sm:px-6 lg:pt-20">
        <div className="grid gap-12 lg:grid-cols-[1.15fr_1.6fr] lg:gap-16">
          <div className="flex flex-col items-start gap-5">
            <Link href="/" className="flex items-center gap-2.5 text-white" aria-label="PapillonWeb, accueil">
              <BrandLockup logoClassName="h-7 text-white" />
            </Link>
            <p className="max-w-md text-base/normal text-white/65">
              Le client web non officiel de Papillon pour retrouver tes notes, ton emploi du temps, tes devoirs et les
              actualités de ton établissement, dans une interface soignée et respectueuse de ta vie privée.
            </p>
            <div className="flex flex-wrap gap-2.5">
              <DemoButton
                variant="outline"
                size="sm"
                label="Essayer la démo"
                withIcon={false}
                className="h-10 border-white/25 bg-white/[0.06] px-4 text-white hover:bg-white/12"
              />
              <Link
                href="/login"
                className="btn-bloom inline-flex h-10 items-center gap-1.5 rounded-full bg-white px-4 text-sm font-semibold text-[#3e2479] transition hover:bg-white/90"
              >
                Ouvrir le client
              </Link>
            </div>
          </div>

          <div className="grid gap-10 sm:grid-cols-3">
            {COLUMNS.map((column) => (
              <nav key={column.title} aria-label={column.title} className="flex flex-col gap-4">
                <h2 className="text-sm font-semibold text-white">{column.title}</h2>
                <ul className="flex flex-col gap-2.5">
                  {column.links.map((link) => (
                    <li key={link.label}>
                      <Link
                        href={link.href as Route}
                        className="text-[0.9rem] text-white/60 transition-colors hover:text-white"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
            <nav aria-label="Autour de Papillon" className="flex flex-col gap-4">
              <h2 className="text-sm font-semibold text-white">Autour de Papillon</h2>
              <ul className="flex flex-col gap-2.5">
                {EXTERNAL_LINKS.map((link) => (
                  <li key={link.label}>
                    <a
                      href={link.href}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="group inline-flex items-start gap-1.5 text-left text-[0.9rem] text-white/60 transition-colors hover:text-white"
                    >
                      <span>{link.label}</span>
                      <ExternalLink
                        aria-hidden
                        className="mt-0.5 size-3.5 shrink-0 text-white/35 transition-colors group-hover:text-white/70"
                      />
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </div>

        <div aria-hidden className="mt-14 aspect-[119/22] select-none overflow-hidden text-primary/45 lg:mt-16 lg:aspect-[119/14]">
          <Logo className="h-auto w-full" />
        </div>

        <div className="mt-8 flex flex-col gap-3 border-t border-white/10 pt-6 text-[0.82rem] text-white/45 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} PapillonWeb — projet indépendant, non affilié à Papillon Association ni aux
            éditeurs scolaires.
          </p>
          <p className="inline-flex items-center gap-1.5">
            Imaginé avec <Heart aria-hidden className="size-4 text-rose-400" /> autour de l&apos;écosystème open source
            Papillon.
          </p>
        </div>
      </div>
    </footer>
  );
}
