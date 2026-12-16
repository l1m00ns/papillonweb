import { LandingHeader } from "@/components/landing/landing-header";
import { LandingHero } from "@/components/landing/landing-hero";
import { FeaturesSection } from "@/components/landing/features-section";
import { ShowcaseSection } from "@/components/landing/showcase-section";
import { StepsSection } from "@/components/landing/steps-section";
import { SecuritySection } from "@/components/landing/security-section";
import { FaqSection } from "@/components/landing/faq-section";
import { LandingFooter } from "@/components/landing/landing-footer";
import { AmbientBackdrop } from "@/components/ui/ambient-backdrop";

export default function HomePage() {
  return (
    <div className="relative isolate min-h-dvh">
      <AmbientBackdrop preset="violet" className="fixed inset-0 -z-10" />
      <LandingHeader />
      <main className="relative z-0 overflow-x-clip">
        <LandingHero />
        <FeaturesSection />
        <ShowcaseSection />
        <StepsSection />
        <SecuritySection />
        <FaqSection />
      </main>
      <LandingFooter />
    </div>
  );
}
