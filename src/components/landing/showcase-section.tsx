import {
  Bookmark,
  Check,
  Clock,
  Folder,
  Globe,
  Lock,
  Palette,
  QrCode,
  Sparkles,
  Upload,
  User,
} from "@getpapillon/papicons";
import { SectionHeading } from "@/components/landing/section-heading";

const STEPS = [
  {
    icon: Globe,
    title: "1 · Connecte ton établissement",
    description:
      "PRONOTE via ton ENT / Mon Bureau Numérique, ton identifiant ou un QR Code ; ÉcoleDirecte et Skolengo selon ton service. La recherche d'établissement et la géolocalisation sont intégrées.",
    points: ["Recherche par ville, code postal ou position", "Gestion des défis 2FA (PIN, notification, question)", "Session chiffrée, reconnexion guidée à l'expiration"],
    tint: "bg-primary/12 text-primary",
  },
  {
    icon: Sparkles,
    title: "2 · Personnalise ton espace",
    description:
      "Un onboarding rapide style Discord : ton profil, ton thème, ta couleur d'accent, tes matières préférées et l'ambiance de ton tableau de bord.",
    points: ["Profil façon Discord (nom, pseudo, avatar, bio)", "Thème clair, sombre ou système + 6 accents", "Onboarding en 5 étapes, modifiable à tout moment"],
    tint: "bg-violet-500/12 text-violet-600 dark:text-violet-300",
  },
  {
    icon: Palette,
    title: "3 · Organise et révise",
    description:
      "Widgets déplaçables, pense-bêtes, rappels, agenda perso, assistant IA, flashcards, ressources téléchargeables en ZIP et convertibles, casier numérique pour rendre tes devoirs.",
    points: ["Widgets à afficher, masquer ou réordonner", "Fiche de révision et flashcards générées depuis un cours", "50+ formats de conversion : PDF, DOCX, EPUB, code…"],
    tint: "bg-amber-500/12 text-amber-700 dark:text-amber-300",
  },
];

const ACCESS = [
  { icon: User, title: "Mon ENT / MBN", text: "Connexion via la page de ton établissement" },
  { icon: Lock, title: "Identifiant PRONOTE", text: "Accès direct avec URL de l'établissement" },
  { icon: QrCode, title: "QR Code", text: "Scan caméra ou collage + code à 4 chiffres" },
];

export function ShowcaseSection() {
  return (
    <section id="apercu" className="scroll-mt-24 bg-surface-2/50 px-5 py-20 sm:px-6 lg:py-28">
      <div className="mx-auto max-w-7xl">
        <SectionHeading
          icon={Sparkles}
          eyebrow="Comment ça marche"
          title="De la connexion à la révision, en trois temps"
          description="Pas de fausse démo : voici exactement ce que tu retrouves dans PapillonWeb après t'être connecté."
        />

        <div className="mt-12 grid gap-4 lg:mt-16 lg:grid-cols-3">
          {STEPS.map((step) => {
            const Icon = step.icon;
            return (
              <article
                key={step.title}
                className="flex flex-col rounded-[1.6rem] border border-border bg-surface p-6 shadow-soft transition-[transform,box-shadow] duration-300 hover:-translate-y-0.5 hover:shadow-lifted"
              >
                <span className={`grid size-12 place-items-center rounded-2xl ${step.tint}`}>
                  <Icon aria-hidden className="size-5.5" />
                </span>
                <h3 className="mt-5 text-xl leading-tight font-semibold tracking-tight">{step.title}</h3>
                <p className="mt-2 text-[0.94rem]/relaxed text-muted">{step.description}</p>
                <ul className="mt-4 flex flex-col gap-2.5 border-t border-border/70 pt-4">
                  {step.points.map((point) => (
                    <li key={point} className="flex items-start gap-2.5 text-[0.86rem] font-medium">
                      <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-primary-soft text-primary">
                        <Check aria-hidden className="size-3" />
                      </span>
                      {point}
                    </li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>

        {/* Accès & outils */}
        <div className="mt-6 grid gap-4 lg:grid-cols-[1.15fr_1fr]">
          <div className="rounded-[1.6rem] border border-border bg-surface p-6 shadow-soft">
            <p className="text-[0.72rem] font-semibold tracking-[0.14em] text-primary uppercase">Méthodes de connexion</p>
            <h3 className="mt-1.5 text-xl font-semibold tracking-tight">Choisis ce qui correspond à ton établissement</h3>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {ACCESS.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.title} className="rounded-2xl border border-border/70 bg-background/40 p-4">
                    <span className="grid size-9 place-items-center rounded-xl bg-primary-soft text-primary">
                      <Icon aria-hidden className="size-4.5" />
                    </span>
                    <p className="mt-3 text-[0.88rem] leading-tight font-semibold">{item.title}</p>
                    <p className="mt-1 text-[0.76rem]/relaxed text-muted">{item.text}</p>
                  </div>
                );
              })}
            </div>
            <p className="mt-4 flex items-start gap-2 text-[0.8rem]/relaxed text-muted">
              <Lock aria-hidden className="mt-0.5 size-3.5 shrink-0 text-primary" />
              Tes identifiants sont utilisés uniquement le temps d&apos;ouvrir ta session. Ils ne sont jamais enregistrés
              sur le serveur.
            </p>
          </div>

          <div className="rounded-[1.6rem] border border-border bg-surface p-6 shadow-soft">
            <p className="text-[0.72rem] font-semibold tracking-[0.14em] text-primary uppercase">Outils intégrés</p>
            <h3 className="mt-1.5 text-xl font-semibold tracking-tight">Tout ce qu&apos;il faut pour le quotidien</h3>
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              {[
                { icon: Clock, label: "Pense-bêtes & rappels" },
                { icon: Palette, label: "Widgets & arrière-plan" },
                { icon: Folder, label: "Ressources & ZIP" },
                { icon: Upload, label: "Casier numérique" },
                { icon: Bookmark, label: "Flashcards" },
                { icon: Sparkles, label: "Assistant IA" },
              ].map((tool) => {
                const Icon = tool.icon;
                return (
                  <span
                    key={tool.label}
                    className="inline-flex items-center gap-2 rounded-xl border border-border/70 bg-background/40 px-3 py-2.5 text-[0.8rem] font-medium"
                  >
                    <Icon aria-hidden className="size-4 shrink-0 text-primary" />
                    {tool.label}
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
