import type { Metadata } from "next";
import { RessourcesView } from "@/components/app/ressources-view";

export const metadata: Metadata = { title: "Ressources & casier" };

export default function RessourcesPage() {
  return <RessourcesView />;
}
