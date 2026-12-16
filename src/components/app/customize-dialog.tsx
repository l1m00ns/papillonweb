"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import {
  ArrowDown,
  ArrowUp,
  Check,
  DotsHorizontal,
  Grid,
  List,
  Menu,
  Palette,
  Plus,
  Sidebar,
  Trash,
  Upload,
} from "@getpapillon/papicons";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import {
  BACKGROUNDS,
  WIDGETS,
  WIDGET_SPAN_OPTIONS,
  type NavMode,
  type WidgetId,
  type WidgetSpan,
} from "@/lib/customization";
import { cn } from "@/lib/utils";
import { useCustomizationStore } from "@/stores/use-customization-store";

interface CustomizeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEditHome?: () => void;
}

/** Personnalisation complète de l'accueil : navigation, disposition, widgets (glisser-déposer + grille rapide) et arrière-plan. */
export function CustomizeDialog({ open, onOpenChange, onEditHome }: CustomizeDialogProps) {
  const widgets = useCustomizationStore((state) => state.widgets);
  const widgetSpans = useCustomizationStore((state) => state.widgetSpans);
  const layoutMode = useCustomizationStore((state) => state.layoutMode);
  const navMode = useCustomizationStore((state) => state.navMode);
  const backgroundId = useCustomizationStore((state) => state.backgroundId);
  const backgroundImage = useCustomizationStore((state) => state.backgroundImage);
  const backgroundOpacity = useCustomizationStore((state) => state.backgroundOpacity);
  const toggleWidget = useCustomizationStore((state) => state.toggleWidget);
  const moveWidget = useCustomizationStore((state) => state.moveWidget);
  const reorderWidgets = useCustomizationStore((state) => state.reorderWidgets);
  const setWidgetSpan = useCustomizationStore((state) => state.setWidgetSpan);
  const setLayoutMode = useCustomizationStore((state) => state.setLayoutMode);
  const setNavMode = useCustomizationStore((state) => state.setNavMode);
  const setBackgroundId = useCustomizationStore((state) => state.setBackgroundId);
  const setBackgroundImage = useCustomizationStore((state) => state.setBackgroundImage);
  const setBackgroundOpacity = useCustomizationStore((state) => state.setBackgroundOpacity);
  const resetWidgets = useCustomizationStore((state) => state.resetWidgets);
  const fileRef = useRef<HTMLInputElement>(null);
  const [draggedId, setDraggedId] = useState<WidgetId | null>(null);
  const [overId, setOverId] = useState<WidgetId | null>(null);

  const hidden = WIDGETS.filter((widget) => !widgets.includes(widget.id));
  const enabledDefs = widgets
    .map((id) => WIDGETS.find((widget) => widget.id === id))
    .filter((widget): widget is (typeof WIDGETS)[number] => Boolean(widget));

  function spanOf(id: WidgetId): WidgetSpan {
    return widgetSpans[id] ?? WIDGETS.find((widget) => widget.id === id)?.span ?? 6;
  }

  function handleDrop(target: WidgetId, source?: WidgetId | null) {
    const from = source ?? draggedId;
    if (from && from !== target) reorderWidgets(from, target);
    setDraggedId(null);
    setOverId(null);
  }

  function handleImage(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Choisis une image", { description: "Formats acceptés : PNG, JPG, WebP, GIF." });
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      toast.error("Image trop lourde", { description: "Choisis une image de moins de 4 Mo." });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setBackgroundImage(reader.result);
        toast.success("Arrière-plan mis à jour");
      }
    };
    reader.readAsDataURL(file);
  }

  function resetAll() {
    resetWidgets();
    setBackgroundId("violet");
    setBackgroundImage(undefined);
    setBackgroundOpacity(0.55);
    toast.success("Personnalisation réinitialisée");
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Personnaliser mon espace"
      description="Navigation, disposition, widgets à glisser-déposer et arrière-plan. Tout est enregistré dans ce navigateur."
      className="max-w-3xl"
    >
      <div className="flex flex-col gap-6 px-6 py-5">
        {/* Navigation */}
        <section>
          <p className="mb-2.5 text-[0.72rem] font-semibold tracking-[0.12em] text-muted uppercase">Navigation</p>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {(
              [
                { id: "sidebar", label: "Barre latérale", description: "Le menu classique à gauche, réductible.", icon: Sidebar },
                { id: "top", label: "Topbar flottante", description: "Un menu flottant en haut, sans sidebar.", icon: Menu },
              ] as Array<{ id: NavMode; label: string; description: string; icon: typeof Sidebar }>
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
                    "choice-3d flex items-center gap-3 rounded-2xl border p-3.5 text-left",
                    active
                      ? "border-primary bg-primary-soft/60 shadow-soft"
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
                    <span className="block text-[0.9rem] font-semibold">{option.label}</span>
                    <span className="block text-[0.74rem] text-muted">{option.description}</span>
                  </span>
                  {active && <Check aria-hidden className="size-4 shrink-0 text-primary" />}
                </button>
              );
            })}
          </div>
        </section>

        {/* Disposition */}
        <section>
          <p className="mb-2.5 text-[0.72rem] font-semibold tracking-[0.12em] text-muted uppercase">Disposition</p>
          <div className="grid grid-cols-2 gap-2.5">
            {(
              [
                { id: "grid", label: "Grille", description: "Widgets côte à côte", icon: Grid },
                { id: "list", label: "Liste", description: "Un widget par ligne", icon: List },
              ] as const
            ).map((option) => {
              const active = layoutMode === option.id;
              const Icon = option.icon;
              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setLayoutMode(option.id)}
                  className={cn(
                    "choice-3d flex items-center gap-3 rounded-2xl border p-3.5 text-left",
                    active
                      ? "border-primary bg-primary-soft/60 shadow-soft"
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
                    <span className="block text-[0.9rem] font-semibold">{option.label}</span>
                    <span className="block text-[0.74rem] text-muted">{option.description}</span>
                  </span>
                  {active && <Check aria-hidden className="size-4 shrink-0 text-primary" />}
                </button>
              );
            })}
          </div>
        </section>

        {/* Widgets */}
        <section>
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <p className="text-[0.72rem] font-semibold tracking-[0.12em] text-muted uppercase">Widgets affichés</p>
            <span className="text-[0.72rem] text-muted">
              Glisse pour réordonner · {enabledDefs.length} actif{enabledDefs.length > 1 ? "s" : ""}
            </span>
          </div>
          <ul className="flex flex-col gap-1.5">
            {enabledDefs.map((widget, index) => {
              const span = spanOf(widget.id);
              const isDragging = draggedId === widget.id;
              const isOver = overId === widget.id && draggedId !== widget.id;
              return (
                <li
                  key={widget.id}
                  onDragOver={(event) => {
                    if (!draggedId && !Array.from(event.dataTransfer.types).includes("text/plain")) return;
                    event.preventDefault();
                    setOverId(widget.id);
                  }}
                  onDragLeave={() => setOverId((current) => (current === widget.id ? null : current))}
                  onDrop={(event) => {
                    event.preventDefault();
                    const source = event.dataTransfer.getData("text/plain") as WidgetId;
                    handleDrop(widget.id, source || draggedId);
                  }}
                  className={cn(
                    "flex flex-wrap items-center gap-2.5 rounded-2xl border bg-background/40 px-3 py-2.5 transition-all duration-150 sm:flex-nowrap",
                    isOver ? "border-primary bg-primary-soft/50 shadow-soft" : "border-border",
                    isDragging && "opacity-45",
                  )}
                >
                  <button
                    type="button"
                    draggable
                    onDragStart={(event) => {
                      setDraggedId(widget.id);
                      event.dataTransfer.effectAllowed = "move";
                      event.dataTransfer.setData("text/plain", widget.id);
                    }}
                    onDragEnd={() => {
                      setDraggedId(null);
                      setOverId(null);
                    }}
                    aria-label={`Glisser ${widget.label} pour le déplacer`}
                    title="Glisser pour déplacer"
                    className="grid size-8 shrink-0 cursor-grab place-items-center rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-foreground active:cursor-grabbing"
                  >
                    <DotsHorizontal aria-hidden className="size-4.5" />
                  </button>
                  <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-primary-soft text-[0.7rem] font-semibold text-primary-ink tabular-nums">
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1 basis-[140px]">
                    <p className="truncate text-[0.86rem] font-medium">{widget.label}</p>
                    <p className="truncate text-[0.72rem] text-muted">{widget.description}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-0.5 rounded-full border border-border bg-surface p-0.5" role="group" aria-label={`Taille de ${widget.label}`}>
                    {WIDGET_SPAN_OPTIONS.map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        title={option.hint}
                        aria-label={`${option.hint} pour ${widget.label}`}
                        aria-pressed={span === option.value}
                        onClick={() => setWidgetSpan(widget.id, option.value)}
                        className={cn(
                          "h-6 min-w-6 rounded-full px-1.5 text-[0.64rem] font-semibold transition-colors",
                          span === option.value
                            ? "bg-primary text-on-primary"
                            : "text-muted hover:bg-surface-2 hover:text-foreground",
                        )}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => moveWidget(widget.id, -1)}
                      disabled={index === 0}
                      aria-label={`Monter ${widget.label}`}
                      className="grid size-8 place-items-center rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-foreground disabled:opacity-30"
                    >
                      <ArrowUp aria-hidden className="size-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveWidget(widget.id, 1)}
                      disabled={index === enabledDefs.length - 1}
                      aria-label={`Descendre ${widget.label}`}
                      className="grid size-8 place-items-center rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-foreground disabled:opacity-30"
                    >
                      <ArrowDown aria-hidden className="size-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleWidget(widget.id)}
                      disabled={widgets.length <= 1}
                      aria-label={`Masquer ${widget.label}`}
                      title={widgets.length <= 1 ? "Garde au moins un widget" : "Masquer"}
                      className="grid size-8 place-items-center rounded-lg text-muted transition-colors hover:bg-rose-500/10 hover:text-rose-600 disabled:opacity-30 dark:hover:text-rose-300"
                    >
                      <Trash aria-hidden className="size-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>

          {hidden.length > 0 && (
            <>
              <p className="mt-4 mb-2 text-[0.72rem] font-semibold tracking-[0.12em] text-muted uppercase">
                Ajouter un widget
              </p>
              <div className="flex flex-wrap gap-2">
                {hidden.map((widget) => (
                  <button
                    key={widget.id}
                    type="button"
                    onClick={() => toggleWidget(widget.id as WidgetId)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-border bg-background/40 px-3 py-1.5 text-[0.8rem] font-medium text-muted transition-colors hover:border-primary/40 hover:bg-primary-soft/50 hover:text-foreground"
                  >
                    <Plus aria-hidden className="size-3.5 text-primary" />
                    {widget.label}
                  </button>
                ))}
              </div>
            </>
          )}
        </section>

        {/* Grille rapide */}
        <section>
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <p className="text-[0.72rem] font-semibold tracking-[0.12em] text-muted uppercase">Grille rapide</p>
            <span className="text-[0.72rem] text-muted">12 colonnes · glisse les tuiles pour changer l&apos;ordre</span>
          </div>
          <div className="rounded-2xl border border-border bg-background/40 p-3">
            <div className="grid grid-cols-12 gap-1.5">
              {enabledDefs.map((widget) => {
                const span = spanOf(widget.id);
                const isOver = overId === widget.id && draggedId !== widget.id;
                return (
                  <button
                    key={widget.id}
                    type="button"
                    draggable
                    onDragStart={(event) => {
                      setDraggedId(widget.id);
                      event.dataTransfer.effectAllowed = "move";
                      event.dataTransfer.setData("text/plain", widget.id);
                    }}
                    onDragEnd={() => {
                      setDraggedId(null);
                      setOverId(null);
                    }}
                    onDragOver={(event) => {
                      if (!draggedId && !Array.from(event.dataTransfer.types).includes("text/plain")) return;
                      event.preventDefault();
                      setOverId(widget.id);
                    }}
                    onDragLeave={() => setOverId((current) => (current === widget.id ? null : current))}
                    onDrop={(event) => {
                      event.preventDefault();
                      const source = event.dataTransfer.getData("text/plain") as WidgetId;
                      handleDrop(widget.id, source || draggedId);
                    }}
                    title={`${widget.label} · ${span}/12 colonnes`}
                    style={{ gridColumn: `span ${span} / span ${span}` }}
                    className={cn(
                      "flex h-11 min-w-0 cursor-grab items-center justify-center gap-1.5 rounded-xl border px-2 text-[0.68rem] font-semibold transition-all duration-150 active:cursor-grabbing",
                      isOver
                        ? "border-primary bg-primary-soft text-primary-ink shadow-soft"
                        : "border-border bg-surface text-muted hover:border-primary/40 hover:text-foreground",
                      draggedId === widget.id && "opacity-40",
                    )}
                  >
                    <span className="truncate">{widget.label}</span>
                    <span className="shrink-0 rounded-full bg-surface-2 px-1.5 py-0.5 text-[0.58rem] font-medium text-muted tabular-nums">
                      {span}
                    </span>
                  </button>
                );
              })}
            </div>
            {hidden.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-border/70 pt-2.5">
                {hidden.map((widget) => (
                  <button
                    key={widget.id}
                    type="button"
                    onClick={() => toggleWidget(widget.id as WidgetId)}
                    className="inline-flex items-center gap-1 rounded-lg border border-dashed border-border px-2 py-1 text-[0.7rem] font-medium text-muted transition-colors hover:border-primary/40 hover:text-foreground"
                  >
                    <Plus aria-hidden className="size-3 text-primary" />
                    {widget.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Arrière-plan */}
        <section>
          <p className="mb-2.5 text-[0.72rem] font-semibold tracking-[0.12em] text-muted uppercase">Arrière-plan</p>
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
                    "choice-3d group flex flex-col gap-2 rounded-2xl border p-2 text-left",
                    active
                      ? "border-primary bg-primary-soft/50 shadow-soft"
                      : "border-border bg-background/40 hover:border-foreground/15 hover:bg-surface-2/50",
                  )}
                >
                  <span
                    className="relative block h-14 w-full overflow-hidden rounded-xl border border-border/60"
                    style={{ background: preset.swatch }}
                  >
                    <span aria-hidden className="absolute inset-0 bg-grid opacity-10" />
                    {active && (
                      <span className="absolute top-1.5 right-1.5 grid size-5 place-items-center rounded-full bg-primary text-on-primary shadow-soft">
                        <Check className="size-3" />
                      </span>
                    )}
                  </span>
                  <span className="px-0.5 text-[0.78rem] font-medium">{preset.label}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex flex-col gap-3 rounded-2xl border border-border bg-background/40 p-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <Button type="button" variant="secondary" size="sm" onClick={() => fileRef.current?.click()}>
                <Upload aria-hidden className="size-4" />
                Importer une image
              </Button>
              {backgroundImage && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-rose-600 dark:text-rose-300"
                  onClick={() => setBackgroundImage(undefined)}
                >
                  <Trash aria-hidden className="size-4" />
                  Retirer l&apos;image
                </Button>
              )}
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(event) => {
                  handleImage(event.target.files?.[0]);
                  event.target.value = "";
                }}
              />
              <span className="inline-flex items-center gap-1.5 text-[0.74rem] text-muted">
                <Palette aria-hidden className="size-3.5 text-primary" />
                PNG, JPG ou WebP · 4 Mo max
              </span>
            </div>
            {backgroundImage && (
              <label className="flex items-center gap-3">
                <span className="shrink-0 text-[0.78rem] font-medium text-muted">Opacité</span>
                <input
                  type="range"
                  min={0.15}
                  max={1}
                  step={0.05}
                  value={backgroundOpacity}
                  onChange={(event) => setBackgroundOpacity(Number(event.target.value))}
                  className="h-1.5 flex-1 accent-[var(--primary)]"
                  aria-label="Opacité de l'image d'arrière-plan"
                />
                <span className="w-10 shrink-0 text-right text-[0.76rem] text-muted tabular-nums">
                  {Math.round(backgroundOpacity * 100)} %
                </span>
              </label>
            )}
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-border pt-4">
          <Button type="button" variant="ghost" size="sm" onClick={resetAll}>
            Réinitialiser
          </Button>
          <div className="flex flex-wrap items-center gap-2">
            {onEditHome && (
              <Button type="button" variant="secondary" size="sm" onClick={onEditHome}>
                <Grid aria-hidden className="size-4" />
                Modifier sur l&apos;accueil
              </Button>
            )}
            <Button type="button" size="sm" onClick={() => onOpenChange(false)}>
              Terminé
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
