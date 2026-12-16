"use client";

import { useCallback } from "react";
import { toast } from "sonner";
import type { Homework } from "@/lib/types";
import { useAppStore } from "@/stores/use-app-store";

/** Coche / décoche un devoir avec mise à jour optimiste et notification. */
export function useToggleHomework() {
  const toggleHomework = useAppStore((state) => state.toggleHomework);

  return useCallback(
    async (homework: Homework, done?: boolean): Promise<boolean> => {
      const next = done ?? !homework.done;
      try {
        await toggleHomework(homework.id, next);
        toast.success(next ? "Devoir terminé" : "Devoir rouvert", {
          description: `${homework.subject} · ${homework.description.slice(0, 64)}${homework.description.length > 64 ? "…" : ""}`,
        });
        return true;
      } catch (error) {
        toast.error("Impossible de mettre à jour le devoir", {
          description: error instanceof Error ? error.message : "Réessaie dans un instant.",
        });
        return false;
      }
    },
    [toggleHomework],
  );
}
