"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  Lock,
  Palette,
  Sparkles,
  Upload,
} from "@getpapillon/papicons";
import { toast } from "sonner";
import { BrandLockup } from "@/components/brand/brand-lockup";
import { Button } from "@/components/ui/button";
import { CustomAvatar } from "@/components/ui/custom-avatar";
import { AmbientBackdrop } from "@/components/ui/ambient-backdrop";
import { LoadingScreen } from "@/components/ui/loading-screen";
import { ACCENTS, THEME_OPTIONS } from "@/lib/appearance";
import {
  BACKGROUNDS,
  FAVORITE_SUBJECT_OPTIONS,
  PROFILE_AVATARS,
  PROFILE_BANNERS,
} from "@/lib/customization";
import { easeOutPapillon } from "@/lib/motion";
import { getSubjectMeta, hexToRgba } from "@/lib/subjects";
import { cn } from "@/lib/utils";
import { useCustomizationStore } from "@/stores/use-customization-store";
import { useDemoStore } from "@/stores/use-demo-store";
import { useUiStore } from "@/stores/use-ui-store";

const STEP_TITLES = ["Bienvenue", "Ton profil", "Ton thème", "Tes matières", "Ton ambiance"];
const TOTAL_STEPS = STEP_TITLES.length;

export function OnboardingFlow() {
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const profile = useCustomizationStore((state) => state.profile);
  const completeOnboarding = useCustomizationStore((state) => state.completeOnboarding);
  const setProfile = useCustomizationStore((state) => state.setProfile);
  const favoriteSubjects = useCustomizationStore((state) => state.favoriteSubjects);
  const setFavoriteSubjects = useCustomizationStore((state) => state.setFavoriteSubjects);
  const backgroundId = useCustomizationStore((state) => state.backgroundId);
  const setBackgroundId = useCustomizationStore((state) => state.setBackgroundId);
  const theme = useUiStore((state) => state.theme);
  const accent = useUiStore((state) => state.accent);
  const setTheme = useUiStore((state) => state.setTheme);
  const setAccent = useUiStore((state) => state.setAccent);

  const [checking, setChecking] = useState(true);
  const [step, setStep] = useState(0);
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [username, setUsername] = useState(profile.username);
  const [bio, setBio] = useState(profile.bio);
  const [avatarDataUrl, setAvatarDataUrl] = useState<string | undefined>(profile.avatarDataUrl ?? PROFILE_AVATARS[0].src);
  const fileRef = useRef<HTMLInputElement>(null);

  // Vérifie qu'une session (réelle ou démo) est bien ouverte.
  useEffect(() => {
    if (useDemoStore.getState().enabled) {
      setChecking(false);
      return;
    }
    let cancelled = false;
    fetch("/api/auth/session", { credentials: "same-origin", cache: "no-store" })
      .then((response) => response.json())
      .then((body: { authenticated?: boolean }) => {
        if (cancelled) return;
        if (body.authenticated) setChecking(false);
        else router.replace("/login");
      })
      .catch(() => {
        if (!cancelled) setChecking(false);
      });
    return () => {
      cancelled = true;
    };
  }, [router]);

  function handleAvatarFile(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Choisis une image", { description: "PNG, JPG, WebP ou GIF." });
      return;
    }
    if (file.size > 2.5 * 1024 * 1024) {
      toast.error("Image trop lourde", { description: "Choisis une image de moins de 2,5 Mo." });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setAvatarDataUrl(reader.result);
    };
    reader.readAsDataURL(file);
  }

  function toggleSubject(name: string) {
    if (favoriteSubjects.includes(name)) {
      setFavoriteSubjects(favoriteSubjects.filter((item) => item !== name));
    } else if (favoriteSubjects.length < 8) {
      setFavoriteSubjects([...favoriteSubjects, name]);
    } else {
      toast.info("Maximum 8 matières", { description: "Retire une matière pour en ajouter une autre." });
    }
  }

  function goNext() {
    if (step < TOTAL_STEPS - 1) setStep((value) => value + 1);
  }

  function goBack() {
    if (step > 0) setStep((value) => value - 1);
  }

  function finish() {
    completeOnboarding({
      displayName: displayName.trim(),
      username: username.trim(),
      bio: bio.trim(),
      avatarEmoji: profile.avatarEmoji,
      avatarDataUrl,
      banner: profile.banner ?? 0,
      status: profile.status ?? "",
    });
    setProfile({ displayName: displayName.trim(), username: username.trim() });
    toast.success("Ton espace est prêt", {
      description: "Tout est modifiable à tout moment depuis les paramètres.",
    });
    router.replace("/app");
  }

  if (checking) {
    return <LoadingScreen label="On prépare ton espace…" duration={1400} />;
  }

  const initialsName = displayName.trim() || "Toi";
  const pseudo = username.trim() || "moi";
  const transition = { duration: 0.32, ease: easeOutPapillon };

  return (
    <div className="relative isolate min-h-dvh overflow-hidden">
      {/* Décor */}
      <AmbientBackdrop className="fixed inset-0 -z-10" />

      <div className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col px-4 py-5 sm:px-6 sm:py-7">
        {/* En-tête */}
        <header className="flex items-center justify-between gap-3">
          <Link href="/" aria-label="PapillonWeb, accueil" className="transition-opacity hover:opacity-80">
            <BrandLockup logoClassName="h-6 text-foreground" />
          </Link>
          <div className="flex items-center gap-2.5">
            <span className="hidden text-[0.76rem] font-medium text-muted sm:inline">
              Étape {step + 1} sur {TOTAL_STEPS}
            </span>
            <button
              type="button"
              onClick={finish}
              className="rounded-full px-3 py-1.5 text-[0.78rem] font-medium text-muted transition-colors hover:bg-surface-2 hover:text-foreground"
            >
              Passer
            </button>
          </div>
        </header>

        {/* Progression */}
        <div className="mt-5 flex items-center gap-1.5" aria-hidden>
          {STEP_TITLES.map((title, index) => (
            <span
              key={title}
              className={cn(
                "h-1.5 flex-1 rounded-full transition-all duration-500",
                index <= step ? "bg-primary" : "bg-surface-2",
              )}
            />
          ))}
        </div>

        <div className="flex flex-1 flex-col justify-center py-6">
          <div className="relative overflow-hidden rounded-[2rem] border border-border bg-surface shadow-lifted">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={step}
                initial={reduceMotion ? false : { opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -12 }}
                transition={transition}
                className="flex flex-col gap-6 p-6 sm:p-9"
              >
                {step === 0 && (
                  <>
                    <div className="flex flex-col items-start gap-4">
                      <span className="grid size-14 place-items-center rounded-2xl bg-primary text-on-primary shadow-[0_18px_36px_-18px_var(--primary)]">
                        <Sparkles aria-hidden className="size-7" />
                      </span>
                      <div>
                        <p className="text-[0.72rem] font-semibold tracking-[0.14em] text-primary uppercase">
                          Bienvenue sur PapillonWeb
                        </p>
                        <h1 className="mt-1.5 text-[1.9rem] leading-[1.08] font-semibold tracking-[-0.03em] text-balance sm:text-[2.35rem]">
                          Ton espace, exactement comme tu le veux.
                        </h1>
                        <p className="mt-3 max-w-xl text-[0.96rem]/relaxed text-muted">
                          Quelques réglages rapides pour créer un espace rien qu&apos;à toi : ton profil, tes couleurs,
                          tes matières préférées et l&apos;ambiance de ton tableau de bord.
                        </p>
                      </div>
                    </div>

                    <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                      {[
                        { icon: Upload, title: "Un profil façon Discord", text: "Nom, pseudo, avatar et bio : ton identité remplace ton vrai nom." },
                        { icon: Palette, title: "Tout est personnalisable", text: "Thème, accent, arrière-plan, widgets, disposition et matières." },
                        { icon: Bookmark, title: "Pensé pour t'aider", text: "Pense-bêtes, rappels, agenda perso, assistant IA et flashcards." },
                      ].map((item) => {
                        const Icon = item.icon;
                        return (
                          <li key={item.title} className="rounded-2xl border border-border/70 bg-background/40 p-4">
                            <span className="grid size-9 place-items-center rounded-xl bg-primary-soft text-primary">
                              <Icon aria-hidden className="size-4.5" />
                            </span>
                            <p className="mt-3 text-[0.88rem] leading-tight font-semibold">{item.title}</p>
                            <p className="mt-1 text-[0.78rem]/relaxed text-muted">{item.text}</p>
                          </li>
                        );
                      })}
                    </ul>

                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <p className="inline-flex items-center gap-2 text-[0.78rem] text-muted">
                        <Lock aria-hidden className="size-3.5 text-primary" />
                        Tes réponses restent dans ce navigateur. Aucun mot de passe n&apos;est jamais stocké.
                      </p>
                      <Button size="lg" onClick={goNext} className="shrink-0">
                        Commencer
                        <ArrowRight aria-hidden className="size-4.5" />
                      </Button>
                    </div>
                  </>
                )}

                {step === 1 && (
                  <>
                    <StepTitle
                      eyebrow="Étape 2 · Ton profil"
                      title="Comment veux-tu qu'on t'appelle ?"
                      description="Ton vrai nom et ton établissement restent discrets. Ce profil s'affiche à la place dans toute l'application."
                    />

                    {/* Aperçu */}
                    <div className="overflow-hidden rounded-2xl border border-border bg-background/40">
                      <div className="relative h-20" style={{ background: PROFILE_BANNERS[(profile.banner ?? 0) % PROFILE_BANNERS.length] }}>
                        <div aria-hidden className="absolute inset-0 bg-grid opacity-10" />
                      </div>
                      <div className="flex items-end gap-3 px-4 pb-4">
                        <CustomAvatar
                          src={avatarDataUrl}
                          className="-mt-7 size-16 ring-4 ring-surface"
                        />
                        <div className="min-w-0 flex-1 pt-2">
                          <p className="truncate text-[0.98rem] leading-tight font-semibold">{initialsName}</p>
                          <p className="truncate text-[0.78rem] text-muted">@{pseudo}</p>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <label className="flex flex-col gap-1.5">
                        <span className="px-1 text-[0.8rem] font-medium">Prénom ou nom affiché</span>
                        <input
                          type="text"
                          value={displayName}
                          onChange={(event) => setDisplayName(event.target.value.slice(0, 32))}
                          placeholder="Ex. Léa, Alex, Luna…"
                          maxLength={32}
                          className="h-11 rounded-2xl border border-border bg-background/40 px-4 text-[0.9rem] outline-none transition-[border-color,box-shadow] placeholder:text-muted/55 focus:border-primary focus:shadow-[0_0_0_3px_color-mix(in_oklab,var(--primary)_14%,transparent)]"
                        />
                      </label>
                      <label className="flex flex-col gap-1.5">
                        <span className="px-1 text-[0.8rem] font-medium">Pseudo</span>
                        <div className="relative">
                          <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-[0.9rem] text-muted">@</span>
                          <input
                            type="text"
                            value={username}
                            onChange={(event) => setUsername(event.target.value.replace(/\s+/g, "").replace(/^@/, "").slice(0, 24))}
                            placeholder="lea.btf"
                            maxLength={24}
                            className="h-11 w-full rounded-2xl border border-border bg-background/40 pr-4 pl-8 text-[0.9rem] outline-none transition-[border-color,box-shadow] placeholder:text-muted/55 focus:border-primary focus:shadow-[0_0_0_3px_color-mix(in_oklab,var(--primary)_14%,transparent)]"
                          />
                        </div>
                      </label>
                    </div>

                    <div>
                      <p className="mb-2 text-[0.8rem] font-medium">Choisis une photo de profil</p>
                      <div className="flex flex-wrap items-center gap-2">
                        {PROFILE_AVATARS.map((photo) => {
                          const active = avatarDataUrl === photo.src;
                          return (
                            <button
                              key={photo.src}
                              type="button"
                              aria-label={photo.label}
                              aria-pressed={active}
                              onClick={() => setAvatarDataUrl(photo.src)}
                              className={cn(
                                "choice-3d relative size-12 overflow-hidden rounded-full border-2",
                                active
                                  ? "scale-105 border-primary ring-2 ring-primary/30"
                                  : "border-border hover:border-foreground/30 hover:scale-105",
                              )}
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={photo.src} alt="" className="size-full object-cover" />
                            </button>
                          );
                        })}
                        <button
                          type="button"
                          onClick={() => fileRef.current?.click()}
                          className="inline-flex h-12 items-center gap-1.5 rounded-full border border-dashed border-border bg-background/40 px-4 text-[0.78rem] font-medium text-muted transition-colors hover:border-primary/40 hover:bg-primary-soft/40 hover:text-foreground"
                        >
                          <Upload aria-hidden className="size-3.5 text-primary" />
                          Importer une photo
                        </button>
                        <input
                          ref={fileRef}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(event) => {
                            handleAvatarFile(event.target.files?.[0]);
                            event.target.value = "";
                          }}
                        />
                      </div>
                    </div>

                    <label className="flex flex-col gap-1.5">
                      <span className="px-1 text-[0.8rem] font-medium">
                        Une petite présentation <span className="font-normal text-muted">(facultatif)</span>
                      </span>
                      <textarea
                        value={bio}
                        onChange={(event) => setBio(event.target.value.slice(0, 160))}
                        rows={2}
                        placeholder="Ex. En terminale, fan de SVT et de musique"
                        className="w-full resize-none rounded-2xl border border-border bg-background/40 px-4 py-3 text-[0.88rem]/relaxed outline-none transition-[border-color,box-shadow] placeholder:text-muted/55 focus:border-primary focus:shadow-[0_0_0_3px_color-mix(in_oklab,var(--primary)_14%,transparent)]"
                      />
                    </label>
                  </>
                )}

                {step === 2 && (
                  <>
                    <StepTitle
                      eyebrow="Étape 3 · Ton thème"
                      title="Choisis l'ambiance qui te ressemble"
                      description="Clair, sombre ou automatique, avec la couleur d'accent de ton choix. Tout s'applique immédiatement."
                    />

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
                                ? "border-primary bg-primary-soft/50 shadow-soft"
                                : "border-border bg-background/40 hover:border-foreground/15 hover:bg-surface-2/50",
                            )}
                          >
                            <ThemeThumb mode={option.id} />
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

                    <div>
                      <p className="mb-3 text-[0.8rem] font-medium">Couleur d&apos;accent</p>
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
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-dashed border-border bg-background/40 p-4">
                      <span className="text-[0.68rem] font-semibold tracking-[0.12em] text-muted uppercase">Aperçu</span>
                      <span className="inline-flex h-9 items-center rounded-full bg-primary px-4 text-[0.84rem] font-medium text-on-primary shadow-[0_12px_28px_-14px_color-mix(in_oklab,var(--primary)_85%,transparent)]">
                        Bouton principal
                      </span>
                      <span className="inline-flex h-9 items-center rounded-full bg-primary-soft px-4 text-[0.84rem] font-medium text-primary-ink">
                        Badge doux
                      </span>
                    </div>
                  </>
                )}

                {step === 3 && (
                  <>
                    <StepTitle
                      eyebrow="Étape 4 · Tes matières"
                      title="Quelles matières préfères-tu ?"
                      description="Choisis-en jusqu'à 8 : elles seront mises en avant dans ton espace. Tu pourras les changer plus tard."
                    />

                    <div className="flex flex-wrap gap-2">
                      {FAVORITE_SUBJECT_OPTIONS.map((name) => {
                        const meta = getSubjectMeta(name);
                        const active = favoriteSubjects.includes(name);
                        return (
                          <button
                            key={name}
                            type="button"
                            onClick={() => toggleSubject(name)}
                            aria-pressed={active}
                            className={cn(
                              "choice-3d inline-flex h-10 items-center gap-2 rounded-full border px-3.5 text-[0.84rem] font-medium",
                              active
                                ? "border-primary bg-primary-soft text-primary-ink shadow-soft"
                                : "border-border bg-background/40 text-muted hover:border-foreground/15 hover:bg-surface-2 hover:text-foreground",
                            )}
                          >
                            <span
                              className="grid size-6 place-items-center rounded-lg text-[0.82rem]"
                              style={{ backgroundColor: hexToRgba(meta.color, 0.14) }}
                              aria-hidden
                            >
                              {meta.emoji}
                            </span>
                            {name}
                            {active && <Check aria-hidden className="size-3.5 text-primary" />}
                          </button>
                        );
                      })}
                    </div>

                    <p className="text-[0.78rem] text-muted">
                      {favoriteSubjects.length === 0
                        ? "Aucune matière sélectionnée pour l'instant — c'est facultatif."
                        : `${favoriteSubjects.length} matière${favoriteSubjects.length > 1 ? "s" : ""} sélectionnée${favoriteSubjects.length > 1 ? "s" : ""} : ${favoriteSubjects.join(", ")}.`}
                    </p>
                  </>
                )}

                {step === 4 && (
                  <>
                    <StepTitle
                      eyebrow="Étape 5 · Ton ambiance"
                      title="Dernière touche : l'arrière-plan"
                      description="Une ambiance discrète derrière tes cartes. Tu pourras aussi importer ta propre image depuis Personnaliser."
                    />

                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                      {BACKGROUNDS.map((preset) => {
                        const active = backgroundId === preset.id;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => setBackgroundId(preset.id)}
                            aria-pressed={active}
                            className={cn(
                              "choice-3d flex flex-col gap-2 rounded-2xl border p-2 text-left",
                              active
                                ? "border-primary bg-primary-soft/50 shadow-soft"
                                : "border-border bg-background/40 hover:border-foreground/15 hover:bg-surface-2/50",
                            )}
                          >
                            <span
                              className="relative block h-16 w-full overflow-hidden rounded-xl border border-border/60"
                              style={{ background: preset.swatch }}
                            >
                              <span aria-hidden className="absolute inset-0 bg-grid opacity-10" />
                              {active && (
                                <span className="absolute top-1.5 right-1.5 grid size-5 place-items-center rounded-full bg-primary text-on-primary shadow-soft">
                                  <Check className="size-3" />
                                </span>
                              )}
                            </span>
                            <span className="px-0.5 text-[0.8rem] font-medium">{preset.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-start gap-3 rounded-2xl border border-primary/20 bg-primary-soft/60 px-4 py-3.5 text-[0.84rem]/relaxed text-primary-ink">
                      <Sparkles aria-hidden className="mt-0.5 size-4.5 shrink-0" />
                      <p>
                        C&apos;est prêt ! Tu pourras à tout moment changer ton profil, tes matières, tes widgets,
                        l&apos;arrière-plan et tes couleurs depuis <span className="font-semibold">Paramètres → Personnalisation</span>.
                      </p>
                    </div>
                  </>
                )}

                {/* Pied d'étape */}
                {step > 0 && (
                  <div className="flex items-center justify-between gap-2.5 border-t border-border pt-5">
                    <Button variant="ghost" size="sm" onClick={goBack}>
                      <ArrowLeft aria-hidden className="size-4" />
                      Précédent
                    </Button>
                    <div className="flex items-center gap-2">
                      {(step === 1 || step === 3) && (
                        <button
                          type="button"
                          onClick={goNext}
                          className="rounded-full px-3 py-2 text-[0.82rem] font-medium text-muted transition-colors hover:bg-surface-2 hover:text-foreground"
                        >
                          Passer
                        </button>
                      )}
                      {step < TOTAL_STEPS - 1 ? (
                        <Button onClick={goNext}>
                          Continuer
                          <ArrowRight aria-hidden className="size-4" />
                        </Button>
                      ) : (
                        <Button onClick={finish}>
                          C&apos;est parti
                          <Sparkles aria-hidden className="size-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </div>

          <p className="mt-5 text-center text-[0.74rem] text-muted">
            {STEP_TITLES[step]} · {step + 1} / {TOTAL_STEPS} — PapillonWeb, projet indépendant non officiel
          </p>
        </div>
      </div>
    </div>
  );
}

function StepTitle({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return (
    <div>
      <p className="text-[0.72rem] font-semibold tracking-[0.14em] text-primary uppercase">{eyebrow}</p>
      <h1 className="mt-1.5 text-[1.65rem] leading-[1.1] font-semibold tracking-[-0.03em] text-balance sm:text-[2rem]">
        {title}
      </h1>
      <p className="mt-2 max-w-xl text-[0.92rem]/relaxed text-muted">{description}</p>
    </div>
  );
}

function ThemeThumb({ mode }: { mode: "light" | "dark" | "system" }) {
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
    <span className="block h-[86px] w-full overflow-hidden rounded-xl border border-border/70" aria-hidden>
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
