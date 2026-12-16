import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AppShell } from "@/components/app/app-shell";

export const metadata: Metadata = {
  title: {
    default: "Mon espace",
    template: "%s · PapillonWeb",
  },
  description: "Tes notes, ton emploi du temps, tes devoirs et les actualités de ton établissement.",
};

export default function AppLayout({ children }: { children: ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
