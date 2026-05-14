import Link from "next/link";
import type { Route as NextRoute } from "next";
import { redirect } from "next/navigation";
import { LogOut, Plus, Route } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { logoutAction } from "@/lib/auth/actions";
import { isLocale } from "@/lib/i18n/config";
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

  return (
    <main className="min-h-screen px-5 py-8 sm:px-8">
      <div className="mx-auto w-full max-w-6xl">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <Link href={`/${safeLocale}`} className="flex items-center gap-2 font-semibold tracking-tight">
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Route className="size-4" />
            </span>
            Travelplanio
          </Link>
          <form action={logoutAction}>
            <input type="hidden" name="locale" value={safeLocale} />
            <Button type="submit" variant="outline">
              <LogOut className="size-4" />
              Sign out
            </Button>
          </form>
        </header>

        <section className="mt-12 grid gap-6 lg:grid-cols-[0.85fr_1.15fr]">
          <Card>
            <CardHeader>
              <CardDescription>Signed in as @{profile?.username ?? "traveler"}</CardDescription>
              <CardTitle className="text-3xl">Welcome{profile?.display_name ? `, ${profile.display_name}` : ""}</CardTitle>
              <CardDescription>Create and manage your saved itineraries from here.</CardDescription>
            </CardHeader>
            <CardContent>
              <Button asChild>
                <Link href={`/${safeLocale}/app/new`}>
                  <Plus className="size-4" />
                  New itinerary
                </Link>
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Saved itineraries</CardTitle>
              <CardDescription>Your most recently updated plans will appear here.</CardDescription>
            </CardHeader>
            <CardContent>
              {itineraries?.length ? (
                <div className="grid gap-3">
                  {itineraries.map((itinerary) => (
                    <Link key={itinerary.id} href={`/${safeLocale}/app/itineraries/${itinerary.id}` as NextRoute} className="rounded-lg border p-4 transition hover:bg-accent">
                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <div className="font-medium">{itinerary.title}</div>
                          <div className="text-sm text-muted-foreground">{itinerary.destination}</div>
                        </div>
                        <span className="rounded-full bg-secondary px-2 py-1 text-xs text-secondary-foreground">{itinerary.is_public ? "Public" : "Private"}</span>
                      </div>
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">No itineraries yet. Generate your first route-ready plan in Phase 3.</div>
              )}
            </CardContent>
          </Card>
        </section>
      </div>
    </main>
  );
}
