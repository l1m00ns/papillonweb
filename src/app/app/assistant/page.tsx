import type { Metadata } from "next";
import { AssistantView } from "@/components/app/assistant-view";

export const metadata: Metadata = { title: "Assistant IA" };

export default function AssistantPage() {
  return <AssistantView />;
}
