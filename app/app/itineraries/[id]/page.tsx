import { notFound } from "next/navigation";

import { V0ItineraryShell } from "@/components/itinerary/v0-itinerary-shell";
import { getItineraryViewModel } from "@/lib/itinerary/queries";

type OwnerItineraryPageProps = {
  params: Promise<{ id: string }>;
};

export const dynamic = "force-dynamic";

export default async function OwnerItineraryPage({ params }: OwnerItineraryPageProps) {
  const { id } = await params;
  const itinerary = await getItineraryViewModel(id);

  if (!itinerary) {
    notFound();
  }

  return <V0ItineraryShell itinerary={itinerary} />;
}
