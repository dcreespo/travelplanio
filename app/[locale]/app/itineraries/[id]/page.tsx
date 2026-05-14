import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink, MapPinned } from "lucide-react";

import { ItineraryWorkspace } from "@/components/itinerary/itinerary-workspace";
import { ShareToggle } from "@/components/itinerary/share-toggle";
import { Button } from "@/components/ui/button";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { refreshItineraryPlacesAction } from "@/lib/itinerary/mutations";
import { getItineraryViewModel } from "@/lib/itinerary/queries";

type OwnerItineraryPageProps = {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<{ notice?: string }>;
};

export const dynamic = "force-dynamic";

type ItineraryCopy = ReturnType<typeof getDictionary>["itinerary"];

function getNoticeMessage(notice: string | undefined, copy: ItineraryCopy) {
  switch (notice) {
    case "places-403":
      return copy.notices.places403;
    case "places-error":
      return copy.notices.placesError;
    case "places-empty":
      return copy.notices.placesEmpty;
    case "places-updated":
      return copy.notices.placesUpdated;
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

  const copy = getDictionary(locale).itinerary;
  const missingCoordinates = itinerary.days.flatMap((day) => day.activities).filter((activity) => activity.latitude === null || activity.longitude === null).length;
  const noticeMessage = getNoticeMessage(notice, copy);

  return (
    <main className="px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto grid w-full max-w-7xl min-w-0 gap-6">
        <section className="min-w-0 rounded-lg border bg-card p-5 shadow-sm">
          <Button asChild variant="ghost" size="sm" className="mb-4 px-2">
            <Link href={`/${locale}/app`}>
              <ArrowLeft className="size-4" />
              {copy.dashboard}
            </Link>
          </Button>
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="min-w-0">
              <p className="text-sm text-muted-foreground">{itinerary.destination}</p>
              <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">{itinerary.title}</h1>
            </div>
            <div className="flex min-w-0 flex-wrap items-center gap-3">
              {missingCoordinates > 0 ? (
                <form action={refreshItineraryPlacesAction}>
                  <input type="hidden" name="locale" value={locale} />
                  <input type="hidden" name="itineraryId" value={itinerary.id} />
                  <Button type="submit" variant="outline">
                    <MapPinned className="size-4" />
                    {copy.refreshMap}
                  </Button>
                </form>
              ) : null}
              <ShareToggle itineraryId={itinerary.id} locale={locale} isPublic={itinerary.is_public} />
              {itinerary.is_public ? (
                <Button asChild variant="outline">
                  <Link href={`/${locale}/itineraries/${itinerary.id}`}>
                    <ExternalLink className="size-4" />
                    {copy.publicPage}
                  </Link>
                </Button>
              ) : null}
            </div>
          </div>
        </section>

        {noticeMessage ? <div className="rounded-lg border bg-card p-4 text-sm text-muted-foreground shadow-sm">{noticeMessage}</div> : null}

        <ItineraryWorkspace itinerary={itinerary} locale={locale} />
      </div>
    </main>
  );
}
