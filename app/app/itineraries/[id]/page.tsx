import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { V0ItineraryShell } from "@/components/itinerary/v0-itinerary-shell";
import { getTripEntitlement } from "@/lib/billing/entitlements";
import { getItineraryAccess } from "@/lib/itinerary/access";
import { getItineraryViewModel } from "@/lib/itinerary/queries";
import { NOINDEX_ROBOTS } from "@/lib/seo";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type OwnerItineraryPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ edit?: string; generated?: string }>;
};

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Trip Workspace",
  description: "Edit your Travelplanio itinerary.",
  robots: NOINDEX_ROBOTS,
};

export default async function OwnerItineraryPage({ params, searchParams }: OwnerItineraryPageProps) {
  const { id } = await params;
  const { edit, generated } = await searchParams;
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const itinerary = await getItineraryViewModel(id);
  const { data: profile } = user ? await supabase.from("profiles").select("username, display_name").eq("id", user.id).single() : { data: null };

  if (!itinerary) {
    notFound();
  }

  const access = await getItineraryAccess(supabase, id, user.id);

  if (!access.canView) {
    notFound();
  }

  const entitlement = await getTripEntitlement(itinerary.owner_id ?? user.id, id, supabase);

  return (
    <V0ItineraryShell
      itinerary={itinerary}
      readonly={!access.canEditContent}
      access={access}
      userId={user.id}
      initialEditMode={edit === "1"}
      showGenerationFeedback={generated === "1"}
      accountProfile={profile ? { ...profile, email: user.email } : { email: user.email }}
      billing={{
        entitlementKind: entitlement.kind,
        maxDaysPerTrip: entitlement.limits.maxDaysPerTrip,
        maxActivitiesPerDay: entitlement.limits.maxActivitiesPerDay,
        canUseCollaboration: entitlement.limits.collaboration,
      }}
    />
  );
}
