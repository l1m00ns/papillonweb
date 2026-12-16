"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Sparkles } from "@getpapillon/papicons";
import { toast } from "sonner";
import { Button, type ButtonSize, type ButtonVariant } from "@/components/ui/button";
import { useDemoStore } from "@/stores/use-demo-store";
import { useAppStore } from "@/stores/use-app-store";

interface DemoButtonProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  label?: string;
  withIcon?: boolean;
}

/** Lance le mode démo : aucune donnée réelle, tout reste dans le navigateur. */
export function DemoButton({
  variant = "primary",
  size = "lg",
  className,
  label = "Essayer la démo",
  withIcon = true,
}: DemoButtonProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function startDemo() {
    if (loading) return;
    setLoading(true);
    try {
      // Ferme une éventuelle session réelle pour repartir sur une démo propre.
      await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" }).catch(() => null);
      useAppStore.getState().reset();
      useDemoStore.getState().startDemo();
      router.push("/app");
    } catch {
      toast.error("Impossible de lancer la démo", {
        description: "Réessaie dans un instant.",
      });
      setLoading(false);
    }
  }

  return (
    <Button variant={variant} size={size} loading={loading} onClick={startDemo} className={className}>
      {!loading && withIcon ? <Sparkles aria-hidden className="size-5" /> : null}
      {loading ? "Préparation de la démo…" : label}
    </Button>
  );
}
