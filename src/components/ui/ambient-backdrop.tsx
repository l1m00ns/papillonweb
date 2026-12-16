import { cn } from "@/lib/utils";

type BackdropVariant = "theme" | "dark" | "light";

interface AmbientBackdropProps {
  /** Identifiant du preset (violet, aurora, sunset, ocean, forest, rose, mesh). */
  preset?: string;
  /** Force le ciel clair ou sombre, indépendamment du thème actif. */
  variant?: BackdropVariant;
  className?: string;
}

/**
 * Décor de fond signature : dégradé maillé, voiles de lumière soyeux, halo orbital
 * et grain fin. Purement CSS/SVG, animé lentement, sans image lourde.
 */
export function AmbientBackdrop({ preset = "violet", variant = "theme", className }: AmbientBackdropProps) {
  const known = ["violet", "aurora", "sunset", "ocean", "forest", "rose", "mesh"].includes(preset) ? preset : "violet";
  const variantAttr = variant === "theme" ? undefined : variant;
  return (
    <div aria-hidden data-preset={known} data-variant={variantAttr} className={cn("ambient-scene", className)}>
      <span className="ambient-base" />
      <span className="ambient-ribbon ambient-ribbon-one" />
      <span className="ambient-ribbon ambient-ribbon-two" />
      <span className="ambient-ribbon ambient-ribbon-three" />
      <span className="ambient-orbit ambient-orbit-one" />
      <span className="ambient-orbit ambient-orbit-two" />
      <span className="ambient-haze" />
      <span className="ambient-grain" />
    </div>
  );
}
