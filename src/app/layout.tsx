import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Toaster } from "sonner";
import { AppearanceSync } from "@/components/providers/appearance-sync";
import { APPEARANCE_INIT_SCRIPT } from "@/lib/appearance";
import "./globals.css";

const snPro = localFont({
  src: [
    { path: "./fonts/SNPro-Regular.ttf", weight: "400", style: "normal" },
    { path: "./fonts/SNPro-Medium.ttf", weight: "500", style: "normal" },
    { path: "./fonts/SNPro-Semibold.ttf", weight: "600", style: "normal" },
    { path: "./fonts/SNPro-Bold.ttf", weight: "700", style: "normal" },
    { path: "./fonts/SNPro-Black.ttf", weight: "900", style: "normal" },
  ],
  variable: "--font-sn-pro",
  display: "swap",
  fallback: ["ui-sans-serif", "system-ui", "sans-serif"],
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.startsWith("http")
  ? process.env.NEXT_PUBLIC_SITE_URL
  : "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  applicationName: "PapillonWeb",
  title: {
    default: "PapillonWeb — Ton lycée, dans ton navigateur",
    template: "%s · PapillonWeb",
  },
  description:
    "PapillonWeb est le client web non officiel de Papillon pour PRONOTE, ÉcoleDirecte et Skolengo : notes, emploi du temps, devoirs et actualités dans une interface soignée, sans jamais stocker tes mots de passe.",
  keywords: ["Papillon", "PRONOTE", "ÉcoleDirecte", "Skolengo", "notes", "emploi du temps", "devoirs", "lycée", "collège"],
  authors: [{ name: "PapillonWeb" }],
  creator: "PapillonWeb",
  openGraph: {
    type: "website",
    locale: "fr_FR",
    siteName: "PapillonWeb",
    title: "PapillonWeb — Ton lycée, dans ton navigateur",
    description:
      "Notes, emploi du temps, devoirs et actualités de ton établissement, réunis dans un client web aussi soigné que l'application Papillon.",
    images: [{ url: "/brand/icon.png", width: 1024, height: 1024, alt: "PapillonWeb" }],
  },
  twitter: {
    card: "summary",
    title: "PapillonWeb — Ton lycée, dans ton navigateur",
    description:
      "Le client web non officiel de Papillon pour PRONOTE, ÉcoleDirecte et Skolengo.",
    images: ["/brand/icon.png"],
  },
  icons: {
    icon: "/icon.png",
    apple: "/apple-icon.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f6f5" },
    { media: "(prefers-color-scheme: dark)", color: "#060c0b" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" data-scroll-behavior="smooth" suppressHydrationWarning className={`${snPro.variable} antialiased`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: APPEARANCE_INIT_SCRIPT }} />
      </head>
      <body className="min-h-dvh font-sans">
        <AppearanceSync />
        {children}
        <Toaster
          position="top-center"
          offset={20}
          gap={10}
          duration={3800}
          toastOptions={{
            classNames: {
              toast: "font-sans",
            },
          }}
        />
      </body>
    </html>
  );
}
