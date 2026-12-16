"use client";

import { AlertTriangle, Lock } from "@getpapillon/papicons";
import { ServiceIcon } from "@/components/ui/service-icon";
import { PROVIDERS } from "@/lib/subjects";
import type { ProviderId } from "@/lib/types";
import { cn } from "@/lib/utils";

export type RealService = Exclude<ProviderId, "demo">;

export const INPUT_WRAPPER =
  "relative flex items-center rounded-2xl border border-border bg-surface transition-[border-color,box-shadow] duration-200 focus-within:border-primary focus-within:shadow-[0_0_0_4px_color-mix(in_oklab,var(--primary)_14%,transparent)]";

export const INPUT_BASE =
  "h-12 w-full bg-transparent px-4 text-[0.95rem] text-foreground outline-none placeholder:text-muted/65";

export function LoginErrorAlert({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="flex items-start gap-2.5 rounded-2xl border border-rose-500/20 bg-rose-500/[0.07] px-3.5 py-3 text-[0.86rem]/relaxed text-rose-700 dark:text-rose-300"
    >
      <AlertTriangle aria-hidden className="mt-0.5 size-4.5 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

export function SecurityNote({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "flex items-start gap-2.5 rounded-2xl bg-primary-soft px-3.5 py-3 text-[0.8rem]/relaxed text-primary-ink",
        className,
      )}
    >
      <Lock aria-hidden className="mt-0.5 size-4 shrink-0" />
      <span>{children}</span>
    </div>
  );
}

export function ServiceHeading({
  service,
  title,
  subtitle,
}: {
  service: RealService;
  title: string;
  subtitle: string;
}) {
  const meta = PROVIDERS[service];
  return (
    <div className="flex items-center gap-3.5">
      <ServiceIcon provider={service} className="size-12 shrink-0 sm:size-13" />
      <div className="min-w-0">
        <p className="text-[0.68rem] font-semibold tracking-[0.14em] text-muted uppercase">{meta.label}</p>
        <h1 className="mt-0.5 text-[1.4rem] leading-tight font-semibold tracking-tight sm:text-[1.6rem]">{title}</h1>
        <p className="mt-0.5 text-[0.84rem]/snug text-muted sm:text-[0.86rem]">{subtitle}</p>
      </div>
    </div>
  );
}

export function BackButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="-ml-1.5 inline-flex items-center gap-1 rounded-full px-2 py-1 text-[0.85rem] font-medium text-muted transition-colors hover:text-foreground"
    >
      <svg viewBox="0 0 24 24" fill="none" aria-hidden className="size-4">
        <path d="M14.5 5.5 8 12l6.5 6.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {label}
    </button>
  );
}
