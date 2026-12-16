import type { ComponentType, ReactNode } from "react";
import { cn } from "@/lib/utils";

interface EmptyStateProps {
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
  compact?: boolean;
}

export function EmptyState({ icon: Icon, title, description, action, className, compact = false }: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-3xl border border-dashed border-border bg-surface/60 px-6 text-center",
        compact ? "gap-2 py-7" : "gap-3 py-12",
        className,
      )}
    >
      <span className={cn("grid place-items-center rounded-2xl bg-surface-2 text-muted", compact ? "size-11" : "size-14")}>
        <Icon aria-hidden className={compact ? "size-5" : "size-6"} />
      </span>
      <div className="max-w-sm">
        <p className={cn("font-semibold tracking-tight", compact ? "text-[0.95rem]" : "text-base")}>{title}</p>
        {description && <p className="mt-1 text-[0.86rem]/relaxed text-muted">{description}</p>}
      </div>
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}
