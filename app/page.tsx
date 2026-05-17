import type { Metadata } from "next";

import { CTA } from "@/components/landing/cta";
import { Features } from "@/components/landing/features";
import { Hero } from "@/components/landing/hero";
import { HowItWorks } from "@/components/landing/how-it-works";
import { ItineraryPreview } from "@/components/landing/itinerary-preview";
import { Pricing } from "@/components/landing/pricing";
import { PublicHeader } from "@/components/navigation/public-header";
import { SiteFooter } from "@/components/navigation/site-footer";
import { getDictionary } from "@/lib/i18n/dictionaries";

export function generateMetadata(): Metadata {
  const dictionary = getDictionary("en");

  return {
    title: dictionary.metadata.title,
    description: dictionary.metadata.description,
    alternates: {
      canonical: "/",
    },
    openGraph: {
      title: dictionary.metadata.title,
      description: dictionary.metadata.description,
      type: "website",
      locale: "en",
      siteName: "Travelplanio",
    },
  };
}

export default function LandingPage() {
  return (
    <div id="top" className="min-h-screen bg-background">
      <PublicHeader showAnchors />
      <main>
        <Hero />
        <Features />
        <ItineraryPreview />
        <HowItWorks />
        <Pricing />
        <CTA />
      </main>
      <SiteFooter />
    </div>
  );
}
