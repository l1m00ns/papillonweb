import type { Metadata } from "next";
import { ScheduleView } from "@/components/app/schedule-view";

export const metadata: Metadata = {
  title: "Emploi du temps",
};

export default function SchedulePage() {
  return <ScheduleView />;
}
