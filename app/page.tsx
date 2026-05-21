import type { Metadata } from "next";

import { CTA } from "@/components/landing/cta";
import { FAQ, landingFaqs } from "@/components/landing/faq";
import { Features } from "@/components/landing/features";
import { Hero } from "@/components/landing/hero";
import { HowItWorks } from "@/components/landing/how-it-works";
import { ItineraryPreview } from "@/components/landing/itinerary-preview";
import { Pricing } from "@/components/landing/pricing";
import { PublicHeader } from "@/components/navigation/public-header";
import { SiteFooter } from "@/components/navigation/site-footer";
import { getAppUrl } from "@/lib/env";
import { DEFAULT_OG_IMAGE, SITE_DESCRIPTION, SITE_NAME, SITE_OG_IMAGE, SITE_TITLE } from "@/lib/seo";

export function generateMetadata(): Metadata {
  return {
    title: {
      absolute: SITE_TITLE,
    },
    description: SITE_DESCRIPTION,
    alternates: {
      canonical: "/",
    },
    robots: {
      index: true,
      follow: true,
    },
    openGraph: {
      title: SITE_TITLE,
      description: SITE_DESCRIPTION,
      url: "/",
      images: DEFAULT_OG_IMAGE,
      type: "website",
      locale: "en_US",
      siteName: SITE_NAME,
    },
    twitter: {
      card: "summary_large_image",
      title: SITE_TITLE,
      description: SITE_DESCRIPTION,
      images: [SITE_OG_IMAGE],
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
        <FAQ />
        <CTA />
      </main>
      <LandingStructuredData />
      <SiteFooter />
    </div>
  );
}

function LandingStructuredData() {
  const siteUrl = getAppUrl().replace(/\/$/, "");
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${siteUrl}/#organization`,
        name: SITE_NAME,
        url: siteUrl,
      },
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#website`,
        name: SITE_NAME,
        url: siteUrl,
        description: SITE_DESCRIPTION,
        publisher: {
          "@id": `${siteUrl}/#organization`,
        },
        inLanguage: "en",
      },
      {
        "@type": "WebApplication",
        "@id": `${siteUrl}/#webapplication`,
        name: SITE_NAME,
        url: siteUrl,
        applicationCategory: "TravelApplication",
        operatingSystem: "Web",
        description: SITE_DESCRIPTION,
        offers: [
          {
            "@type": "Offer",
            name: "Free",
            price: "0",
            priceCurrency: "USD",
            url: `${siteUrl}/new`,
          },
          {
            "@type": "Offer",
            name: "Trip Pass",
            price: "4.99",
            priceCurrency: "USD",
            url: `${siteUrl}/new`,
          },
          {
            "@type": "Offer",
            name: "Pro Monthly",
            price: "4.99",
            priceCurrency: "USD",
            url: `${siteUrl}/new`,
          },
          {
            "@type": "Offer",
            name: "Pro Annual",
            price: "39.99",
            priceCurrency: "USD",
            url: `${siteUrl}/new`,
          },
        ],
      },
      {
        "@type": "FAQPage",
        "@id": `${siteUrl}/#faq`,
        mainEntity: landingFaqs.map((item) => ({
          "@type": "Question",
          name: item.question,
          acceptedAnswer: {
            "@type": "Answer",
            text: item.answer,
          },
        })),
      },
    ],
  };

  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />;
}
