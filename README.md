# PapillonWeb Client · v1.4.0

Client web **non officiel** (badge « Unofficial » au-dessus du logo), inspiré de l'application Papillon. Il reprend les services scolaires PRONOTE, ÉcoleDirecte et Skolengo dans une interface Next.js moderne, personnalisable de A à Z, avec un mode démo local.

> Projet indépendant, non affilié à Papillon Association ni aux éditeurs scolaires.

## Lancer le projet

```bash
bun install
bun run dev        # http://localhost:3000
bun run typecheck
bun run build
bun run start
```

### Variables d'environnement (`.env.local`)

| Variable | Rôle |
| --- | --- |
| `PAPILLON_SESSION_SECRET` | Clé de chiffrement de la session (cookie HttpOnly JWE AES-256-GCM). Obligatoire en production. |
| `NEXT_PUBLIC_SITE_URL` | URL publique du site (ex. `http://localhost:3000`). |
| `OPENROUTER_API_KEY` | Clé OpenRouter pour l'assistant IA et le chatbot MCP (prioritaire). Sans clé, l'assistant fonctionne en mode local déterministe. |
| `OPENROUTER_MODEL` | Modèle OpenRouter (facultatif, sinon `openai/gpt-4o-mini`). |
| `OPENROUTER_API_URL` | Endpoint OpenRouter (facultatif, sinon `https://openrouter.ai/api/v1/chat/completions`). |
| `BASETEN_API_KEY` | Alternative à OpenRouter (facultatif). |
| `BASETEN_MODEL_ID` | Identifiant du modèle Baseten (facultatif, sinon `gpt-4o-mini`). |
| `BASETEN_API_URL` | URL de base compatible OpenAI (`…/v1` ou `…/chat/completions`). |
| `OPENAI_API_KEY` / `AI_API_KEY` | Autres alternatives. |

## Connexion

- **PRONOTE**
  - **ENT / MBN** : PapillonWeb reproduit côté serveur le parcours de l'application mobile (WebView headless via `playwright-core` et Chrome/Edge installé : `InfoMobileApp.json`, connexion ENT/CAS, cookies mobile, lecture de `window.loginState`, puis `loginToken`), avec repli HTTP. Le mot de passe n'est jamais stocké.
  - **Identifiant PRONOTE** : URL de l'établissement + identifiant + mot de passe, avec défis 2FA (PIN, notification, question).
  - **QR Code** : scan caméra (jsQR) ou collage du contenu du QR Code + code de validation à 4 chiffres.
  - **Recherche d'établissement** : par ville / code postal / URL, ou géolocalisation via l'annuaire PRONOTE.
- **ÉcoleDirecte** : identifiant, mot de passe et question de sécurité si activée.
- **Skolengo** : redirection vers la page sécurisée de l'ENT.
- **Démo** : compte fictif local, aucune requête réseau.
- **Expiration de session** : vérification au retour sur l'onglet et toutes les 60 s ; redirection vers `/login?expired=1` avec bannière dédiée.

Limites connues : la connexion ENT nécessite Chrome ou Edge installé sur la machine qui héberge le serveur (chemin personnalisable via `CHROME_PATH`). Les ENT demandant un captcha, un consentement ou une double authentification interactive ne peuvent pas finir la connexion côté serveur ; il faut alors utiliser le QR Code ou l'identifiant PRONOTE. Le parcours navigateur a été validé sur un ENT simulé, pas contre un compte scolaire réel.

## Fonctionnalités

