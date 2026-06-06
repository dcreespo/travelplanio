import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CheckCircle2, CreditCard, MapPinned } from "lucide-react";

import { PublicHeader } from "@/components/navigation/public-header";
import { Button } from "@/components/ui/button";
import { hasActivePro, hasTripPass } from "@/lib/billing/entitlements";
import { DEFAULT_OG_IMAGE, SITE_NAME, SITE_OG_IMAGE } from "@/lib/seo";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const tripPassDescription =
  "Unlock premium Travelplanio features for one saved itinerary with Trip Pass. Get higher trip limits, more AI edits, and collaboration for a single trip.";

export const metadata: Metadata = {
  title: "Trip Pass for One Travel Itinerary",
  description: tripPassDescription,
  alternates: {
    canonical: "/trip-pass",
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: "Trip Pass for One Travel Itinerary | Travelplanio",
    description: tripPassDescription,
    url: "/trip-pass",
    siteName: SITE_NAME,
    images: DEFAULT_OG_IMAGE,
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Trip Pass for One Travel Itinerary | Travelplanio",
    description: tripPassDescription,
    images: [SITE_OG_IMAGE],
  },
};

export default async function TripPassPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const isPro = user ? await hasActivePro(user.id, supabase) : false;
  const { data: ownedItineraries } = user
    ? await supabase.from("itineraries").select("id, title, destination").eq("owner_id", user.id).order("updated_at", { ascending: false }).limit(6)
    : { data: [] };

  const eligibleTrips = [];
  for (const itinerary of ownedItineraries ?? []) {
    if (!isPro && !(await hasTripPass(user!.id, itinerary.id, supabase))) {
      eligibleTrips.push(itinerary);
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <PublicHeader />
      <main className="mx-auto grid max-w-6xl gap-10 px-4 pb-20 pt-32 sm:px-6 lg:grid-cols-[minmax(0,0.95fr)_minmax(320px,0.7fr)] lg:px-8">
        <section className="min-w-0">
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-sm font-medium text-primary">
            <CreditCard className="size-4" />
            One saved trip
          </div>
          <h1 className="mt-5 max-w-3xl text-4xl font-bold tracking-tight sm:text-5xl">Trip Pass unlocks premium features for one existing itinerary.</h1>
          <p className="mt-5 max-w-2xl text-base leading-7 text-muted-foreground">
            Create and save a trip first, then unlock that specific itinerary from its trip page, your dashboard, or a premium limit prompt. Trip Pass is not an account plan or a future-trip purchase.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg" className="bg-primary text-primary-foreground hover:bg-primary/90">
              <Link href="/new">
                Create a trip
                <ArrowRight className="size-4" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="/app">View my trips</Link>
            </Button>
          </div>
        </section>

        <aside className="rounded-2xl border border-border bg-card p-5 shadow-2xl shadow-primary/5">
          <div className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <MapPinned className="size-6" />
          </div>
          <h2 className="mt-5 text-2xl font-bold">What Trip Pass includes</h2>
          <ul className="mt-5 grid gap-3 text-sm text-muted-foreground">
            {["Unlock 1 existing premium trip", "Up to 21 days", "5 AI trip generations", "50 AI edits", "Collaborative editing"].map((feature) => (
              <li key={feature} className="flex items-center gap-3">
                <CheckCircle2 className="size-4 shrink-0 text-primary" />
                {feature}
              </li>
            ))}
          </ul>

          {isPro ? (
            <div className="mt-6 rounded-2xl border border-primary/20 bg-primary/10 p-4 text-sm text-muted-foreground">
              Your Pro plan already unlocks premium features account-wide, so you do not need Trip Pass.
            </div>
          ) : eligibleTrips.length ? (
            <div className="mt-6 grid gap-3">
              <h3 className="text-sm font-semibold text-foreground">Choose a trip to unlock</h3>
              {eligibleTrips.map((trip) => (
                <Button key={trip.id} asChild variant="outline" className="h-auto justify-start px-3 py-3 text-left">
                  <Link href={`/app/itineraries/${trip.id}`}>
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{trip.title}</span>
                      <span className="block truncate text-xs text-muted-foreground">{trip.destination}</span>
                    </span>
                  </Link>
                </Button>
              ))}
            </div>
          ) : null}
        </aside>
      </main>
    </div>
  );
}
