"use client";

import { ColorTheme, Moon, Sun } from "@getpapillon/papicons";
import type { ThemeMode } from "@/lib/types";
import { useUiStore } from "@/stores/use-ui-store";
import { cn } from "@/lib/utils";

const ORDER: ThemeMode[] = ["light", "dark", "system"];
const LABELS: Record<ThemeMode, string> = {
  light: "Thème clair",
  dark: "Thème sombre",
  system: "Thème système",
};

/** Bouton compact qui fait défiler clair → sombre → système. */
export function ThemeToggle({ className, tone = "default" }: { className?: string; tone?: "default" | "night" }) {
  const theme = useUiStore((state) => state.theme);
  const setTheme = useUiStore((state) => state.setTheme);
  const next = ORDER[(ORDER.indexOf(theme) + 1) % ORDER.length];
  const Icon = theme === "light" ? Sun : theme === "dark" ? Moon : ColorTheme;

  return (
    <button
      type="button"
      onClick={() => setTheme(next)}
      title={`${LABELS[theme]} — passer en ${LABELS[next].toLowerCase()}`}
      aria-label={`${LABELS[theme]}. Changer de thème`}
      className={cn(
        "grid size-10 shrink-0 place-items-center rounded-full",
        tone === "night" ? "icon-3d-night" : "icon-3d",
        className,
      )}
    >
      <Icon aria-hidden className="size-[1.15rem]" />
    </button>
  );
}
