"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useAppStore } from "@/stores/use-app-store";
import { useDemoStore } from "@/stores/use-demo-store";

/** Déconnecte l'utilisateur (session réelle ou démo) puis redirige. */
export function useLogout() {
  const router = useRouter();
  const demo = useDemoStore((state) => state.enabled);
  const logout = useAppStore((state) => state.logout);

  return useCallback(async () => {
    await logout();
    toast.success(demo ? "Démo quittée" : "Tu es déconnecté", {
      description: demo ? "À bientôt pour une nouvelle visite !" : "Ta session chiffrée a été supprimée de ce navigateur.",
    });
    router.replace(demo ? "/" : "/login");
  }, [demo, logout, router]);
}
