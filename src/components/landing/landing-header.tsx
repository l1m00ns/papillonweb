"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ChevronDown, Cross, Login, Menu } from "@getpapillon/papicons";
import { BrandLockup } from "@/components/brand/brand-lockup";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { buttonClassName } from "@/components/ui/button";
import { easeOutPapillon } from "@/lib/motion";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
  { href: "#fonctionnalites", label: "Fonctionnalités" },
  { href: "#apercu", label: "Aperçu" },
  { href: "#securite", label: "Sécurité" },
  { href: "#faq", label: "FAQ" },
];

export function LandingHeader() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 28);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const lightHeader = scrolled || open;

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-40 px-3 pt-3 transition-colors duration-300 sm:px-5",
        lightHeader ? "text-foreground" : "text-white",
      )}
    >
      <div
        className={cn(
          "mx-auto flex max-w-7xl items-center gap-3 px-4 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] sm:px-5",
          lightHeader ? "liquid-bar landing-bar mt-0 h-15 lg:h-16" : "h-15 lg:h-18",
        )}
      >
        <Link
          href="/"
          aria-label="PapillonWeb, accueil"
          className="flex shrink-0 items-center gap-2.5 transition-opacity hover:opacity-80"
          onClick={() => setOpen(false)}
        >
          <BrandLockup logoClassName={cn("h-6 lg:h-6.5", lightHeader ? "text-foreground" : "text-white")} />
        </Link>

        <nav aria-label="Navigation principale" className="ml-6 hidden items-center gap-1 lg:flex">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className={cn(
                "rounded-full px-3.5 py-2 text-[0.95rem] font-medium transition-colors",
                lightHeader ? "text-muted hover:bg-surface-2 hover:text-foreground" : "text-white/70 hover:bg-white/10 hover:text-white",
              )}
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <ThemeToggle tone={lightHeader ? "default" : "night"} className={lightHeader ? "border-border" : ""} />
          <Link
            href="/login"
            className={cn(
              buttonClassName(lightHeader ? "primary" : "night", "sm", "hidden h-10 px-4 sm:inline-flex"),
            )}
          >
            <Login aria-hidden className="size-4.5" />
            Ouvrir le client
          </Link>
          <button
            type="button"
            aria-label={open ? "Fermer le menu" : "Ouvrir le menu"}
            aria-expanded={open}
            onClick={() => setOpen((value) => !value)}
            className={cn(
              "grid size-10 place-items-center rounded-full border transition-colors active:scale-95 lg:hidden",
              lightHeader ? "border-border bg-surface" : "border-white/15 bg-white/5",
            )}
          >
            {open ? <Cross aria-hidden className="size-5" /> : <Menu aria-hidden className="size-5" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
            transition={{ duration: 0.22, ease: easeOutPapillon }}
            className="mx-4 mt-1 overflow-hidden rounded-3xl border border-border bg-surface p-2 shadow-lifted lg:hidden"
          >
            <nav aria-label="Navigation mobile" className="flex flex-col">
              {NAV_LINKS.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className="flex items-center justify-between rounded-2xl px-4 py-3.5 text-base font-medium text-foreground transition-colors hover:bg-surface-2"
                >
                  {link.label}
                  <ChevronDown aria-hidden className="-rotate-90 size-4 text-muted" />
                </a>
              ))}
            </nav>
            <div className="mt-2 flex flex-col gap-2 border-t border-border p-2 pt-4">
              <Link href="/login" onClick={() => setOpen(false)} className={buttonClassName("primary", "md", "w-full")}>
                <Login aria-hidden className="size-4.5" />
                Ouvrir le client
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
