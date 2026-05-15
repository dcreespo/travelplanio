import type { ItineraryActivity, ItineraryDay, ItineraryViewModel } from "@/components/itinerary/types";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function getItineraryViewModel(id: string): Promise<ItineraryViewModel | null> {
  const supabase = await createSupabaseServerClient();
  const [{ data: itinerary }, { data: days }, { data: activities }] = await Promise.all([
    supabase.from("itineraries").select("id, title, destination, start_date, end_date, is_public, is_favorite").eq("id", id).single(),
    supabase.from("itinerary_days").select("id, day_number, date, title, summary, sort_order").eq("itinerary_id", id).order("sort_order"),
    supabase
      .from("activities")
      .select(
        "id, day_id, activity_type, time_slot, title, description, category, notes, place_name, address, latitude, longitude, estimated_duration_minutes, sort_order",
      )
      .eq("itinerary_id", id)
      .order("sort_order"),
  ]);

  if (!itinerary) {
    return null;
  }

  const normalizedActivities = (activities ?? []) as ItineraryActivity[];
  const normalizedDays = ((days ?? []) as Omit<ItineraryDay, "activities">[]).map((day) => ({
    ...day,
    activities: normalizedActivities.filter((activity) => activity.day_id === day.id),
  }));

  return {
    ...itinerary,
    days: normalizedDays,
  } as ItineraryViewModel;
}
