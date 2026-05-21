import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { GuestCreateShell } from "@/components/app/guest-create-shell";
import { PublicHeader } from "@/components/navigation/public-header";
import { NOINDEX_ROBOTS } from "@/lib/seo";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Create an AI Itinerary",
  description: "Choose a destination and dates to start a Travelplanio itinerary.",
  alternates: {
    canonical: "/new",
  },
  robots: NOINDEX_ROBOTS,
};

export default async function PublicNewItineraryPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    redirect("/app/new");
  }

  return (
    <div className="min-h-screen bg-background">
      <PublicHeader />
      <GuestCreateShell />
    </div>
  );
}
