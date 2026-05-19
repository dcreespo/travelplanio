import type { Metadata } from "next";

import { V0ItineraryShell } from "@/components/itinerary/v0-itinerary-shell";
import { romeDemoItinerary } from "@/lib/itinerary/demo-data";

export const metadata: Metadata = {
  title: "Example Rome Trip | Travelplanio",
  description: "Explore a read-only Travelplanio example itinerary for two days in Rome.",
  alternates: {
    canonical: "/demo/rome",
  },
};

export default function RomeDemoPage() {
  return <V0ItineraryShell itinerary={romeDemoItinerary} readonly demo />;
}
