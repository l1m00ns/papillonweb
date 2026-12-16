"use client";

import { Dialog } from "radix-ui";
import { Cross } from "@getpapillon/papicons";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface ModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
  hideHeader?: boolean;
}

/** Modale accessible (Radix Dialog) aux animations signature de Papillon. */
export function Modal({ open, onOpenChange, title, description, children, footer, className, hideHeader }: ModalProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay fixed inset-0 z-50 bg-[var(--overlay)] backdrop-blur-[6px]" />
        <Dialog.Content
          className={cn(
            "dialog-content fixed top-1/2 left-1/2 z-50 flex max-h-[90dvh] w-[calc(100vw-2rem)] max-w-xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-[1.75rem] border border-border bg-surface text-foreground shadow-[0_40px_100px_-30px_rgba(0,0,0,0.5)] outline-none",
            className,
          )}
        >
          {!hideHeader && (
            <div className="flex items-start gap-4 border-b border-border px-6 py-5 pr-16">
              <div className="min-w-0 flex-1">
                <Dialog.Title className="text-lg font-semibold tracking-tight text-balance">{title}</Dialog.Title>
                {description ? (
                  <Dialog.Description className="mt-1 text-sm text-muted">{description}</Dialog.Description>
                ) : (
                  <Dialog.Description className="sr-only">{typeof title === "string" ? title : "Fenêtre de dialogue"}</Dialog.Description>
                )}
              </div>
            </div>
          )}
          {hideHeader && (
            <>
              <Dialog.Title className="sr-only">{title}</Dialog.Title>
              <Dialog.Description className="sr-only">{description ?? "Fenêtre de dialogue"}</Dialog.Description>
            </>
          )}
          <Dialog.Close
            aria-label="Fermer"
            className="absolute top-4 right-4 z-20 grid size-9 place-items-center rounded-full border border-border/70 bg-surface/90 text-foreground shadow-soft backdrop-blur-md transition-colors hover:bg-surface-2"
          >
            <Cross aria-hidden className="size-4.5" />
          </Dialog.Close>
          <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
          {footer && <div className="border-t border-border px-6 py-4">{footer}</div>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
