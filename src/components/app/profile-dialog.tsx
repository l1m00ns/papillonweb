"use client";

import { useRef } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Gears, Palette, Upload } from "@getpapillon/papicons";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { CustomAvatar } from "@/components/ui/custom-avatar";
import { PROFILE_AVATARS, PROFILE_BANNERS } from "@/lib/customization";
import { INPUT_BASE, INPUT_WRAPPER } from "@/components/login/login-ui";
import { cn } from "@/lib/utils";
import { useCustomizationStore } from "@/stores/use-customization-store";

interface ProfileDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Profil personnalisé façon Discord : nom affiché, pseudo, bannière, avatar et bio. */
export function ProfileDialog({ open, onOpenChange }: ProfileDialogProps) {
  const profile = useCustomizationStore((state) => state.profile);
  const setProfile = useCustomizationStore((state) => state.setProfile);
  const fileRef = useRef<HTMLInputElement>(null);

  function handleAvatarFile(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Choisis une image", { description: "Formats acceptés : PNG, JPG, WebP, GIF." });
      return;
    }
    if (file.size > 2.5 * 1024 * 1024) {
      toast.error("Image trop lourde", { description: "Choisis une image de moins de 2,5 Mo." });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setProfile({ avatarDataUrl: reader.result });
        toast.success("Avatar mis à jour");
      }
    };
    reader.readAsDataURL(file);
  }

  const banner = PROFILE_BANNERS[(profile.banner ?? 0) % PROFILE_BANNERS.length];

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      hideHeader
      title="Mon profil"
      description="Personnalise ton profil PapillonWeb : il s'affiche à la place de ton identité scolaire."
      className="max-w-lg"
    >
      <div>
        {/* Bannière */}
        <div className="relative h-32 overflow-hidden" style={{ background: banner }}>
          <div aria-hidden className="absolute inset-0 bg-grid opacity-10" />
          <div aria-hidden className="absolute -top-10 -right-8 size-44 rounded-full bg-white/15 blur-2xl" />
          <button
            type="button"
            onClick={() => setProfile({ banner: ((profile.banner ?? 0) + 1) % PROFILE_BANNERS.length })}
            className="absolute right-4 bottom-3 inline-flex h-8 items-center gap-1.5 rounded-full border border-white/20 bg-black/25 px-3 text-[0.74rem] font-medium text-white backdrop-blur-md transition-colors hover:bg-black/40"
          >
            <Palette aria-hidden className="size-3.5" />
            Changer la bannière
          </button>
        </div>

        <div className="px-6 pb-6">
          {/* Avatar */}
          <div className="-mt-11 flex items-end gap-3">
            <div className="relative">
              <CustomAvatar
                emoji={profile.avatarEmoji}
                src={profile.avatarDataUrl}
                className="size-22 text-4xl ring-4 ring-surface"
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                aria-label="Importer une photo de profil"
                className="btn-bloom absolute -right-1 -bottom-1 grid size-8 place-items-center rounded-full border-2 border-surface bg-primary text-on-primary transition-transform hover:scale-105"
              >
                <Upload aria-hidden className="size-3.5" />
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
            <div className="min-w-0 flex-1 pb-1">
              <p className="truncate text-[1.05rem] leading-tight font-semibold tracking-tight">
                {profile.displayName.trim() || "Mon profil"}
              </p>
              <p className="truncate text-[0.82rem] text-muted">@{profile.username.trim() || "moi"}</p>
            </div>
          </div>

          {/* Photos de profil */}
          <div className="mt-4">
            <p className="mb-2 text-[0.7rem] font-semibold tracking-[0.12em] text-muted uppercase">Choisis une photo</p>
            <div className="flex flex-wrap items-center gap-2">
              {PROFILE_AVATARS.map((photo) => {
                const active = profile.avatarDataUrl === photo.src;
                return (
                  <button
                    key={photo.src}
                    type="button"
                    aria-label={photo.label}
                    aria-pressed={active}
                    onClick={() => setProfile({ avatarDataUrl: photo.src })}
                    className={cn(
                      "choice-3d relative size-11 overflow-hidden rounded-full border-2",
                      active
                        ? "scale-105 border-primary ring-2 ring-primary/30"
                        : "border-border hover:scale-105 hover:border-foreground/30",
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
                className="inline-flex h-11 items-center gap-1.5 rounded-full border border-dashed border-border bg-background/40 px-3.5 text-[0.76rem] font-medium text-muted transition-colors hover:border-primary/40 hover:bg-primary-soft/40 hover:text-foreground"
              >
                <Upload aria-hidden className="size-3.5 text-primary" />
                Importer
              </button>
            </div>
          </div>

          {/* Champs */}
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5">
              <span className="px-1 text-[0.8rem] font-medium">Nom affiché</span>
              <div className={cn(INPUT_WRAPPER, "bg-background/40")}>
                <input
                  type="text"
                  value={profile.displayName}
                  onChange={(event) => setProfile({ displayName: event.target.value.slice(0, 32) })}
                  placeholder="Ex. Léa"
                  className={cn(INPUT_BASE, "h-11 text-sm")}
                />
              </div>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="px-1 text-[0.8rem] font-medium">Pseudo</span>
              <div className={cn(INPUT_WRAPPER, "bg-background/40")}>
                <span className="pointer-events-none absolute left-4 text-sm text-muted">@</span>
                <input
                  type="text"
                  value={profile.username}
                  onChange={(event) =>
                    setProfile({ username: event.target.value.replace(/\s+/g, "").replace(/^@/, "").slice(0, 24) })
                  }
                  placeholder="lea.btf"
                  className={cn(INPUT_BASE, "h-11 pl-8 text-sm")}
                />
              </div>
            </label>
          </div>

          <label className="mt-3 flex flex-col gap-1.5">
            <span className="px-1 text-[0.8rem] font-medium">Statut</span>
            <div className={cn(INPUT_WRAPPER, "bg-background/40")}>
              <span className="pointer-events-none absolute left-4 size-2 rounded-full bg-primary" />
              <input
                type="text"
                value={profile.status}
                onChange={(event) => setProfile({ status: event.target.value.slice(0, 60) })}
                placeholder="En pleine révision"
                className={cn(INPUT_BASE, "h-11 pl-9 text-sm")}
              />
            </div>
          </label>

          <label className="mt-3 flex flex-col gap-1.5">
            <span className="px-1 text-[0.8rem] font-medium">Petite présentation</span>
            <textarea
              value={profile.bio}
              onChange={(event) => setProfile({ bio: event.target.value.slice(0, 190) })}
              rows={3}
              placeholder="Quelques mots sur toi, tes matières préférées, tes objectifs…"
              className="w-full resize-none rounded-2xl border border-border bg-background/40 px-4 py-3 text-sm leading-relaxed outline-none transition-[border-color,box-shadow] placeholder:text-muted/55 focus:border-primary focus:shadow-[0_0_0_4px_color-mix(in_oklab,var(--primary)_14%,transparent)]"
            />
          </label>
          <p className="mt-1.5 px-1 text-[0.72rem] text-muted">
            Ton profil reste dans ce navigateur. Ton nom et ton établissement réels ne s&apos;affichent jamais en
            grand dans l&apos;application.
          </p>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2.5 border-t border-border pt-4">
            <Link
              href="/app/parametres"
              onClick={() => onOpenChange(false)}
              className="inline-flex h-10 items-center gap-2 rounded-full px-3.5 text-[0.84rem] font-medium text-muted transition-colors hover:bg-surface-2 hover:text-foreground"
            >
              <Gears aria-hidden className="size-4" />
              Tous les paramètres
            </Link>
            <Button size="sm" onClick={() => onOpenChange(false)}>
              Terminé
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
