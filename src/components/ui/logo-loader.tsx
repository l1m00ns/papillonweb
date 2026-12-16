import { Butterfly } from "@getpapillon/papicons";
import { cn } from "@/lib/utils";

interface LogoLoaderProps {
  label?: string;
  className?: string;
  compact?: boolean;
}

/** Bloc de chargement sobre : anneau lumineux animé autour du papillon. */
export function LogoLoader({ label = "Chargement…", className, compact = false }: LogoLoaderProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn("flex flex-col items-center justify-center gap-3.5 text-center", compact ? "py-8" : "py-20", className)}
    >
      <div className="relative grid size-12 place-items-center">
        <span aria-hidden className="logo-loader-ring absolute inset-0 rounded-full" />
        <span className="relative grid size-9 place-items-center rounded-full bg-primary-soft text-primary shadow-[inset_0_1px_0_rgb(255_255_255/0.6),0_8px_18px_-10px_color-mix(in_oklab,var(--primary)_60%,transparent)]">
          <Butterfly aria-hidden className="size-4.5" />
        </span>
      </div>
      <p className="text-[0.86rem] font-medium text-muted">{label}</p>
    </div>
  );
}
