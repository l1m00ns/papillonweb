import type { Metadata } from "next";
import { HomeworkView } from "@/components/app/homework-view";

export const metadata: Metadata = {
  title: "Devoirs",
};

export default function HomeworkPage() {
  return <HomeworkView />;
}
