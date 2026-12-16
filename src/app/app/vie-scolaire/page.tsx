import type { Metadata } from "next";
import { VieScolaireView } from "@/components/app/vie-scolaire-view";

export const metadata: Metadata = { title: "Vie scolaire" };

export default function VieScolairePage() {
  return <VieScolaireView />;
}
