"use client";

import { Accordion } from "radix-ui";
import { ChevronDown, Info } from "@getpapillon/papicons";
import { SectionHeading } from "@/components/landing/section-heading";

const ITEMS = [
  {
    question: "PapillonWeb est-il l'application officielle Papillon ?",
    answer:
      "Non. PapillonWeb est un client web indépendant et non officiel, imaginé autour de l'écosystème open source de Papillon. L'application officielle reste disponible sur iOS, iPadOS, macOS, Android et via papillon.bzh.",
  },
  {
    question: "Mes identifiants sont-ils enregistrés quelque part ?",
    answer:
      "Jamais. Ton identifiant et ton mot de passe sont envoyés au serveur de PapillonWeb uniquement le temps de la connexion, puis transmis à la bibliothèque du service concerné : ils ne sont ni écrits sur disque, ni journalisés, ni conservés. Seule une session chiffrée est gardée dans un cookie HttpOnly (JWE, AES-256-GCM) pendant 30 jours.",
  },
  {
    question: "Quels services sont pris en charge ?",
    answer:
      "PRONOTE (comptes élèves), ÉcoleDirecte (comptes élèves, double authentification incluse) et Skolengo (via Mon ENT). Le mode démo fonctionne sans aucun compte et sans connexion réseau : il génère un compte fictif complet, avec notes, emploi du temps, devoirs et actualités.",
  },
  {
    question: "Pourquoi faut-il coller une URL pour Skolengo ?",
    answer:
      "La bibliothèque Skolengo officielle termine la connexion via le schéma skoapp-prod://, réservé à l'application mobile. PapillonWeb ouvre donc la page sécurisée de ton ENT dans un nouvel onglet, puis tu colles l'URL finale de retour (skoapp-prod://sign-in-callback?code=…&state=…). Le code est échangé côté serveur avec PKCE, sans que ton mot de passe transite par PapillonWeb.",
  },
  {
    question: "Le mode démo utilise-t-il mes vraies données ?",
    answer:
      "Non. La démo utilise un compte fictif avec des notes, un emploi du temps, des devoirs, des ressources et une vie scolaire inventés pour l'occasion. Tout reste dans le stockage local de ton navigateur, sans aucune donnée réelle.",
  },
  {
    question: "Comment ma session est-elle protégée pendant que je navigue ?",
    answer:
      "Le cookie de session est chiffré côté serveur, illisible par le JavaScript de la page et envoyé uniquement à l'origine de PapillonWeb (SameSite=Lax). Les jetons à usage unique de PRONOTE et d'ÉcoleDirecte sont remplacés à chaque requête et jamais réutilisés grâce à un verrou par session. Les défis de double authentification restent en mémoire pendant 10 minutes puis disparaissent.",
  },
  {
    question: "Puis-je utiliser PapillonWeb sur mon téléphone ?",
    answer:
      "Oui. L'interface s'adapte du petit écran au grand bureau : barre de navigation en bas sur mobile, vue jour pour l'emploi du temps, thème clair, sombre ou système et cinq couleurs d'accent. Tu peux aussi l'ajouter à ton écran d'accueil depuis le menu de ton navigateur.",
  },
];

export function FaqSection() {
  return (
    <section id="faq" className="scroll-mt-24 px-5 py-20 sm:px-6 lg:py-28">
      <SectionHeading
        icon={Info}
        eyebrow="Questions fréquentes"
        title="Tout ce que tu pourrais te demander"
        description="Une question n'est pas listée ? Le code de Papillon est ouvert : les bibliothèques de connexion utilisées ici sont celles de l'application Papillon."
      />
      <div className="mx-auto mt-10 max-w-3xl lg:mt-14">
        <Accordion.Root type="single" collapsible className="flex flex-col gap-3">
          {ITEMS.map((item, index) => (
            <Accordion.Item
              key={item.question}
              value={`faq-${index}`}
              className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft transition-shadow data-[state=open]:shadow-lifted"
            >
              <Accordion.Header>
                <Accordion.Trigger className="group flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-[0.98rem] font-medium sm:px-6 sm:py-5 sm:text-base">
                  <span className="text-balance">{item.question}</span>
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-surface-2 text-muted transition-[transform,background-color,color] duration-300 group-data-[state=open]:rotate-180 group-data-[state=open]:bg-primary-soft group-data-[state=open]:text-primary">
                    <ChevronDown aria-hidden className="size-4.5" />
                  </span>
                </Accordion.Trigger>
              </Accordion.Header>
              <Accordion.Content className="accordion-content">
                <p className="px-5 pb-5 text-[0.94rem]/relaxed text-muted sm:px-6 sm:pb-6 sm:text-[0.97rem]/relaxed">
                  {item.answer}
                </p>
              </Accordion.Content>
            </Accordion.Item>
          ))}
        </Accordion.Root>
      </div>
    </section>
  );
}
