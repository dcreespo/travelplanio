import Link from "next/link";
import type { Route as NextRoute } from "next";
import { redirect } from "next/navigation";
import { CalendarDays, Eye, MapPinned, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type DashboardPageProps = {
  params: Promise<{ locale: string }>;
};

export const dynamic = "force-dynamic";

export default async function DashboardPage({ params }: DashboardPageProps) {
  const { locale } = await params;
  const safeLocale = isLocale(locale) ? locale : "en";
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/${safeLocale}/login`);
  }

  const [{ data: profile }, { data: itineraries }] = await Promise.all([
    supabase.from("profiles").select("username, display_name").eq("id", user.id).single(),
    supabase.from("itineraries").select("id, title, destination, updated_at, is_public").order("updated_at", { ascending: false }).limit(8),
  ]);
  const itineraryCount = itineraries?.length ?? 0;
  const publicCount = itineraries?.filter((itinerary) => itinerary.is_public).length ?? 0;
  const dictionary = getDictionary(safeLocale);
  const copy = dictionary.app;
  const handleFallback = copy.traveler.toLowerCase();

  return (
    <main className="overflow-x-hidden px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto grid w-full max-w-7xl min-w-0 gap-6">
        <section className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,360px)]">
          <div className="min-w-0 rounded-lg border bg-card p-6 shadow-sm">
            <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
              <div className="min-w-0">
                <p className="text-sm text-muted-foreground">{copy.signedInAs} @{profile?.username ?? handleFallback}</p>
                <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">{copy.welcome}{profile?.display_name ? `, ${profile.display_name}` : ""}</h1>
                <p className="mt-3 max-w-2xl text-muted-foreground">{copy.dashboardIntro}</p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Button asChild>
                  <Link href={`/${safeLocale}/app/new`}>
                    <Plus className="size-4" />
                    {copy.newItinerary}
                  </Link>
                </Button>
              </div>
            </div>
          </div>

          <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-1">
            <div className="min-w-0 rounded-lg border bg-card p-4">
              <p className="text-sm text-muted-foreground">{copy.saved}</p>
              <p className="mt-2 text-3xl font-semibold">{itineraryCount}</p>
            </div>
            <div className="min-w-0 rounded-lg border bg-card p-4">
              <p className="text-sm text-muted-foreground">{copy.public}</p>
              <p className="mt-2 text-3xl font-semibold">{publicCount}</p>
            </div>
            <div className="min-w-0 rounded-lg border bg-card p-4">
              <p className="text-sm text-muted-foreground">{copy.mode}</p>
              <p className="mt-2 text-lg font-semibold">{copy.privateFirst}</p>
            </div>
          </div>
        </section>

        <section className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
          <Card>
            <CardHeader>
              <CardTitle>{copy.savedItineraries}</CardTitle>
              <CardDescription>{copy.savedDescription}</CardDescription>
            </CardHeader>
            <CardContent>
              {itineraries?.length ? (
                <div className="grid min-w-0 gap-3">
                  {itineraries.map((itinerary) => (
                    <Link key={itinerary.id} href={`/${safeLocale}/app/itineraries/${itinerary.id}` as NextRoute} className="group min-w-0 rounded-lg border bg-background/60 p-4 transition hover:border-primary/40 hover:bg-accent/60">
                      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-medium group-hover:text-accent-foreground">{itinerary.title}</div>
                          <div className="mt-1 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
                            <span className="inline-flex min-w-0 items-center gap-1">
                              <MapPinned className="size-4 shrink-0" />
                              <span className="truncate">{itinerary.destination}</span>
                            </span>
                            <span className="inline-flex items-center gap-1 whitespace-nowrap">
                              <CalendarDays className="size-4 shrink-0" />
                              {new Date(itinerary.updated_at).toLocaleDateString(safeLocale, { month: "short", day: "numeric" })}
                            </span>
                          </div>
                        </div>
                        <span className="w-fit shrink-0 rounded-md bg-secondary px-2.5 py-1 text-xs font-medium text-secondary-foreground">{itinerary.is_public ? copy.public : copy.private}</span>
                      </div>
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="grid place-items-center rounded-lg border border-dashed bg-background/50 p-10 text-center">
                  <div className="max-w-sm">
                    <div className="mx-auto flex size-12 items-center justify-center rounded-md bg-primary/10 text-primary">
                      <MapPinned className="size-6" />
                    </div>
                    <h2 className="mt-4 text-lg font-semibold">{copy.noItinerariesTitle}</h2>
                    <p className="mt-2 text-sm text-muted-foreground">{copy.noItinerariesBody}</p>
                    <Button asChild className="mt-5">
                      <Link href={`/${safeLocale}/app/new`}>
                        <Plus className="size-4" />
                        {copy.newItinerary}
                      </Link>
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{copy.planningFlow}</CardTitle>
              <CardDescription>{copy.planningFlowDescription}</CardDescription>
            </CardHeader>
            <CardContent className="grid min-w-0 gap-3">
              {copy.flowItems.map((item, index) => (
                <div key={item} className="flex min-w-0 items-start gap-3 rounded-md border bg-background/60 p-3">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-secondary text-xs font-semibold">{index + 1}</span>
                  <span className="min-w-0 text-sm text-muted-foreground">{item}</span>
                </div>
              ))}
              <Button asChild variant="outline" className="mt-2">
                <Link href={`/${safeLocale}/app/profile`}>
                  <Eye className="size-4" />
                  {copy.viewProfile}
                </Link>
              </Button>
            </CardContent>
          </Card>
        </section>
      </div>
    </main>
  );
}
