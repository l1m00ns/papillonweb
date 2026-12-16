"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import type { Route } from "next";
import { usePathname, useRouter } from "next/navigation";
import { Dialog } from "radix-ui";
import {
  AlertTriangle,
  Calendar,
  ColorTheme,
  Cross,
  DotsHorizontal,
  Gears,
  Logout,
  Menu,
  Sidebar,
} from "@getpapillon/papicons";
import { BrandLockup } from "@/components/brand/brand-lockup";
import { Button } from "@/components/ui/button";
import { CustomAvatar } from "@/components/ui/custom-avatar";
import { AmbientBackdrop } from "@/components/ui/ambient-backdrop";
import { LoadingScreen } from "@/components/ui/loading-screen";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { NAV_ITEMS, getPageTitle, isNavActive } from "@/components/app/nav-config";
import { ProfileDialog } from "@/components/app/profile-dialog";
import { ReminderNotifier } from "@/components/app/reminder-notifier";
import { useLogout } from "@/hooks/use-logout";
import { ACCENTS } from "@/lib/appearance";
import { BACKGROUNDS } from "@/lib/customization";
import { setSubjectRenames } from "@/lib/subjects";
import { cn, formatLongDate } from "@/lib/utils";
import { useAppStore } from "@/stores/use-app-store";
import { useCustomizationStore } from "@/stores/use-customization-store";
import { useDemoStore } from "@/stores/use-demo-store";
import { useUiStore } from "@/stores/use-ui-store";

