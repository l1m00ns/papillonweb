import {
  Bookmark,
  Calendar,
  Clock,
  Folder,
  Grades,
  Home,
  Newspaper,
  Sparkles,
  Tasks,
  TextBubble,
} from "@getpapillon/papicons";

export const NAV_ITEMS = [
  { href: "/app", label: "Vue d'ensemble", shortLabel: "Accueil", icon: Home },
  { href: "/app/notes", label: "Notes", shortLabel: "Notes", icon: Grades },
  { href: "/app/emploi-du-temps", label: "Emploi du temps", shortLabel: "Planning", icon: Calendar },
  { href: "/app/devoirs", label: "Devoirs", shortLabel: "Devoirs", icon: Tasks },
  { href: "/app/organisation", label: "Organisation", shortLabel: "Organiser", icon: Clock },
  { href: "/app/ressources", label: "Ressources & casier", shortLabel: "Ressources", icon: Folder },
  { href: "/app/assistant", label: "Assistant IA", shortLabel: "Assistant", icon: Sparkles },
  { href: "/app/messagerie", label: "Messagerie", shortLabel: "Messages", icon: TextBubble },
  { href: "/app/vie-scolaire", label: "Vie scolaire", shortLabel: "Vie sco.", icon: Bookmark },
  { href: "/app/actualites", label: "Actualités", shortLabel: "Actus", icon: Newspaper },
] as const;

export type NavHref = (typeof NAV_ITEMS)[number]["href"];

export function isNavActive(href: string, pathname: string): boolean {
  if (href === "/app") return pathname === "/app";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export const PAGE_TITLES: Record<string, string> = {
  "/app": "Vue d'ensemble",
  "/app/notes": "Notes",
  "/app/emploi-du-temps": "Emploi du temps",
  "/app/devoirs": "Devoirs",
  "/app/organisation": "Organisation",
  "/app/ressources": "Ressources & casier numérique",
  "/app/assistant": "Assistant IA",
  "/app/messagerie": "Messagerie",
  "/app/vie-scolaire": "Vie scolaire",
  "/app/actualites": "Actualités",
  "/app/parametres": "Paramètres",
};

export function getPageTitle(pathname: string): string {
  if (PAGE_TITLES[pathname]) return PAGE_TITLES[pathname];
  const match = NAV_ITEMS.find((item) => isNavActive(item.href, pathname));
  return match?.label ?? "Mon espace";
}

