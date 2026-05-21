import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { V0AppShell } from "@/components/app/v0-app-shell";
import { getTripEntitlement } from "@/lib/billing/entitlements";
import { NOINDEX_ROBOTS } from "@/lib/seo";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "New Itinerary",
  description: "Create a new Travelplanio itinerary.",
  robots: NOINDEX_ROBOTS,
};

export default async function NewItineraryPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase.from("profiles").select("username, display_name").eq("id", user.id).single();
  const entitlement = await getTripEntitlement(user.id, null, supabase);

  return <V0AppShell trips={[]} profile={profile ? { ...profile, email: user.email } : { email: user.email }} initialTab="create" maxDaysPerTrip={entitlement.limits.maxDaysPerTrip} />;
}