- **Onboarding** en 5 étapes (style Discord) : présentation, profil, thème + accent, matières préférées, arrière-plan.
- **Profil personnalisé** (nom affiché, pseudo, statut, bio, photo de profil libre de droit ou importée, bannière) : remplace le vrai nom et l'établissement, qui ne s'affichent jamais en grand. Le profil est accessible dans le coin de la sidebar et de l'en-tête.
- **Personnalisation** : thème clair/sombre/système en palette violette par défaut, 5 accents, 7 arrière-plans abstraits (violet lumineux, aurore, coucher de soleil, bleu océan, forêt, rose poudré, maillage) et image importée avec opacité, widgets à activer/masquer/réordonner/redimensionner, disposition grille ou liste, navigation en barre latérale (réductible) ou en **topbar flottante**, renommage de toutes les matières. Tous les choix sont persistés dans le navigateur.
- **Écran de chargement animé** : anneau de progression en dégradé avec comète orbitale, halo pulsé, pourcentage et étapes en fondu (Motion), sur fond de dégradé violet.
- **Topbar liquide flottante** : capsule en verre dépoli avec bordure lumineuse animée, qui flotte et se densifie au scroll ; boutons, onglets, sélecteurs et pastilles en relief 3D avec effet bloom.
- **Emploi du temps redessiné** : panneau en verre, blocs colorés en dégradé avec relief et lueur au survol, indicateur d'heure actuelle en dégradé accent et pastille d'heure 3D, pastilles de jour 3D et agenda mobile.
- **Éditeur d'accueil complet** : mode édition directement sur l'accueil avec glisser-déposer des widgets, tailles S/M/L/XL (grille 12 colonnes), grille rapide, masquage/ajout, réinitialisation. Tout est persisté dans le navigateur.
- **Emploi du temps façon Papillon** : grille semaine colorée par matière, blocs avec emoji, professeur, salle et statut, indicateur d'heure actuelle, vue journée en agenda, sélecteur de semaine.
- **Notes cliquables** : accordéon par matière, fiche détaillée au clic sur chaque note (score, moyenne de classe, coefficient, min/max, date), courbe de moyenne interactive (curseur + infobulle date/valeur) et panneau **notes qui font perdre / gagner des points** selon leur impact sur la moyenne pondérée.
- **Dernières notes** sur l'accueil : widget ajouté par défaut, avec score, date et moyenne de classe.
- **Widgets TDAH** : pense-bêtes colorés, rappels avec notifications navigateur, agenda personnel — persistés dans le navigateur.
- **Pages** : `/app` (vue d'ensemble), `/app/notes`, `/app/emploi-du-temps`, `/app/devoirs`, `/app/organisation`, `/app/ressources`, `/app/assistant`, `/app/messagerie`, `/app/vie-scolaire`, `/app/actualites`, `/app/parametres`.
- **Vie scolaire** (PRONOTE) : absences, retards, observations, punitions, mesures de précaution.
- **Messagerie** (PRONOTE) : liste des discussions, lecture et réponse.
- **Ressources & casier numérique** (PRONOTE) : ressources de la semaine, téléchargement individuel ou ZIP (fflate), conversion dans 55 formats (texte, Markdown, HTML, JSON, CSV, XML, YAML, RTF, LaTeX, SVG, DOCX, PDF, EPUB, XLS, formats code, images PNG/JPEG/WebP), dépôt de fichiers dans le casier numérique PRONOTE (15 Mo max).
- **Assistant IA & chatbot MCP** : un chatbot qui exécute réellement des actions dans l'application via un registre d'outils MCP (navigation, pense-bêtes, rappels, agenda, devoirs, renommage de matières, thème, accent, arrière-plan, navigation sidebar/topbar, disposition, widgets, flashcards, résumés des notes/emploi du temps/devoirs/actualités). Avec OpenRouter, le modèle choisit les outils ; sans clé, un analyseur local français exécute les commandes courantes. S'y ajoutent le plan d'organisation, la fiche de révision et les flashcards.
- **Démo** : toutes les pages disposent de données fictives (vie scolaire, messagerie, ressources, casier, assistant).

## Sécurité & confidentialité

- Session réelle : cookie HttpOnly chiffré (JWE AES-256-GCM), jetons rotatifs avec verrou par session, défis 2FA en mémoire (TTL 10 min).
- Aucun mot de passe stocké, aucune base de données.
- Les données de personnalisation, pense-bêtes, rappels, agenda et flashcards restent dans le `localStorage` du navigateur.
- Les conversions de fichiers se font entièrement côté client.

## Stack

Next.js 16 (App Router, Turbopack), React 19, Tailwind CSS 4, Motion, Zustand, Zod, Radix UI, Papicons, `@blockshub/pawnote-lts`, `@blockshub/blocksdirecte`, `skolengojs`, `playwright-core`, `jsqr`, `fflate`, `marked`, `docx`, `jspdf`.
