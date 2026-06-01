import { createSupabaseServerClient } from "@/lib/supabase/server";

type SupabaseServerClient = Awaited<ReturnType<typeof createSupabaseServerClient>>;

export async function recomputeTransferEstimatesForDay(supabase: SupabaseServerClient, itineraryId: string, dayId: string) {
  await supabase.from("activity_transfer_estimates").delete().eq("itinerary_id", itineraryId).eq("day_id", dayId);
}

export async function recomputeTransferEstimatesForItinerary(supabase: SupabaseServerClient, itineraryId: string) {
  const { data: days } = await supabase.from("itinerary_days").select("id").eq("itinerary_id", itineraryId);

  for (const day of days ?? []) {
    await recomputeTransferEstimatesForDay(supabase, itineraryId, day.id);
  }
}
