import { Check, Clock, Globe, Lock, Login, QrCode, Sparkles, Upload } from "@getpapillon/papicons";
import { SectionHeading } from "@/components/landing/section-heading";
import { ServiceIcon } from "@/components/ui/service-icon";
import { PROVIDERS } from "@/lib/subjects";
import type { ProviderId } from "@/lib/types";

const SERVICES: ProviderId[] = ["pronote", "ecoledirecte", "skolengo"];

export function StepsSection() {
  return (
    <section id="comment-ca-marche" className="scroll-mt-24 px-5 py-20 sm:px-6 lg:py-28">
      <SectionHeading
        icon={Login}
        eyebrow="Parcours de connexion"
        title="Trois étapes, et ton lycée est là"
        description="Pas d'installation, pas de compte PapillonWeb à créer. Tu choisis ton service, tu te connectes, et c'est parti."
      />

      <ol className="mx-auto mt-12 grid max-w-6xl gap-4 md:grid-cols-3 lg:mt-16">
        {/* Étape 1 */}
        <li className="flex flex-col overflow-hidden rounded-[1.6rem] border border-border bg-surface shadow-soft">
          <div className="relative flex h-52 items-center justify-center overflow-hidden bg-linear-to-b from-primary/12 to-transparent" aria-hidden>
            <div className="grid w-[78%] max-w-[260px] grid-cols-3 gap-2.5">
              {SERVICES.map((id, index) => (
                <div
                  key={id}
                  className="flex flex-col items-center gap-2 rounded-2xl border border-border bg-surface p-3 shadow-soft"
                  style={{ transform: `translateY(${index === 1 ? -8 : 0}px) rotate(${(index - 1) * 2}deg)` }}
                >
                  <ServiceIcon provider={id} className="size-10" />
                  <span className="w-full truncate text-center text-[0.6rem] font-semibold">
                    {PROVIDERS[id].shortLabel}
                  </span>
                </div>
              ))}
            </div>
            <span className="absolute right-5 bottom-4 inline-flex items-center gap-1 rounded-full border border-border bg-surface px-2.5 py-1 text-[0.65rem] font-semibold text-primary shadow-soft">
              <Check className="size-3" /> 3 services
            </span>
          </div>
          <div className="flex flex-1 flex-col gap-2 p-6 pt-5">
            <span className="text-[0.72rem] font-semibold tracking-[0.14em] text-primary uppercase">Étape 01</span>
            <h3 className="text-xl font-semibold tracking-tight">Choisis ton service</h3>
            <p className="text-[0.95rem]/normal text-muted">
              PRONOTE, ÉcoleDirecte ou Skolengo. Tu peux aussi commencer par la démo pour visiter le client sans compte.
            </p>
          </div>
        </li>

        {/* Étape 2 */}
        <li className="flex flex-col overflow-hidden rounded-[1.6rem] border border-border bg-surface shadow-soft">
          <div className="relative flex h-52 items-center justify-center overflow-hidden bg-linear-to-b from-schedule/10 to-transparent" aria-hidden>
            <div className="grid w-[78%] max-w-[260px] grid-cols-3 gap-2">
              {[
                { icon: Globe, label: "ENT / MBN" },
                { icon: Lock, label: "Identifiant" },
                { icon: QrCode, label: "QR Code" },
              ].map((method, index) => {
                const Icon = method.icon;
                return (
                  <div
                    key={method.label}
                    className="flex flex-col items-center gap-2 rounded-2xl border border-border bg-surface p-3 shadow-soft"
                    style={{ transform: `translateY(${index === 1 ? -8 : 0}px)` }}
                  >
                    <span className="grid size-9 place-items-center rounded-xl bg-schedule/10 text-schedule">
                      <Icon className="size-4.5" />
                    </span>
                    <span className="w-full truncate text-center text-[0.6rem] font-semibold">{method.label}</span>
                  </div>
                );
              })}
            </div>
            <span className="absolute right-5 bottom-4 inline-flex items-center gap-1 rounded-full border border-border bg-surface px-2.5 py-1 text-[0.65rem] font-semibold text-muted shadow-soft">
              <Clock className="size-3" /> Défi valable 10 min
            </span>
          </div>
          <div className="flex flex-1 flex-col gap-2 p-6 pt-5">
            <span className="text-[0.72rem] font-semibold tracking-[0.14em] text-primary uppercase">Étape 02</span>
            <h3 className="text-xl font-semibold tracking-tight">Connecte-toi comme tu veux</h3>
            <p className="text-[0.95rem]/normal text-muted">
              Par ton ENT / Mon Bureau Numérique, par identifiant PRONOTE ou par QR Code depuis l&apos;application
              mobile. Recherche d&apos;établissement et géolocalisation incluses.
            </p>
          </div>
        </li>

        {/* Étape 3 */}
        <li className="flex flex-col overflow-hidden rounded-[1.6rem] border border-border bg-surface shadow-soft">
          <div className="relative flex h-52 items-center justify-center overflow-hidden bg-linear-to-b from-news/10 to-transparent" aria-hidden>
            <div className="grid w-[78%] max-w-[250px] grid-cols-2 gap-2.5">
              <div className="col-span-2 flex items-center gap-3 rounded-xl border border-border bg-surface px-3 py-2.5 shadow-soft">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary text-on-primary">
                  <Sparkles className="size-4.5" />
                </span>
                <div>
                  <p className="text-[0.68rem] font-semibold">Onboarding personnalisé</p>
                  <p className="text-[0.58rem] text-muted">Profil, thème, matières, ambiance</p>
                </div>
              </div>
              <div className="rounded-xl border border-border bg-surface p-3 shadow-soft">
                <span className="grid size-6 place-items-center rounded-lg bg-primary-soft text-primary">
                  <Upload className="size-3" />
                </span>
                <p className="mt-1.5 text-[0.62rem] font-semibold">Ressources</p>
                <p className="text-[0.58rem] text-muted">ZIP &amp; conversion</p>
              </div>
              <div className="rounded-xl border border-border bg-surface p-3 shadow-soft">
                <span className="grid size-6 place-items-center rounded-lg bg-amber-500/12 text-amber-600">
                  <Clock className="size-3" />
                </span>
                <p className="mt-1.5 text-[0.62rem] font-semibold">Organisation</p>
                <p className="text-[0.58rem] text-muted">Rappels &amp; agenda</p>
              </div>
            </div>
          </div>
          <div className="flex flex-1 flex-col gap-2 p-6 pt-5">
            <span className="text-[0.72rem] font-semibold tracking-[0.14em] text-primary uppercase">Étape 03</span>
            <h3 className="text-xl font-semibold tracking-tight">Fais ton espace rien qu&apos;à toi</h3>
            <p className="text-[0.95rem]/normal text-muted">
              Un onboarding rapide style Discord, puis un tableau de bord que tu organises librement : widgets, thème,
              arrière-plan, matières renommées et profil personnalisé.
            </p>
          </div>
        </li>
      </ol>
    </section>
  );
}
