import Link from "next/link";
import { notFound } from "next/navigation";
import { LockKeyhole } from "lucide-react";

import { ItineraryWorkspace } from "@/components/itinerary/itinerary-workspace";
import { PublicHeader } from "@/components/navigation/public-header";
import { Button } from "@/components/ui/button";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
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
  const copy = getDictionary(locale).itinerary;

  return (
    <div className="min-h-screen bg-background">
      <PublicHeader locale={locale} />
      <main className="px-4 py-8 sm:px-6 lg:px-8">
        <div className="mx-auto grid w-full max-w-7xl min-w-0 gap-6">
          <section className="min-w-0 rounded-lg border bg-card p-5 shadow-sm">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="min-w-0">
                <Button asChild variant="ghost" size="sm" className="mb-4 px-2">
                  <Link href={`/${locale}`}>Travelplanio</Link>
                </Button>
                <p className="text-sm text-muted-foreground">{itinerary.destination}</p>
                <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">{itinerary.title}</h1>
              </div>
              <span className="inline-flex w-fit items-center gap-2 rounded-md bg-secondary px-3 py-1.5 text-sm font-medium text-secondary-foreground">
                <LockKeyhole className="size-4" />
                {copy.readonlySharedPlan}
              </span>
            </div>
          </section>
          <ItineraryWorkspace itinerary={itinerary} locale={locale} readonly />
        </div>
      </main>
    </div>
  );
}
