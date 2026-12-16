import { cn } from "@/lib/utils";
import { Logo } from "@/components/brand/logo";

interface BrandLockupProps {
  className?: string;
  logoClassName?: string;
  align?: "start" | "center";
}

/** Logo Papillon surmonté du label « Unofficial » (projet indépendant). */
export function BrandLockup({ className, logoClassName, align = "start" }: BrandLockupProps) {
  return (
    <span className={cn("inline-flex flex-col gap-0.5", align === "center" ? "items-center" : "items-start", className)}>
      <span className="text-[0.48rem] leading-none font-semibold tracking-[0.26em] uppercase opacity-55">
        Unofficial
      </span>
      <Logo className={cn("h-6 w-auto", logoClassName)} />
    </span>
  );
}
