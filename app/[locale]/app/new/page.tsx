import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays, MapPinned, Sparkles } from "lucide-react";

import { ItineraryGenerationForm } from "@/components/itinerary/generation-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";

type NewItineraryPageProps = {
  params: Promise<{ locale: string }>;
};

export const dynamic = "force-dynamic";

export default async function NewItineraryPage({ params }: NewItineraryPageProps) {
  const { locale } = await params;

  if (!isLocale(locale)) {
    notFound();
  }
  const copy = getDictionary(locale).app;
  const HintIcons = [Sparkles, CalendarDays, MapPinned];

  return (
    <main className="px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto grid w-full max-w-6xl min-w-0 gap-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
        <section className="min-w-0 rounded-lg border bg-card p-6 shadow-sm">
          <p className="text-sm font-medium text-primary">{copy.newLabel}</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight">{copy.newTitle}</h1>
          <p className="mt-3 text-muted-foreground">{copy.newBody}</p>
          <div className="mt-8 grid gap-3">
            {copy.newHints.map((hint, index) => {
              const Icon = HintIcons[index] ?? Sparkles;

              return (
                <div key={hint} className="flex min-w-0 gap-3 rounded-md border bg-background/60 p-3">
                  <Icon className="mt-0.5 size-4 shrink-0 text-primary" />
                  <p className="min-w-0 text-sm text-muted-foreground">{hint}</p>
                </div>
              );
            })}
          </div>
        </section>

        <Card>
          <CardHeader>
            <CardTitle>{copy.tripDetails}</CardTitle>
            <CardDescription>{copy.tripDetailsBody}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-5">
            <ItineraryGenerationForm locale={locale} />
            <Button asChild variant="outline">
              <Link href={`/${locale}/app`}>{copy.backToDashboard}</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
