import { cn, initials } from "@/lib/utils";

interface AvatarProps {
  firstName: string;
  lastName: string;
  className?: string;
  textClassName?: string;
}

/** Avatar à initiales avec dégradé de l'accent actif. */
export function Avatar({ firstName, lastName, className, textClassName }: AvatarProps) {
  return (
    <span
      className={cn(
        "relative inline-grid size-11 shrink-0 place-items-center overflow-hidden rounded-full text-sm font-semibold text-white shadow-soft ring-2 ring-surface",
        className,
      )}
      style={{
        background:
          "linear-gradient(140deg, color-mix(in oklab, var(--primary) 82%, #ffffff), var(--primary-dark) 115%)",
      }}
      aria-hidden
    >
      <span className={cn("relative z-10 tracking-wide", textClassName)}>
        {initials(firstName, lastName)}
      </span>
      <span className="absolute -top-3 -right-2 size-8 rounded-full bg-white/15 blur-[2px]" />
    </span>
  );
}
