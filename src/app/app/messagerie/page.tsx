import type { Metadata } from "next";
import { MessagerieView } from "@/components/app/messagerie-view";

export const metadata: Metadata = { title: "Messagerie" };

export default function MessageriePage() {
  return <MessagerieView />;
}
