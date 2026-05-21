import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { V0ItineraryShell } from "@/components/itinerary/v0-itinerary-shell";
import { getItineraryViewModel } from "@/lib/itinerary/queries";
import { NOINDEX_ROBOTS } from "@/lib/seo";

type PublicItineraryPageProps = {
  params: Promise<{ id: string }>;
};

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Shared Itinerary",
  description: "View a shared Travelplanio itinerary.",
  robots: NOINDEX_ROBOTS,
};

export default async function PublicItineraryPage({ params }: PublicItineraryPageProps) {
  const { id } = await params;
  const itinerary = await getItineraryViewModel(id);

  if (!itinerary || !itinerary.is_public) {
    notFound();
  }

  return <V0ItineraryShell itinerary={itinerary} readonly />;
}
