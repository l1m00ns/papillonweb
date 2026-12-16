"use client";

import { motion, useReducedMotion } from "motion/react";
import { useId, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { easeOutPapillon } from "@/lib/motion";

export interface SegmentedOption<T extends string> {
  value: T;
  label: ReactNode;
  icon?: ReactNode;
}

interface SegmentedProps<T extends string> {
  options: Array<SegmentedOption<T>>;
  value: T;
  onChange: (value: T) => void;
  className?: string;
  size?: "sm" | "md";
  ariaLabel?: string;
}

/** Contrôle segmenté 3D avec pastille active animée (layoutId). */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  className,
  size = "md",
  ariaLabel,
}: SegmentedProps<T>) {
  const id = useId();
  const reduceMotion = useReducedMotion();
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn("segmented-3d inline-flex items-center gap-0.5 rounded-full p-1", className)}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(option.value)}
            className={cn(
              "segmented-tab relative inline-flex items-center justify-center gap-1.5 rounded-full font-medium whitespace-nowrap",
              size === "sm" ? "h-8 px-3.5 text-[0.82rem]" : "h-9 px-4 text-sm",
              active ? "text-[color:var(--on-primary)]" : "text-muted hover:text-foreground",
            )}
          >
            {active && (
              <motion.span
                layoutId={`segmented-${id}`}
                className="segmented-pill absolute inset-0 rounded-full"
                transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 34 }}
                aria-hidden
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              {option.icon}
              {option.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function tabTransition() {
  return { duration: 0.3, ease: easeOutPapillon };
}
