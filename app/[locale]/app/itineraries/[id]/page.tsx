import Link from "next/link";
import { notFound } from "next/navigation";

import { ItineraryWorkspace } from "@/components/itinerary/itinerary-workspace";
import { ShareToggle } from "@/components/itinerary/share-toggle";
import { Button } from "@/components/ui/button";
import { isLocale } from "@/lib/i18n/config";
import { refreshItineraryPlacesAction } from "@/lib/itinerary/mutations";
import { getItineraryViewModel } from "@/lib/itinerary/queries";

type OwnerItineraryPageProps = {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<{ notice?: string }>;
};

export const dynamic = "force-dynamic";

function getNoticeMessage(notice?: string) {
  switch (notice) {
    case "places-403":
      return "Google Places returned 403. Check that Places API (New) is enabled, billing is active, and the key is allowed for server-side requests.";
    case "places-error":
      return "Google Places could not refresh coordinates. Check the server logs for the provider response.";
    case "places-empty":
      return "Google Places did not return coordinates for these activities.";
    case "places-updated":
      return "Map coordinates refreshed.";
    default:
      return null;
  }
}

export default async function OwnerItineraryPage({ params, searchParams }: OwnerItineraryPageProps) {
  const { locale, id } = await params;
  const { notice } = await searchParams;

  if (!isLocale(locale)) {
    notFound();
  }

  const itinerary = await getItineraryViewModel(id);

  if (!itinerary) {
    notFound();
  }

  const missingCoordinates = itinerary.days.flatMap((day) => day.activities).filter((activity) => activity.latitude === null || activity.longitude === null).length;
  const noticeMessage = getNoticeMessage(notice);

  return (
    <main className="min-h-screen px-5 py-8 sm:px-8">
      <div className="mx-auto grid w-full max-w-6xl gap-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <Button asChild variant="link" className="mb-3 px-0">
              <Link href={`/${locale}/app`}>Back to dashboard</Link>
            </Button>
            <h1 className="text-4xl font-semibold tracking-tight">{itinerary.title}</h1>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {missingCoordinates > 0 ? (
              <form action={refreshItineraryPlacesAction}>
                <input type="hidden" name="locale" value={locale} />
                <input type="hidden" name="itineraryId" value={itinerary.id} />
                <Button type="submit" variant="outline">Refresh map coordinates</Button>
              </form>
            ) : null}
            <ShareToggle itineraryId={itinerary.id} locale={locale} isPublic={itinerary.is_public} />
            {itinerary.is_public ? (
              <Button asChild variant="outline">
                <Link href={`/${locale}/itineraries/${itinerary.id}`}>View public page</Link>
              </Button>
            ) : null}
          </div>
        </div>

        {noticeMessage ? <div className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">{noticeMessage}</div> : null}

        <ItineraryWorkspace itinerary={itinerary} locale={locale} />
      </div>
    </main>
  );
}
