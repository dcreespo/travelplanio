import { createSupabaseServerClient } from "@/lib/supabase/server";

type SupabaseServerClient = Awaited<ReturnType<typeof createSupabaseServerClient>>;

export async function recomputeTransferEstimatesForDay(_supabase: SupabaseServerClient, _itineraryId: string, _dayId: string) {
  void _supabase;
  void _itineraryId;
  void _dayId;
  return;
}

export async function recomputeTransferEstimatesForItinerary(_supabase: SupabaseServerClient, _itineraryId: string) {
  void _supabase;
  void _itineraryId;
  return;
}
