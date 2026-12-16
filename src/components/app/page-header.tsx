import type { ReactNode } from "react";

interface PageHeaderProps {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}

export function PageHeader({ eyebrow, title, description, actions }: PageHeaderProps) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between lg:mb-7">
      <div className="min-w-0 flex-1">
        {eyebrow && (
          <p className="mb-1.5 text-[0.72rem] font-semibold tracking-[0.14em] text-primary uppercase">{eyebrow}</p>
        )}
        <h1 className="text-[1.7rem] leading-[1.1] font-semibold tracking-[-0.03em] text-balance sm:text-[2rem]">
          {title}
        </h1>
        {description && <p className="mt-1.5 max-w-2xl text-[0.92rem]/relaxed text-muted">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">{actions}</div>}
    </div>
  );
}
