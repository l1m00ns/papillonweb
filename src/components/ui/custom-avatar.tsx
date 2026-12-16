import { cn } from "@/lib/utils";

interface CustomAvatarProps {
  emoji?: string;
  src?: string;
  className?: string;
  emojiClassName?: string;
}

/** Avatar personnalisé : photo importée ou emoji sur dégradé de l'accent actif. */
export function CustomAvatar({ emoji = "🦋", src, className, emojiClassName }: CustomAvatarProps) {
  return (
    <span
      className={cn(
        "relative inline-grid size-11 shrink-0 place-items-center overflow-hidden rounded-full text-lg shadow-soft ring-2 ring-surface",
        !src && "text-white",
        className,
      )}
      style={
        src
          ? undefined
          : {
              background:
                "linear-gradient(140deg, color-mix(in oklab, var(--primary) 82%, #ffffff), var(--primary-dark) 118%)",
            }
      }
      aria-hidden
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className="size-full object-cover" />
      ) : (
        <>
          <span className={cn("relative z-10 leading-none drop-shadow-sm", emojiClassName)}>{emoji || "🦋"}</span>
          <span className="absolute -top-3 -right-2 size-8 rounded-full bg-white/15 blur-[2px]" />
        </>
      )}
    </span>
  );
}
