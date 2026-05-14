import Link from "next/link";
import { notFound } from "next/navigation";

import { ItineraryWorkspace } from "@/components/itinerary/itinerary-workspace";
import { Button } from "@/components/ui/button";
import { isLocale } from "@/lib/i18n/config";
import { getItineraryViewModel } from "@/lib/itinerary/queries";

type PublicItineraryPageProps = {
  params: Promise<{ locale: string; id: string }>;
};

export const dynamic = "force-dynamic";

export default async function PublicItineraryPage({ params }: PublicItineraryPageProps) {
  const { locale, id } = await params;

  if (!isLocale(locale)) {
    notFound();
  }

  const itinerary = await getItineraryViewModel(id);

  if (!itinerary || !itinerary.is_public) {
    notFound();
  }

  return (
    <main className="min-h-screen px-5 py-8 sm:px-8">
      <div className="mx-auto grid w-full max-w-6xl gap-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <Button asChild variant="link" className="mb-3 px-0">
              <Link href={`/${locale}`}>Travelplanio</Link>
            </Button>
            <h1 className="text-4xl font-semibold tracking-tight">{itinerary.title}</h1>
          </div>
          <span className="w-fit rounded-full bg-secondary px-3 py-1 text-sm text-secondary-foreground">Read-only shared plan</span>
        </div>
        <ItineraryWorkspace itinerary={itinerary} locale={locale} readonly />
      </div>
    </main>
  );
}