export function AppShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const status = useAppStore((state) => state.status);
  const data = useAppStore((state) => state.data);
  const error = useAppStore((state) => state.error);
  const sessionExpired = useAppStore((state) => state.sessionExpired);
  const init = useAppStore((state) => state.init);
  const logout = useAppStore((state) => state.logout);
  const onboardingDone = useCustomizationStore((state) => state.onboardingDone);
  const sidebarCollapsed = useCustomizationStore((state) => state.sidebarCollapsed);
  const navMode = useCustomizationStore((state) => state.navMode);
  const toggleSidebar = useCustomizationStore((state) => state.toggleSidebar);
  const backgroundId = useCustomizationStore((state) => state.backgroundId);
  const backgroundImage = useCustomizationStore((state) => state.backgroundImage);
  const backgroundOpacity = useCustomizationStore((state) => state.backgroundOpacity);
  const subjectRenames = useCustomizationStore((state) => state.subjectRenames);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const handleLogout = useLogout();

  useEffect(() => {
    void init();
  }, [init]);

  // Redirection si la session a expiré ou a été fermée.
  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace(sessionExpired ? "/login?expired=1" : "/login");
    }
  }, [status, sessionExpired, router]);

  // Onboarding à la première connexion (une seule fois par navigateur).
  useEffect(() => {
    if (status === "ready" && data && !onboardingDone) {
      router.replace("/onboarding" as Route);
    }
  }, [status, data, onboardingDone, router]);

  // Vérifie la session au retour sur l'onglet et toutes les 60 s (hors démo).
  useEffect(() => {
    let cancelled = false;
    const check = async () => {
      if (useDemoStore.getState().enabled) return;
      if (useAppStore.getState().status !== "ready") return;
      try {
        const response = await fetch("/api/auth/session", { credentials: "same-origin", cache: "no-store" });
        if (!response.ok) return;
        const body = (await response.json()) as { authenticated?: boolean };
        if (!cancelled && body.authenticated === false && useAppStore.getState().status === "ready") {
          useAppStore.setState({ status: "unauthenticated", sessionExpired: true, initialized: true });
        }
      } catch {
        // Hors ligne : on retentera au prochain passage.
      }
    };
    const id = window.setInterval(() => void check(), 60_000);
    const onFocus = () => void check();
    window.addEventListener("focus", onFocus);
    return () => {
      cancelled = true;
      window.clearInterval(id);
      window.removeEventListener("focus", onFocus);
    };
  }, []);

  // Applique les renommages de matières et rafraîchit les vues qui les utilisent.
  useEffect(() => {
    setSubjectRenames(subjectRenames);
    useAppStore.setState((state) => (state.data ? { data: { ...state.data } } : {}));
  }, [subjectRenames]);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  // Verrouille le défilement de la page derrière le tiroir mobile.
  useEffect(() => {
    if (!mobileOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [mobileOpen]);

  if (
    status === "unauthenticated" ||
    status === "idle" ||
    (status === "loading" && !data) ||
    (status === "ready" && data && !onboardingDone)
  ) {
    return <LoadingScreen label={status === "ready" ? "On personnalise ton espace…" : "PapillonWeb"} />;
  }

  if (status === "error" || !data) {
    return (
      <div className="relative grid min-h-dvh place-items-center overflow-hidden bg-background px-5">
        <div className="pointer-events-none absolute inset-0 bg-grid opacity-40" aria-hidden />
        <div className="relative w-full max-w-md rounded-[1.75rem] border border-border bg-surface p-7 text-center shadow-lifted">
          <BrandLockup className="mx-auto mb-6" logoClassName="h-6 text-foreground" align="center" />
          <span className="mx-auto grid size-13 place-items-center rounded-2xl bg-rose-500/12 text-rose-600 dark:text-rose-300">
            <AlertTriangle aria-hidden className="size-6" />
          </span>
          <h1 className="mt-4 text-xl font-semibold tracking-tight">Impossible de charger ton espace</h1>
          <p className="mt-2 text-sm/relaxed text-muted">
            {error ?? "Une erreur est survenue en contactant ton service scolaire."}
          </p>
          <div className="mt-6 flex flex-col gap-2.5">
            <Button onClick={() => void init()} className="w-full">
              Réessayer
            </Button>
            <Button
              variant="ghost"
              className="w-full"
              onClick={async () => {
                await logout();
                router.replace("/login");
              }}
            >
              Revenir à la connexion
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const background = BACKGROUNDS.find((preset) => preset.id === backgroundId) ?? BACKGROUNDS[0];

  return (
    <div className="relative isolate min-h-dvh">
      {/* Arrière-plan personnalisable */}
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        {backgroundImage ? (
          <>
            <div
              className="absolute inset-0 bg-cover bg-center"
              style={{ backgroundImage: `url(${backgroundImage})`, opacity: backgroundOpacity }}
            />
            <div className="absolute inset-0 bg-background/55 dark:bg-background/65" />
          </>
        ) : (
          <AmbientBackdrop preset={background.id} className="absolute inset-0" />
        )}
      </div>

      {navMode === "sidebar" && (
        <aside
          className={cn(
            "no-scrollbar fixed inset-y-0 left-0 z-40 hidden flex-col overflow-y-auto border-r border-border bg-surface/75 backdrop-blur-xl transition-[width,padding] duration-300 ease-out lg:flex",
            sidebarCollapsed ? "w-[88px] px-3 py-4" : "w-[272px] px-4 py-4",
          )}
        >
          <SidebarContent
            collapsed={sidebarCollapsed}
            onToggleCollapse={toggleSidebar}
            onOpenProfile={() => setProfileOpen(true)}
          />
        </aside>
      )}

      <Dialog.Root open={mobileOpen} onOpenChange={setMobileOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="dialog-overlay fixed inset-0 z-50 bg-[var(--overlay)] backdrop-blur-[3px] lg:hidden" />
          <Dialog.Content className="drawer-content fixed inset-y-0 left-0 z-50 flex w-[304px] max-w-[86vw] flex-col overflow-y-auto border-r border-border bg-surface px-4 py-4 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.5)] outline-none lg:hidden">
            <Dialog.Title className="sr-only">Navigation</Dialog.Title>
            <Dialog.Description className="sr-only">
              Accède aux différentes sections de ton espace PapillonWeb.
            </Dialog.Description>
            <Dialog.Close
              aria-label="Fermer la navigation"
              className="absolute top-4 right-3 z-10 grid size-9 place-items-center rounded-full border border-border bg-surface text-muted shadow-soft transition-colors hover:bg-surface-2 hover:text-foreground"
            >
              <Cross aria-hidden className="size-4.5" />
            </Dialog.Close>
            <SidebarContent
              collapsed={false}
              onNavigate={() => setMobileOpen(false)}
              onOpenProfile={() => {
                setMobileOpen(false);
                setProfileOpen(true);
              }}
            />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <div
        className={cn(
          "flex min-h-dvh flex-col transition-[padding] duration-300 ease-out",
          navMode === "sidebar" && (sidebarCollapsed ? "lg:pl-[88px]" : "lg:pl-[272px]"),
        )}
      >
        {navMode === "top" ? (
          <>
            <div className="hidden lg:contents">
              <FloatingTopbar pathname={pathname} onOpenProfile={() => setProfileOpen(true)} />
            </div>
            <div className="lg:hidden">
              <Topbar
                pathname={pathname}
                onOpenMenu={() => setMobileOpen(true)}
                onOpenProfile={() => setProfileOpen(true)}
              />
            </div>
          </>
        ) : (
          <Topbar
            pathname={pathname}
            onOpenMenu={() => setMobileOpen(true)}
            onOpenProfile={() => setProfileOpen(true)}
          />
        )}
        <main
          className={cn(
            "mx-auto w-full max-w-[1320px] flex-1 px-4 pb-28 sm:px-6 lg:px-8 lg:pb-12",
            navMode === "top" ? "pt-5 lg:pt-5" : "pt-5 lg:pt-7",
          )}
        >
          {children}
        </main>
      </div>

      <MobileBottomNav pathname={pathname} onOpenMenu={() => setMobileOpen(true)} />
      <ProfileDialog open={profileOpen} onOpenChange={setProfileOpen} />
      <ReminderNotifier />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                  Sidebar                                   */
/* -------------------------------------------------------------------------- */

function useProfileLabels() {
  const data = useAppStore((state) => state.data);
  const profile = useCustomizationStore((state) => state.profile);
  const isDemo = Boolean(data?.demo);
  const displayName = profile.displayName.trim() || (isDemo ? data?.account.firstName ?? "Léa" : "Mon profil");
  const username = profile.username.trim() || (isDemo ? "lea.btf" : "moi");
  return { profile, displayName, username };
}

function SidebarContent({
  collapsed,
  onNavigate,
  onOpenProfile,
  onToggleCollapse,
}: {
  collapsed: boolean;
  onNavigate?: () => void;
  onOpenProfile: () => void;
  onToggleCollapse?: () => void;
}) {
  const pathname = usePathname();
  const data = useAppStore((state) => state.data);
  const accent = useUiStore((state) => state.accent);
  const setAccent = useUiStore((state) => state.setAccent);
  const handleLogout = useLogout();
  const { profile, displayName, username } = useProfileLabels();
  if (!data) return null;

  const pendingHomework = data.homework.filter((item) => !item.done).length;
  const unreadNews = data.news.filter((item) => !item.read).length;

  return (
    <div className="flex h-full min-h-0 flex-col gap-4">
      {/* Marque */}
      <div className={cn("flex items-center gap-2", collapsed ? "flex-col px-0 pt-0.5" : "h-11 justify-between px-2")}>
        <Link
          href="/"
          onClick={onNavigate}
          className="flex items-center transition-opacity hover:opacity-80"
          aria-label="PapillonWeb, accueil"
        >
          {collapsed ? (
            <span className="grid size-10 place-items-center rounded-2xl bg-primary text-on-primary shadow-soft">
              <svg viewBox="0 0 26 27" className="size-6" fill="currentColor" aria-hidden>
                <path d="M5.08237 6.06084C5.21068 6.62751 5.38831 7.21538 5.61401 7.81287C5.03758 7.87116 4.4911 7.96181 3.98296 8.08389C3.04718 8.30872 2.17897 8.65509 1.4895 9.1571C0.793822 9.66364 0.208902 10.3868 0.044521 11.3444C-0.119859 12.3021 0.189017 13.1871 0.674091 13.9075C1.15483 14.6215 1.85536 15.252 2.65985 15.7921C2.81013 15.893 2.96591 15.9919 3.12689 16.0889C4.69822 17.0425 6.77136 17.7993 9.05596 18.2131C11.6325 18.6798 14.0836 18.43 15.9465 17.8771C16.0484 17.8468 16.149 17.8155 16.2483 17.7832C15.9747 18.969 15.7886 20.0999 15.701 21.1021C15.6155 22.0808 15.6171 23.0093 15.7598 23.7706C15.8676 24.3465 16.1371 25.2518 16.9117 25.7085C17.0151 25.7725 17.1277 25.8285 17.2505 25.8744C18.1843 26.2235 19.0414 25.7757 19.5738 25.3736C20.1526 24.9365 20.7103 24.291 21.2268 23.5537C22.2705 22.0639 23.3241 19.9406 24.1763 17.5356C25.0284 15.1305 25.5499 12.8084 25.6826 10.9779C25.7483 10.0721 25.725 9.20936 25.5551 8.4923C25.4179 7.91326 25.1112 7.14196 24.4064 6.72602C24.2985 6.65922 24.181 6.60086 24.053 6.55301C23.2168 6.24037 22.4172 6.52646 21.8402 6.89184C21.2512 7.26491 20.6957 7.83614 20.1867 8.50301C19.8298 8.97065 19.4733 9.51501 19.1243 10.1275C18.5537 8.6333 17.6508 6.95145 16.3168 5.31832C14.8803 3.55972 13.2736 2.13486 11.7366 1.20931C11.5154 1.07511 11.2956 0.951214 11.078 0.838104C10.2205 0.392436 9.33864 0.0844885 8.49635 0.0137988C7.64647 -0.0575278 6.77101 0.140964 6.04585 0.766026C5.33121 1.38803 5.00191 2.28653 4.8868 3.16117C4.76971 4.05086 4.85299 5.04773 5.08237 6.06084Z" />
              </svg>
            </span>
          ) : (
            <BrandLockup logoClassName="h-6 text-foreground" />
          )}
        </Link>
        {!collapsed && (
          <div className="flex items-center gap-1.5">
            {data.demo && (
              <span className="rounded-full border border-primary/20 bg-primary-soft/60 px-2 py-0.5 text-[0.62rem] font-semibold tracking-wide text-primary-ink uppercase">
                Démo
              </span>
            )}
            {onToggleCollapse && (
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label="Réduire la barre latérale"
                title="Réduire la barre latérale"
                className="grid size-8 place-items-center rounded-full border border-border bg-surface text-muted shadow-soft transition-colors hover:bg-surface-2 hover:text-foreground"
              >
                <Sidebar aria-hidden className="size-4 rotate-180" />
              </button>
            )}
          </div>
        )}
        {collapsed && onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Déployer la barre latérale"
            title="Déployer la barre latérale"
            className="grid size-8 place-items-center rounded-full border border-border bg-surface text-muted shadow-soft transition-colors hover:bg-surface-2 hover:text-foreground"
          >
            <Sidebar aria-hidden className="size-4" />
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex flex-col gap-1" aria-label="Navigation principale">
        {!collapsed && (
          <p className="px-3 pt-1 pb-2 text-[0.68rem] font-semibold tracking-[0.14em] text-muted uppercase">
            Espace élève
          </p>
        )}
        {NAV_ITEMS.map((item) => {
          const active = isNavActive(item.href, pathname);
          const Icon = item.icon;
          const badge =
            item.href === "/app/devoirs" ? pendingHomework : item.href === "/app/actualites" ? unreadNews : 0;
          return (
            <Link
              key={item.href}
              href={item.href as Route}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              aria-label={collapsed ? item.label : undefined}
              title={collapsed ? item.label : undefined}
              className={cn(
                "group relative flex items-center rounded-xl text-[0.9rem] font-medium transition-all duration-200 active:scale-[0.985]",
                collapsed ? "h-11 justify-center px-0" : "gap-3 px-3 py-2.5",
                active ? "nav-liquid-active" : "text-muted hover:translate-x-0.5 hover:bg-surface-2 hover:text-foreground",
              )}
            >
              <Icon
                aria-hidden
                className={cn(
                  "size-5 shrink-0 transition-colors",
                  active ? "text-primary" : "text-muted group-hover:text-foreground",
                )}
              />
              {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
              {!collapsed && badge > 0 && (
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-[0.68rem] font-semibold tabular-nums",
                    item.href === "/app/devoirs" ? "bg-homework/12 text-homework" : "bg-primary text-on-primary",
                  )}
                >
                  {badge}
                </span>
              )}
              {collapsed && badge > 0 && (
                <span className="absolute top-1.5 right-1.5 grid min-w-4 place-items-center rounded-full bg-primary px-1 text-[0.56rem] leading-4 font-semibold text-on-primary tabular-nums">
                  {badge}
                </span>
              )}
            </Link>
          );
        })}
        <Link
          href="/app/parametres"
          onClick={onNavigate}
          aria-current={pathname === "/app/parametres" ? "page" : undefined}
          aria-label={collapsed ? "Paramètres" : undefined}
          title={collapsed ? "Paramètres" : undefined}
          className={cn(
            "group flex items-center rounded-xl text-[0.9rem] font-medium transition-all duration-200 active:scale-[0.985]",
            collapsed ? "h-11 justify-center px-0" : "gap-3 px-3 py-2.5",
            pathname === "/app/parametres"
              ? "nav-liquid-active"
              : "text-muted hover:translate-x-0.5 hover:bg-surface-2 hover:text-foreground",
          )}
        >
          <Gears
            aria-hidden
            className={cn(
              "size-5 shrink-0",
              pathname === "/app/parametres" ? "text-primary" : "text-muted group-hover:text-foreground",
            )}
          />
          {!collapsed && "Paramètres"}
        </Link>
      </nav>

      <div className="mt-auto flex flex-col gap-2.5">
        {/* Apparence rapide */}
        {!collapsed && (
          <div className="rounded-2xl border border-border bg-surface p-3 shadow-soft">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 text-[0.78rem] font-medium text-muted">
                <ColorTheme aria-hidden className="size-4" />
                Apparence
              </span>
              <ThemeToggle />
            </div>
            <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-border/70 pt-2.5">
              <span className="text-[0.72rem] text-muted">Accent</span>
              <div className="flex items-center gap-1.5" role="group" aria-label="Couleur d'accent">
                {ACCENTS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    title={item.label}
                    aria-label={`Couleur ${item.label}`}
                    aria-pressed={accent === item.id}
                    onClick={() => setAccent(item.id)}
                    className={cn(
                      "accent-swatch size-4.5 rounded-full ring-offset-2 ring-offset-surface",
                      accent === item.id && "scale-115 ring-2 ring-foreground/70",
                    )}
                    style={{ backgroundColor: item.color }}
                  />
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Profil en coin, cliquable */}
        <button
          type="button"
          onClick={onOpenProfile}
          title="Ouvrir mon profil"
          aria-label="Ouvrir mon profil"
          className={cn(
            "group flex w-full items-center rounded-2xl border border-border bg-surface text-left shadow-soft transition-all duration-200 hover:border-primary/30 hover:bg-surface-2",
            collapsed ? "justify-center p-2" : "gap-3 p-2.5",
          )}
        >
          <CustomAvatar emoji={profile.avatarEmoji} src={profile.avatarDataUrl} className="size-10 text-lg ring-0" />
          {!collapsed && (
            <>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[0.86rem] leading-tight font-semibold">{displayName}</span>
                <span className="mt-0.5 block truncate text-[0.72rem] text-muted">@{username}</span>
              </span>
              <DotsHorizontal aria-hidden className="size-4.5 shrink-0 text-muted transition-colors group-hover:text-foreground" />
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => void handleLogout()}
          aria-label={data.demo ? "Quitter la démo" : "Se déconnecter"}
          title={data.demo ? "Quitter la démo" : "Se déconnecter"}
          className={cn(
            "flex w-full items-center rounded-xl text-[0.86rem] font-medium text-muted transition-colors hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-300",
            collapsed ? "h-10 justify-center px-0" : "gap-3 px-3 py-2.5",
          )}
        >
          <Logout aria-hidden className="size-5 shrink-0" />
          {!collapsed && (data.demo ? "Quitter la démo" : "Se déconnecter")}
        </button>

        {!collapsed && (
          <p className="px-2 pb-0.5 text-[0.66rem] leading-relaxed text-muted/80">
            PapillonWeb Client · v1.4.0 · projet indépendant
          </p>
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                   Topbar                                   */
/* -------------------------------------------------------------------------- */

function useScrolled(threshold = 8): boolean {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > threshold);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [threshold]);
  return scrolled;
}

function Topbar({
  pathname,
  onOpenMenu,
  onOpenProfile,
}: {
  pathname: string;
  onOpenMenu: () => void;
  onOpenProfile: () => void;
}) {
  const data = useAppStore((state) => state.data);
  const { profile, displayName } = useProfileLabels();
  const scrolled = useScrolled();
  const title = getPageTitle(pathname);
  if (!data) return null;
  const today = formatLongDate(new Date());

  return (
    <div
      data-scrolled={scrolled}
      className={cn(
        "topbar-shell sticky top-0 z-40 px-3 pt-3 transition-[padding] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] sm:px-5 lg:px-6 lg:pt-4",
        scrolled && "pt-2 sm:pt-2 lg:pt-2.5",
      )}
    >
      <header className="liquid-bar mx-auto flex w-full max-w-[1320px] items-center gap-2 px-2 py-1.5 sm:gap-2.5 sm:px-2.5">
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Ouvrir la navigation"
          className="icon-3d grid size-10 shrink-0 place-items-center rounded-full lg:hidden"
        >
          <Menu aria-hidden className="size-5" />
        </button>

        <div className="flex min-w-0 flex-1 items-center gap-2.5 pl-1">
          <span className="hidden size-2 rounded-full bg-primary shadow-[0_0_12px_var(--primary)] sm:block lg:hidden" aria-hidden />
          <p className="truncate text-[0.96rem] font-semibold tracking-[-0.01em]">{title}</p>
        </div>

        <div className="glass-pill hidden h-9 items-center gap-2 rounded-full px-3.5 text-[0.78rem] font-medium text-muted xl:flex">
          <Calendar aria-hidden className="size-3.5 text-primary" />
          <span className="first-letter:uppercase">{today}</span>
        </div>

        <div className="lg:hidden">
          <ThemeToggle />
        </div>

        <button
          type="button"
          onClick={onOpenProfile}
          aria-label="Ouvrir mon profil"
          title="Ouvrir mon profil"
          className="profile-pill flex shrink-0 items-center gap-2 rounded-full p-1 pr-1 outline-none focus-visible:ring-2 focus-visible:ring-primary/40 sm:pr-3"
        >
          <CustomAvatar emoji={profile.avatarEmoji} src={profile.avatarDataUrl} className="size-8 text-base ring-0" />
          <span className="hidden max-w-32 truncate text-[0.82rem] font-medium sm:block">{displayName}</span>
        </button>
      </header>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                           Topbar flottante (mode Top)                      */
/* -------------------------------------------------------------------------- */

function FloatingTopbar({ pathname, onOpenProfile }: { pathname: string; onOpenProfile: () => void }) {
  const data = useAppStore((state) => state.data);
  const { profile, displayName } = useProfileLabels();
  const scrolled = useScrolled();
  if (!data) return null;
  const pendingHomework = data.homework.filter((item) => !item.done).length;
  const unreadNews = data.news.filter((item) => !item.read).length;

  return (
    <div
      data-scrolled={scrolled}
      className={cn(
        "topbar-shell sticky top-0 z-40 px-3 pt-3 transition-[padding] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
        scrolled && "pt-2",
      )}
    >
      <header className="liquid-bar mx-auto flex max-w-[1320px] items-center gap-2 rounded-[1.6rem] px-2 py-2">
        <Link
          href="/"
          className="flex shrink-0 items-center rounded-full px-2 py-1.5 transition-transform duration-200 hover:scale-[1.03] active:scale-95"
          aria-label="PapillonWeb, accueil"
        >
          <BrandLockup logoClassName="h-6 text-foreground" />
        </Link>
        {data.demo && (
          <span className="glass-pill hidden shrink-0 rounded-full px-2.5 py-1 text-[0.6rem] font-semibold tracking-wide text-primary-ink uppercase sm:inline">
            Démo
          </span>
        )}

        <nav
          aria-label="Navigation principale"
          className="no-scrollbar flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto px-1"
        >
          {NAV_ITEMS.map((item) => {
            const active = isNavActive(item.href, pathname);
            const Icon = item.icon;
            const badge =
              item.href === "/app/devoirs" ? pendingHomework : item.href === "/app/actualites" ? unreadNews : 0;
            return (
              <Link
                key={item.href}
                href={item.href as Route}
                aria-current={active ? "page" : undefined}
                title={item.label}
                className={cn(
                  "group relative flex h-9 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[0.82rem] font-medium transition-all duration-200 active:scale-[0.96]",
                  active
                    ? "nav-liquid-active"
                    : "text-muted hover:-translate-y-px hover:bg-white/55 hover:text-foreground dark:hover:bg-white/[0.06]",
                )}
              >
                <Icon
                  aria-hidden
                  className={cn("size-4.5 shrink-0", active ? "text-primary" : "text-muted group-hover:text-foreground")}
                />
                <span className="hidden whitespace-nowrap xl:inline">{item.shortLabel}</span>
                {badge > 0 && (
                  <span
                    className={cn(
                      "grid min-w-4 place-items-center rounded-full px-1 text-[0.56rem] leading-4 font-semibold tabular-nums",
                      item.href === "/app/devoirs"
                        ? "bg-homework/15 text-homework"
                        : "bg-primary text-on-primary",
                    )}
                  >
                    {badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-1.5">
          <Link
            href="/app/parametres"
            aria-label="Paramètres"
            title="Paramètres"
            className={cn(
              "icon-3d grid size-9 place-items-center rounded-full",
              pathname === "/app/parametres" && "text-primary",
            )}
          >
            <Gears aria-hidden className="size-4.5" />
          </Link>
          <ThemeToggle />
          <button
            type="button"
            onClick={onOpenProfile}
            aria-label="Ouvrir mon profil"
            title="Ouvrir mon profil"
            className="profile-pill ml-0.5 flex shrink-0 items-center gap-2 rounded-full p-1 pr-1 outline-none focus-visible:ring-2 focus-visible:ring-primary/40 2xl:pr-3"
          >
            <CustomAvatar emoji={profile.avatarEmoji} src={profile.avatarDataUrl} className="size-8 text-sm ring-0" />
            <span className="hidden max-w-28 truncate text-[0.8rem] font-medium 2xl:block">{displayName}</span>
          </button>
        </div>
      </header>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                             Navigation mobile                              */
/* -------------------------------------------------------------------------- */

const MOBILE_PRIMARY = new Set(["/app", "/app/notes", "/app/emploi-du-temps", "/app/devoirs", "/app/ressources"]);

function MobileBottomNav({ pathname, onOpenMenu }: { pathname: string; onOpenMenu: () => void }) {
  const data = useAppStore((state) => state.data);
  const pendingHomework = data?.homework.filter((item) => !item.done).length ?? 0;
  const items = NAV_ITEMS.filter((item) => MOBILE_PRIMARY.has(item.href));

  return (
    <nav
      aria-label="Navigation mobile"
      className="liquid-bar mobile-bottom-bar inset-x-3 bottom-3 z-30 rounded-[1.6rem] pb-[max(env(safe-area-inset-bottom),0.2rem)] lg:hidden"
    >
      <div className="grid grid-cols-6 items-stretch px-1">
        {items.map((item) => {
          const active = isNavActive(item.href, pathname);
          const Icon = item.icon;
          const badge = item.href === "/app/devoirs" ? pendingHomework : 0;
          return (
            <Link
              key={item.href}
              href={item.href as Route}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex min-w-0 flex-col items-center gap-1 px-0.5 py-2 text-[0.6rem] font-medium transition-colors",
                active ? "text-primary" : "text-muted hover:text-foreground",
              )}
            >
              <span
                className={cn(
                  "relative grid h-7 w-10 place-items-center rounded-full transition-all duration-200",
                  active && "seg-tab-3d-active",
                )}
              >
                <Icon aria-hidden className="size-5" />
                {badge > 0 && (
                  <span className="absolute -top-0.5 right-0.5 grid min-w-4 place-items-center rounded-full bg-primary px-1 text-[0.56rem] leading-4 font-semibold text-on-primary tabular-nums">
                    {badge > 9 ? "9+" : badge}
                  </span>
                )}
              </span>
              <span className="max-w-full truncate">{item.shortLabel}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Ouvrir tout le menu"
          className="flex min-w-0 flex-col items-center gap-1 px-0.5 py-2 text-[0.6rem] font-medium text-muted transition-colors hover:text-foreground"
        >
          <span className="grid h-7 w-10 place-items-center rounded-full">
            <Menu aria-hidden className="size-5" />
          </span>
          <span>Plus</span>
        </button>
      </div>
    </nav>
  );
}
