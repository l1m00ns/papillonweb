import type { Metadata } from "next";
import { NewsView } from "@/components/app/news-view";

export const metadata: Metadata = {
  title: "Actualités",
};

export default function NewsPage() {
  return <NewsView />;
}
