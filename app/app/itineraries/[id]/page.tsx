import { notFound } from "next/navigation";

import { V0ItineraryShell } from "@/components/itinerary/v0-itinerary-shell";
import { getItineraryViewModel } from "@/lib/itinerary/queries";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type OwnerItineraryPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ edit?: string }>;
};

export const dynamic = "force-dynamic";

export default async function OwnerItineraryPage({ params, searchParams }: OwnerItineraryPageProps) {
  const { id } = await params;
  const { edit } = await searchParams;
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const itinerary = await getItineraryViewModel(id);
  const { data: profile } = user ? await supabase.from("profiles").select("username, display_name").eq("id", user.id).single() : { data: null };

  if (!itinerary) {
    notFound();
  }

  return <V0ItineraryShell itinerary={itinerary} initialEditMode={edit === "1"} accountProfile={profile ? { ...profile, email: user?.email } : { email: user?.email }} />;
}
