import Image from "next/image";
import type { ProviderId } from "@/lib/types";
import { PROVIDERS } from "@/lib/subjects";
import { cn } from "@/lib/utils";

interface ServiceIconProps {
  provider: ProviderId;
  className?: string;
  rounded?: string;
  priority?: boolean;
}

/** Icône officielle d'un service (PRONOTE, ÉcoleDirecte, Skolengo, Démo). */
export function ServiceIcon({ provider, className, rounded = "rounded-[28%]", priority }: ServiceIconProps) {
  const meta = PROVIDERS[provider];
  return (
    <span
      className={cn(
        "inline-grid shrink-0 place-items-center overflow-hidden bg-white shadow-[0_6px_18px_-10px_rgba(0,0,0,0.35)] ring-1 ring-black/5",
        rounded,
        className ?? "size-11",
      )}
    >
      <Image
        src={meta.logo}
        alt=""
        width={96}
        height={96}
        priority={priority}
        className="size-full object-cover"
      />
    </span>
  );
}
