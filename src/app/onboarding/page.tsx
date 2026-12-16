import type { Metadata } from "next";
import { OnboardingFlow } from "@/components/onboarding/onboarding-flow";

export const metadata: Metadata = {
  title: "Bienvenue",
  description: "Personnalise ton espace PapillonWeb en quelques étapes : profil, thème, matières préférées et ambiance.",
};

export default function OnboardingPage() {
  return <OnboardingFlow />;
}
