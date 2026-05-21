import type { Metadata } from "next";

import { V0ItineraryShell } from "@/components/itinerary/v0-itinerary-shell";
import { romeDemoItinerary } from "@/lib/itinerary/demo-data";
import { DEFAULT_OG_IMAGE, SITE_NAME, SITE_OG_IMAGE } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Example Rome Itinerary",
  description: "Explore a sample AI-generated Rome itinerary with day plans, real places, photos, walking times, and a map-based route.",
  alternates: {
    canonical: "/demo/rome",
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: "Example Rome Itinerary | Travelplanio",
    description: "Explore a sample AI-generated Rome itinerary with day plans, real places, photos, walking times, and a map-based route.",
    url: "/demo/rome",
    siteName: SITE_NAME,
    images: DEFAULT_OG_IMAGE,
    locale: "en_US",
    type: "article",
  },
  twitter: {
    card: "summary_large_image",
    title: "Example Rome Itinerary | Travelplanio",
    description: "Explore a sample AI-generated Rome itinerary with day plans, real places, photos, walking times, and a map-based route.",
    images: [SITE_OG_IMAGE],
  },
};

export default function RomeDemoPage() {
  return <V0ItineraryShell itinerary={romeDemoItinerary} readonly demo />;
}
