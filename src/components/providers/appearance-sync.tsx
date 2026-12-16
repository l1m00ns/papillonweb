"use client";

import { useEffect } from "react";
import { applyAppearance } from "@/lib/appearance";
import { useUiStore } from "@/stores/use-ui-store";

/**
 * Synchronise le thème et l'accent du store persistant avec <html>,
 * et suit les changements de thème système.
 */
export function AppearanceSync() {
  const theme = useUiStore((state) => state.theme);
  const accent = useUiStore((state) => state.accent);

  useEffect(() => {
    applyAppearance(theme, accent);
    if (theme !== "system") return;

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyAppearance("system", accent);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [theme, accent]);

  return null;
}
