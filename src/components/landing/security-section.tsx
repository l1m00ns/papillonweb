import { Clock, Code, ExternalLink, Ghost, Globe, Lock, MultiplesScreens } from "@getpapillon/papicons";
import { AmbientBackdrop } from "@/components/ui/ambient-backdrop";

const PILLARS = [
  {
    icon: Lock,
    title: "Chiffré de bout en bout",
    text: "La session est scellée dans un cookie HttpOnly en JWE (AES-256-GCM). Le JavaScript de la page ne peut pas le lire, et personne ne peut le modifier sans la clé serveur.",
  },
  {
    icon: Ghost,
    title: "Zéro mot de passe stocké",
    text: "Ton mot de passe ne sert qu'à ouvrir la session auprès de ton établissement. Il n'est jamais écrit sur disque ni conservé après la connexion. Seuls des jetons rotatifs chiffrés voyagent dans le cookie.",
  },
  {
    icon: Clock,
    title: "2FA gérée avec soin",
    text: "Les défis PIN, notification et question de sécurité vivent uniquement en mémoire serveur, pendant 10 minutes. Ils sont supprimés dès que la connexion aboutit ou qu'ils expirent.",
  },
];

const NODES = [
  {
    icon: MultiplesScreens,
    overline: "Côté navigateur",
    title: "PapillonWeb",
    text: "Ton interface, la démo locale et l'affichage de tes données. Aucun secret n'est conservé dans le stockage du navigateur.",
  },
  {
    icon: Code,
    overline: "Côté serveur",
    title: "BFF Next.js",
    text: "Routes /api/* en Node.js : session chiffrée, sérialisation des requêtes et défis 2FA en mémoire. Pas de base de données.",
  },
  {
    icon: Globe,
    overline: "Côté établissement",
    title: "Ton service scolaire",
    text: "PRONOTE, ÉcoleDirecte ou Skolengo, interrogés via les bibliothèques open source de Papillon : Pawnote, BlocksDirecte et skolengo.js.",
  },
];

export function SecuritySection() {
  return (
    <section id="securite" className="scroll-mt-24 px-5 py-8 sm:px-6 lg:py-12">
      <div className="relative isolate mx-auto max-w-7xl overflow-hidden rounded-[2.25rem] bg-[#0b0618] px-5 py-14 text-white sm:px-10 lg:rounded-[3rem] lg:px-14 lg:py-20">
        <AmbientBackdrop preset="violet" variant="dark" className="absolute inset-0 -z-20" />
        <div
          aria-hidden
          className="absolute inset-0 -z-10"
          style={{
            background:
              "radial-gradient(55% 60% at 12% 0%, rgba(124,77,219,0.34), transparent 60%), radial-gradient(50% 55% at 90% 18%, rgba(214,94,214,0.22), transparent 65%), linear-gradient(180deg, rgba(8,4,20,0.34), rgba(8,4,20,0.82) 82%)",
          }}
        />
        <div aria-hidden className="absolute inset-0 -z-10 bg-grid opacity-[0.035]" />

        <div className="mx-auto flex max-w-3xl flex-col items-center gap-4 text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.06] px-3.5 py-1.5 text-[0.74rem] font-semibold tracking-[0.1em] text-white/75 uppercase backdrop-blur-md">
            <Lock aria-hidden className="size-4 text-primary" />
            Sécurité &amp; confidentialité
          </span>
          <h2 className="text-3xl leading-[1.08] font-semibold tracking-[-0.03em] text-balance sm:text-4xl lg:text-[2.75rem]">
            Ta connexion tient dans un cookie chiffré.
          </h2>
          <p className="max-w-2xl text-base/normal text-pretty text-white/60 sm:text-lg/normal">
            PapillonWeb n&apos;a pas de base de données. Les échanges avec ton établissement se font au moment où tu
            utilises le client, et ton mot de passe disparaît aussitôt la session ouverte.
          </p>
        </div>

        <div className="mt-12 grid gap-4 md:grid-cols-3">
          {PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <article
                key={pillar.title}
                className="flex flex-col gap-3.5 rounded-[1.5rem] border border-white/10 bg-white/[0.045] p-6 backdrop-blur-md"
              >
                <span className="grid size-11 place-items-center rounded-2xl bg-white/10 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]">
                  <Icon aria-hidden className="size-5.5" />
                </span>
                <h3 className="text-lg font-semibold tracking-tight">{pillar.title}</h3>
                <p className="text-[0.93rem]/relaxed text-white/58">{pillar.text}</p>
              </article>
            );
          })}
        </div>

        {/* Schéma d'architecture */}
        <div className="mt-10 rounded-[1.75rem] border border-white/10 bg-white/[0.035] p-5 backdrop-blur-md sm:p-7">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-white/85">Comment une requête voyage</p>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/10 px-2.5 py-1 text-[0.7rem] font-medium text-emerald-300">
              <span className="size-1.5 animate-pulse-dot rounded-full bg-emerald-400" />
              Aucun stockage permanent
            </span>
          </div>
          <div className="grid items-stretch gap-3 lg:grid-cols-[1fr_auto_1fr_auto_1fr] lg:gap-4">
            {NODES.map((node, index) => {
              const Icon = node.icon;
              return (
                <div key={node.title} className="contents">
                  <div className="flex flex-col gap-2.5 rounded-2xl border border-white/10 bg-white/[0.045] p-4 sm:p-5">
                    <div className="flex items-center gap-2.5">
                      <span className="grid size-9 place-items-center rounded-xl bg-primary/20 text-primary">
                        <Icon aria-hidden className="size-4.5" />
                      </span>
                      <div>
                        <p className="text-[0.65rem] font-medium tracking-[0.1em] text-white/40 uppercase">{node.overline}</p>
                        <p className="text-sm font-semibold">{node.title}</p>
                      </div>
                    </div>
                    <p className="text-[0.82rem]/relaxed text-white/50">{node.text}</p>
                  </div>
                  {index < NODES.length - 1 && (
                    <div className="flex items-center justify-center py-1 lg:px-0" aria-hidden>
                      <div className="flex flex-col items-center gap-1.5 lg:flex-row">
                        <span className="hidden h-px w-8 bg-linear-to-r from-transparent via-primary to-primary lg:block" />
                        <span className="grid size-7 place-items-center rounded-full border border-primary/30 bg-primary/15 text-primary">
                          <svg viewBox="0 0 24 24" fill="none" className="size-3.5 rotate-90 lg:rotate-0">
                            <path d="M5 12h14m-5-5l5 5-5 5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </span>
                        <span className="hidden h-px w-8 bg-linear-to-l from-transparent via-primary to-primary lg:block" />
                        <span className="text-[0.62rem] font-medium text-white/35 lg:hidden">puis</span>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <p className="mt-5 flex flex-col gap-2 border-t border-white/10 pt-4 text-[0.8rem]/relaxed text-white/40 sm:flex-row sm:items-center sm:justify-between">
            <span>
              Les appels aux services scolaires s&apos;appuient sur les bibliothèques open source de Papillon. PapillonWeb
              est un projet indépendant, non officiel.
            </span>
            <a
              href="https://papillon.bzh/fr/"
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex shrink-0 items-center gap-1.5 font-medium text-white/70 transition-colors hover:text-white"
            >
              Découvrir Papillon <ExternalLink aria-hidden className="size-4" />
            </a>
          </p>
        </div>
      </div>
    </section>
  );
}
