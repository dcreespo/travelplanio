import Link from "next/link";
import { notFound } from "next/navigation";

import { ItineraryGenerationForm } from "@/components/itinerary/generation-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { isLocale } from "@/lib/i18n/config";

type NewItineraryPageProps = {
  params: Promise<{ locale: string }>;
};

export const dynamic = "force-dynamic";

export default async function NewItineraryPage({ params }: NewItineraryPageProps) {
  const { locale } = await params;

  if (!isLocale(locale)) {
    notFound();
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-5 py-16">
      <Card className="w-full max-w-2xl">
        <CardHeader>
          <CardTitle>Generate a new itinerary</CardTitle>
          <CardDescription>Choose one destination. Travelplanio will create structured cards for each day: morning stops, lunch, afternoon stops, and dinner.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-6">
          <ItineraryGenerationForm locale={locale} />
          <Button asChild variant="outline">
            <Link href={`/${locale}/app`}>Back to dashboard</Link>
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}
