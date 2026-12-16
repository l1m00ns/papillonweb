import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "soft" | "danger" | "night";
export type ButtonSize = "sm" | "md" | "lg" | "icon" | "icon-sm";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: "btn-bloom bg-primary text-on-primary hover:brightness-[1.05] dark:hover:brightness-110",
  secondary: "btn-bloom-soft border border-border bg-surface text-foreground hover:bg-surface-2",
  outline: "btn-bloom-soft border border-border bg-transparent text-foreground hover:bg-surface-2/70",
  ghost: "btn-soft-3d text-foreground hover:bg-surface-2",
  soft: "btn-bloom-soft bg-primary-soft text-primary-ink hover:bg-primary/15",
  danger: "btn-bloom bg-rose-500 text-white hover:bg-rose-600",
  night: "btn-bloom bg-white text-[#071414] hover:bg-white/90",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "h-9 gap-1.5 px-4 text-[0.86rem]",
  md: "h-11 gap-2 px-5 text-[0.95rem]",
  lg: "h-13 gap-2.5 px-7 text-base",
  icon: "size-11 p-0",
  "icon-sm": "size-9 p-0",
};

export function buttonClassName(
  variant: ButtonVariant = "primary",
  size: ButtonSize = "md",
  className?: string,
): string {
  return cn(
    "inline-flex shrink-0 select-none items-center justify-center rounded-full font-medium whitespace-nowrap transition-[transform,background-color,color,border-color,box-shadow,filter,opacity] duration-200 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-55",
    VARIANT_CLASSES[variant],
    SIZE_CLASSES[size],
    className,
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden className={cn("size-4 animate-spin", className)}>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", loading = false, className, children, disabled, type = "button", ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      className={buttonClassName(variant, size, className)}
      {...props}
    >
      {loading ? <Spinner /> : null}
      {children}
    </button>
  );
});
