"use client";

import { useMemo, useState, type ComponentType } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowRight,
  Check,
  Clock,
  Ghost,
  GraduationHat,
  Lock,
  Logout,
  Menu,
  Palette,
  Pen,
  Sidebar,
  Sparkles,
} from "@getpapillon/papicons";
import { PageHeader } from "@/components/app/page-header";
import { CustomizeDialog } from "@/components/app/customize-dialog";
import { ProfileDialog } from "@/components/app/profile-dialog";
import { Button } from "@/components/ui/button";
import { BrandLockup } from "@/components/brand/brand-lockup";
import { CustomAvatar } from "@/components/ui/custom-avatar";
import { ServiceIcon } from "@/components/ui/service-icon";
import { useLogout } from "@/hooks/use-logout";
import { ACCENTS, THEME_OPTIONS } from "@/lib/appearance";
import { BACKGROUNDS, FAVORITE_SUBJECT_OPTIONS } from "@/lib/customization";
import { PROVIDERS } from "@/lib/subjects";
import { cn } from "@/lib/utils";
import type { ThemeMode } from "@/lib/types";
import { useAppStore } from "@/stores/use-app-store";
import { useCustomizationStore } from "@/stores/use-customization-store";
import { useUiStore } from "@/stores/use-ui-store";

export function SettingsView() {
  const data = useAppStore((state) => state.data);
  const refresh = useAppStore((state) => state.refresh);
  const theme = useUiStore((state) => state.theme);
  const accent = useUiStore((state) => state.accent);
  const setTheme = useUiStore((state) => state.setTheme);
  const setAccent = useUiStore((state) => state.setAccent);
  const handleLogout = useLogout();

  const profile = useCustomizationStore((state) => state.profile);
  const subjectRenames = useCustomizationStore((state) => state.subjectRenames);
  const setSubjectRename = useCustomizationStore((state) => state.setSubjectRename);
  const resetSubjectRenames = useCustomizationStore((state) => state.resetSubjectRenames);
  const favoriteSubjects = useCustomizationStore((state) => state.favoriteSubjects);
  const setFavoriteSubjects = useCustomizationStore((state) => state.setFavoriteSubjects);
  const backgroundId = useCustomizationStore((state) => state.backgroundId);
  const backgroundImage = useCustomizationStore((state) => state.backgroundImage);
  const setBackgroundId = useCustomizationStore((state) => state.setBackgroundId);
  const setBackgroundImage = useCustomizationStore((state) => state.setBackgroundImage);
  const navMode = useCustomizationStore((state) => state.navMode);
  const setNavMode = useCustomizationStore((state) => state.setNavMode);

  const [refreshing, setRefreshing] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [customizeOpen, setCustomizeOpen] = useState(false);

  const subjectNames = useMemo(() => {
    if (!data) return [];
    const seen = new Set<string>();
    const names: string[] = [];
    for (const period of data.periods) {
      for (const subject of period.subjects) {
        if (!seen.has(subject.name)) {
          seen.add(subject.name);
          names.push(subject.name);
        }
      }
    }
    return names.sort((a, b) => a.localeCompare(b, "fr"));
  }, [data]);

  if (!data) return null;
  const provider = PROVIDERS[data.provider];
  const isDemo = Boolean(data.demo);
  const displayName = profile.displayName.trim() || (isDemo ? data.account.firstName : "Mon profil");
  const username = profile.username.trim() || "moi";
  const renamedCount = Object.keys(subjectRenames).length;

  async function handleRefresh() {
    if (refreshing) return;
    setRefreshing(true);
    try {
      await refresh();
      const state = useAppStore.getState();
      if (state.status === "ready") toast.success("Données actualisées", { description: "Ton espace est à jour." });
      else if (state.status === "error") toast.error("Actualisation impossible", { description: state.error ?? undefined });
    } finally {
      setRefreshing(false);
    }
  }

  function toggleFavorite(name: string) {
    if (favoriteSubjects.includes(name)) {
      setFavoriteSubjects(favoriteSubjects.filter((item) => item !== name));
    } else if (favoriteSubjects.length >= 8) {
      toast.info("Maximum 8 matières", { description: "Retire une matière pour en ajouter une autre." });
    } else {
      setFavoriteSubjects([...favoriteSubjects, name]);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5">
      <PageHeader
        eyebrow="Mon compte"
        title="Paramètres"
        description="Ton profil, la personnalisation de PapillonWeb et la confidentialité de ta session."
      />

      {/* Profil personnalisé */}
      <section className="relative overflow-hidden rounded-[1.75rem] border border-border bg-surface p-6 shadow-soft sm:p-7">
        <div aria-hidden className="pointer-events-none absolute -top-24 -right-16 size-64 rounded-full bg-primary/10 blur-3xl" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
          <CustomAvatar
            emoji={profile.avatarEmoji}
            src={profile.avatarDataUrl}
            className="size-18 text-3xl ring-4 ring-primary-soft"
            emojiClassName="text-3xl"
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[1.35rem] leading-tight font-semibold tracking-tight">{displayName}</h2>
              {isDemo && (
                <span className="rounded-full bg-primary-soft px-2.5 py-0.5 text-[0.66rem] font-semibold tracking-wide text-primary-ink uppercase">
                  Démo
                </span>
              )}
            </div>
            <p className="mt-1 text-[0.9rem] text-muted">@{username}</p>
            {profile.bio.trim() && <p className="mt-1.5 max-w-xl text-[0.86rem]/relaxed text-muted">{profile.bio}</p>}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-full border border-border bg-background/40 px-2.5 py-1 text-[0.76rem] font-medium">
                <ServiceIcon provider={data.provider} className="size-4" />
                {provider.label}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-2.5 py-1 text-[0.72rem] font-semibold text-primary-ink">
                <Check aria-hidden className="size-3.5" />
                {isDemo ? "Données fictives" : "Session sécurisée"}
              </span>
            </div>
          </div>
          <Button variant="secondary" size="sm" onClick={() => setProfileOpen(true)} className="shrink-0">
            <Pen aria-hidden className="size-4" />
            Modifier mon profil
          </Button>
        </div>

        <div className="relative mt-6 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <ProfileTile label="Service scolaire" value={provider.label} />
          <ProfileTile label="Mode" value={isDemo ? "Démonstration locale" : "Compte connecté"} />
          <ProfileTile label="Session" value={isDemo ? "Dans ce navigateur" : "Cookie chiffré AES-256-GCM"} />
        </div>

        <div className="relative mt-4 flex items-start gap-3 rounded-2xl border border-border bg-background/40 px-4 py-3.5 text-[0.82rem]/relaxed text-muted">
          <Lock aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" />
          <p>
            Ton nom et ton établissement réels ne s&apos;affichent jamais en grand dans l&apos;application : seul ton
            profil personnalisé apparaît, dans le coin de la barre latérale et de l&apos;en-tête.
          </p>
        </div>
      </section>

      {/* Personnalisation */}
      <section className="rounded-[1.75rem] border border-border bg-surface p-6 shadow-soft sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
              <Palette aria-hidden className="size-5" />
            </span>
            <div>
              <h2 className="text-[1.05rem] font-semibold tracking-tight">Personnalisation de l&apos;espace</h2>
              <p className="mt-0.5 text-[0.84rem]/relaxed text-muted">
                Widgets, disposition de l&apos;accueil, arrière-plan et matières : tout est modifiable.
              </p>
            </div>
          </div>
          <Button variant="secondary" size="sm" onClick={() => setCustomizeOpen(true)}>
            <Sparkles aria-hidden className="size-4" />
            Widgets &amp; disposition
          </Button>
        </div>

        {/* Navigation */}
        <div className="mt-6">
          <p className="mb-3 text-[0.72rem] font-semibold tracking-[0.12em] text-muted uppercase">Navigation</p>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {(
              [
                { id: "sidebar", label: "Barre latérale", description: "Menu à gauche, réductible en icônes seules.", icon: Sidebar },
                { id: "top", label: "Topbar flottante", description: "Menu flottant en haut, sans barre latérale.", icon: Menu },
              ] as const
            ).map((option) => {
              const active = navMode === option.id;
              const Icon = option.icon;
              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setNavMode(option.id)}
                  className={cn(
                    "flex items-center gap-3 rounded-2xl border p-3.5 text-left transition-all duration-200",
                    active
                      ? "border-primary bg-primary-soft/50 shadow-soft"
                      : "border-border bg-background/40 hover:border-foreground/15 hover:bg-surface-2/50",
                  )}
                >
                  <span
                    className={cn(
                      "grid size-10 shrink-0 place-items-center rounded-xl",
                      active ? "bg-primary text-on-primary" : "bg-surface-2 text-muted",
                    )}
                  >
                    <Icon aria-hidden className="size-4.5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[0.88rem] font-semibold">{option.label}</span>
                    <span className="block text-[0.74rem] text-muted">{option.description}</span>
                  </span>
                  {active && (
                    <span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary text-on-primary">
                      <Check aria-hidden className="size-3" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Arrière-plan */}
        <div className="mt-6 border-t border-border/70 pt-6">
          <p className="mb-3 text-[0.72rem] font-semibold tracking-[0.12em] text-muted uppercase">Arrière-plan</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {BACKGROUNDS.map((preset) => {
              const active = !backgroundImage && backgroundId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setBackgroundId(preset.id);
                    setBackgroundImage(undefined);
                  }}
                  className={cn(
                    "choice-3d flex flex-col gap-2 rounded-2xl border p-2 text-left",
                    active
                      ? "border-primary bg-primary-soft/50"
                      : "border-border bg-background/40 hover:border-foreground/15 hover:bg-surface-2/50",
                  )}
                >
                  <span
                    className="relative block h-12 w-full overflow-hidden rounded-xl border border-border/60"
                    style={{ background: preset.swatch }}
                  >
                    <span aria-hidden className="absolute inset-0 bg-grid opacity-10" />
                    {active && (
                      <span className="absolute top-1.5 right-1.5 grid size-5 place-items-center rounded-full bg-primary text-on-primary">
                        <Check className="size-3" />
                      </span>
                    )}
                  </span>
                  <span className="px-0.5 text-[0.78rem] font-medium">{preset.label}</span>
                </button>
              );
            })}
          </div>
          <p className="mt-2.5 text-[0.76rem] text-muted">
            Pour importer ta propre image d&apos;arrière-plan et régler son opacité, ouvre « Widgets &amp; disposition ».
          </p>
        </div>

        {/* Matières préférées */}
        <div className="mt-6 border-t border-border/70 pt-6">
          <p className="mb-1 text-[0.72rem] font-semibold tracking-[0.12em] text-muted uppercase">Matières préférées</p>
          <p className="mb-3 text-[0.8rem] text-muted">Elles seront mises en avant dans ton espace (8 maximum).</p>
          <div className="flex flex-wrap gap-2">
            {FAVORITE_SUBJECT_OPTIONS.map((name) => {
              const active = favoriteSubjects.includes(name);
              return (
                <button
                  key={name}
                  type="button"
                  onClick={() => toggleFavorite(name)}
                  aria-pressed={active}
                  className={cn(
                    "inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-[0.82rem] font-medium transition-colors",
                    active
                      ? "border-primary bg-primary-soft text-primary-ink"
                      : "border-border bg-background/40 text-muted hover:bg-surface-2 hover:text-foreground",
                  )}
                >
                  {name}
                  {active && <Check aria-hidden className="size-3.5 text-primary" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Renommage des matières */}
        <div className="mt-6 border-t border-border/70 pt-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[0.72rem] font-semibold tracking-[0.12em] text-muted uppercase">
                Renommer mes matières
              </p>
              <p className="mt-1 text-[0.8rem] text-muted">
                Donne le nom que tu veux à chaque matière : il s&apos;affiche partout dans PapillonWeb.
              </p>
            </div>
            {renamedCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  resetSubjectRenames();
                  toast.success("Noms des matières réinitialisés");
                }}
                className="rounded-full px-3 py-1.5 text-[0.78rem] font-medium text-muted transition-colors hover:bg-surface-2 hover:text-foreground"
              >
                Tout réinitialiser ({renamedCount})
              </button>
            )}
          </div>

          {subjectNames.length === 0 ? (
            <p className="mt-4 rounded-2xl border border-dashed border-border bg-background/40 px-4 py-5 text-center text-[0.82rem] text-muted">
              Tes matières apparaîtront ici dès que tes notes seront chargées.
            </p>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {subjectNames.map((baseName) => {
                const value = subjectRenames[baseName] ?? "";
                const Icon = GraduationHat;
                return (
                  <label
                    key={baseName}
                    className="flex items-center gap-3 rounded-2xl border border-border/70 bg-background/40 px-3.5 py-2.5 transition-colors focus-within:border-primary"
                  >
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface-2 text-primary">
                      <Icon aria-hidden className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[0.76rem] font-medium text-muted">{baseName}</span>
                      <input
                        type="text"
                        value={value}
                        onChange={(event) => setSubjectRename(baseName, event.target.value.slice(0, 40))}
                        placeholder={`Nom personnalisé (ex. ${baseName === "Mathématiques" ? "Maths" : baseName})`}
                        maxLength={40}
                        aria-label={`Renommer ${baseName}`}
                        className="mt-0.5 h-7 w-full bg-transparent text-[0.88rem] font-medium outline-none placeholder:font-normal placeholder:text-muted/55"
                      />
                    </span>
                  </label>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Apparence */}
      <section className="rounded-[1.75rem] border border-border bg-surface p-6 shadow-soft sm:p-7">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
            <Sparkles aria-hidden className="size-5" />
          </span>
          <div>
            <h2 className="text-[1.05rem] font-semibold tracking-tight">Thème &amp; couleur d&apos;accent</h2>
            <p className="mt-0.5 text-[0.84rem]/relaxed text-muted">
              Choisis l&apos;ambiance qui te correspond. Tes préférences restent enregistrées dans ce navigateur.
            </p>
          </div>
        </div>

        <div className="mt-6">
          <p className="mb-3 text-[0.72rem] font-semibold tracking-[0.12em] text-muted uppercase">Thème</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {THEME_OPTIONS.map((option) => {
              const active = theme === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setTheme(option.id)}
                  aria-pressed={active}
                  className={cn(
                    "choice-3d flex flex-col gap-2.5 rounded-2xl border p-2.5 text-left",
                    active
                      ? "border-primary bg-primary-soft/50"
                      : "border-border bg-background/40 hover:border-foreground/15 hover:bg-surface-2/50",
                  )}
                >
                  <ThemePreview mode={option.id} />
                  <span className="flex items-center justify-between gap-2 px-1 pb-0.5">
                    <span>
                      <span className="block text-[0.88rem] font-semibold">{option.label}</span>
                      <span className="block text-[0.72rem] text-muted">{option.description}</span>
                    </span>
                    {active && (
                      <span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary text-on-primary">
                        <Check aria-hidden className="size-3" />
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-6 border-t border-border/70 pt-6">
          <p className="mb-3 text-[0.72rem] font-semibold tracking-[0.12em] text-muted uppercase">Couleur d&apos;accent</p>
          <div className="flex flex-wrap gap-2.5">
            {ACCENTS.map((item) => {
              const active = accent === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setAccent(item.id)}
                  aria-pressed={active}
                  className={cn(
                    "choice-3d flex items-center gap-2 rounded-full border p-1 pr-3.5 text-[0.84rem] font-medium",
                    active
                      ? "border-primary bg-primary-soft text-primary-ink"
                      : "border-border bg-background/40 text-muted hover:border-foreground/15 hover:bg-surface-2 hover:text-foreground",
                  )}
                >
                  <span
                    className="grid size-7 place-items-center rounded-full text-white shadow-inner"
                    style={{ backgroundColor: item.color }}
                    aria-hidden
                  >
                    {active && <Check className="size-3.5" />}
                  </span>
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2.5 rounded-2xl border border-dashed border-border bg-background/40 p-4">
            <span className="text-[0.68rem] font-semibold tracking-[0.12em] text-muted uppercase">Aperçu</span>
            <span className="inline-flex h-9 items-center rounded-full bg-primary px-4 text-[0.84rem] font-medium text-on-primary shadow-[0_12px_28px_-14px_color-mix(in_oklab,var(--primary)_85%,transparent)]">
              Bouton principal
            </span>
            <span className="inline-flex h-9 items-center rounded-full bg-primary-soft px-4 text-[0.84rem] font-medium text-primary-ink">
              Badge doux
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary-soft px-3 py-1.5 text-[0.78rem] font-semibold text-primary-ink">
              <Sparkles aria-hidden className="size-3.5" />
              Accent actif
            </span>
          </div>
        </div>
      </section>

      {/* Confidentialité & session */}
      <section className="rounded-[1.75rem] border border-border bg-surface p-6 shadow-soft sm:p-7">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
            <Lock aria-hidden className="size-5" />
          </span>
          <div>
            <h2 className="text-[1.05rem] font-semibold tracking-tight">Confidentialité &amp; session</h2>
            <p className="mt-0.5 text-[0.84rem]/relaxed text-muted">
              PapillonWeb est conçu pour ne garder que le strict nécessaire, le moins longtemps possible.
            </p>
          </div>
        </div>

        <ul className="mt-5 flex flex-col gap-4">
          <PrivacyRow
            icon={Lock}
            title="Session chiffrée"
            description={
              isDemo
                ? "Le mode démo ne contacte aucun serveur : tout fonctionne dans ton navigateur."
                : "Ta session est conservée dans un cookie HttpOnly chiffré en AES-256-GCM. Aucune base de données n'est utilisée."
            }
          />
          <PrivacyRow
            icon={Clock}
            title="Défis 2FA éphémères"
            description="Les codes PIN, notifications et questions de sécurité vivent en mémoire pendant 10 minutes maximum, puis sont oubliés."
          />
          <PrivacyRow
            icon={Ghost}
            title="Aucun mot de passe stocké"
            description="Tes identifiants servent uniquement à ouvrir la session auprès de ton service scolaire. Ils ne sont jamais enregistrés."
          />
        </ul>

        <div className="mt-6 flex flex-col gap-2.5 border-t border-border/70 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[0.78rem] text-muted">
            {isDemo ? "Démo locale · aucune donnée réelle" : `Connecté avec ${provider.label} · session chiffrée`}
          </p>
          <div className="flex flex-wrap gap-2.5">
            <Button variant="secondary" size="sm" loading={refreshing} onClick={() => void handleRefresh()}>
              Actualiser mes données
            </Button>
            <Button
              variant="secondary"
              size="sm"
              className="text-rose-600 hover:bg-rose-500/10 dark:text-rose-300"
              onClick={() => void handleLogout()}
            >
              <Logout aria-hidden className="size-4" />
              {isDemo ? "Quitter la démo" : "Se déconnecter"}
            </Button>
          </div>
        </div>
      </section>

      {/* À propos */}
      <section className="flex flex-col gap-4 rounded-[1.75rem] border border-border bg-surface p-6 shadow-soft sm:flex-row sm:items-center sm:justify-between sm:p-7">
        <div className="flex items-center gap-3.5">
          <BrandLockup logoClassName="h-6 shrink-0 text-foreground" />
          <div>
            <p className="text-[0.9rem] font-semibold">PapillonWeb Client · v1.4.0</p>
            <p className="mt-0.5 text-[0.8rem]/relaxed text-muted">
              Projet indépendant non officiel, inspiré de Papillon, construit avec Next.js, React, Tailwind CSS et les
              bibliothèques open source de l&apos;écosystème Papillon.
            </p>
          </div>
        </div>
        <Link
          href="/"
          className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-border bg-background/40 px-4 text-[0.82rem] font-medium transition-colors hover:bg-surface-2"
        >
          Retour au site
          <ArrowRight aria-hidden className="size-4" />
        </Link>
      </section>

      <ProfileDialog open={profileOpen} onOpenChange={setProfileOpen} />
      <CustomizeDialog open={customizeOpen} onOpenChange={setCustomizeOpen} />
    </div>
  );
}

function ProfileTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-border/70 bg-background/40 px-4 py-3">
      <p className="text-[0.66rem] font-semibold tracking-[0.1em] text-muted uppercase">{label}</p>
      <p className="mt-0.5 truncate text-[0.9rem] font-medium">{value}</p>
    </div>
  );
}

function PrivacyRow({
  icon: Icon,
  title,
  description,
}: {
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  title: string;
  description: string;
}) {
  return (
    <li className="flex items-start gap-3.5">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-surface-2 text-primary">
        <Icon aria-hidden className="size-4.5" />
      </span>
      <div className="min-w-0">
        <p className="text-[0.9rem] font-semibold">{title}</p>
        <p className="mt-0.5 text-[0.82rem]/relaxed text-muted">{description}</p>
      </div>
    </li>
  );
}

function ThemePreview({ mode }: { mode: ThemeMode }) {
  const light = (
    <span className="flex h-full w-full flex-col gap-1.5 bg-[#f2f5f4] p-2.5">
      <span className="flex items-center gap-1.5">
        <span className="size-2 rounded-full bg-[#29947A]" />
        <span className="h-1.5 w-8 rounded-full bg-black/15" />
        <span className="ml-auto h-2 w-2 rounded-full bg-black/10" />
      </span>
      <span className="flex flex-1 gap-1.5">
        <span className="w-4 rounded-md bg-white shadow-sm" />
        <span className="flex flex-1 flex-col gap-1.5">
          <span className="flex flex-1 gap-1.5">
            <span className="flex-1 rounded-md bg-white shadow-sm" />
            <span className="flex-1 rounded-md bg-white shadow-sm" />
          </span>
          <span className="h-2.5 w-2/3 rounded-full bg-[#29947A]" />
        </span>
      </span>
    </span>
  );

  const dark = (
    <span className="flex h-full w-full flex-col gap-1.5 bg-[#07110f] p-2.5">
      <span className="flex items-center gap-1.5">
        <span className="size-2 rounded-full bg-[#3CB291]" />
        <span className="h-1.5 w-8 rounded-full bg-white/20" />
        <span className="ml-auto h-2 w-2 rounded-full bg-white/12" />
      </span>
      <span className="flex flex-1 gap-1.5">
        <span className="w-4 rounded-md bg-[#13201d] shadow-sm" />
        <span className="flex flex-1 flex-col gap-1.5">
          <span className="flex flex-1 gap-1.5">
            <span className="flex-1 rounded-md bg-[#13201d] shadow-sm" />
            <span className="flex-1 rounded-md bg-[#13201d] shadow-sm" />
          </span>
          <span className="h-2.5 w-2/3 rounded-full bg-[#3CB291]" />
        </span>
      </span>
    </span>
  );

  return (
    <span className="block h-[88px] w-full overflow-hidden rounded-xl border border-border/70" aria-hidden>
      {mode === "light" && light}
      {mode === "dark" && dark}
      {mode === "system" && (
        <span className="relative block h-full w-full">
          {light}
          <span className="absolute inset-0 block" style={{ clipPath: "polygon(58% 0, 100% 0, 100% 100%, 38% 100%)" }}>
            {dark}
          </span>
        </span>
      )}
    </span>
  );
}
