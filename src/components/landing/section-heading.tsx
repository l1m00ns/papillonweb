import type { ComponentType } from "react";
import { cn } from "@/lib/utils";

interface SectionHeadingProps {
  icon?: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  eyebrow?: string;
  title: string;
  description?: string;
  align?: "center" | "left";
  className?: string;
}

export function SectionHeading({ icon: Icon, eyebrow, title, description, align = "center", className }: SectionHeadingProps) {
  return (
    <div
      className={cn(
        "flex max-w-3xl flex-col gap-3",
        align === "center" ? "mx-auto items-center text-center" : "items-start text-left",
        className,
      )}
    >
      {eyebrow && (
        <span className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 text-[0.74rem] font-semibold tracking-[0.1em] text-muted uppercase shadow-soft">
          {Icon && <Icon aria-hidden className="size-4 text-primary" />}
          {eyebrow}
        </span>
      )}
      <h2 className="text-3xl leading-[1.08] font-semibold tracking-[-0.03em] text-balance sm:text-4xl lg:text-[2.75rem]">
        {title}
      </h2>
      {description && (
        <p className="max-w-2xl text-base/normal text-pretty text-muted sm:text-lg/normal">{description}</p>
      )}
    </div>
  );
}
