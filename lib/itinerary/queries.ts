import type { ActivityTransferEstimate, ItineraryActivity, ItineraryDay, ItineraryViewModel } from "@/components/itinerary/types";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function getItineraryViewModel(id: string): Promise<ItineraryViewModel | null> {
  const supabase = await createSupabaseServerClient();
  const [
    { data: itinerary, error: itineraryError },
    { data: days, error: daysError },
    { data: activities, error: activitiesError },
    { data: transferEstimates, error: transferEstimatesError },
  ] = await Promise.all([
    supabase.from("itineraries").select("id, owner_id, title, destination, start_date, end_date, is_public, is_favorite").eq("id", id).single(),
    supabase.from("itinerary_days").select("id, day_number, date, title, summary, sort_order").eq("itinerary_id", id).order("sort_order"),
    supabase
      .from("activities")
      .select(
        "id, day_id, activity_type, time_slot, title, description, category, notes, place_name, address, latitude, longitude, google_place_id, provider_payload, estimated_duration_minutes, sort_order, activity_place_images(id, provider, width, height, attribution_text, attribution_html)",
      )
      .eq("itinerary_id", id)
      .order("sort_order"),
    supabase
      .from("activity_transfer_estimates")
      .select("id, day_id, from_activity_id, to_activity_id, travel_mode, duration_seconds, distance_meters")
      .eq("itinerary_id", id),
  ]);

  if (itineraryError || !itinerary) {
    return null;
  }

  if (daysError) {
    throw new Error(daysError.message);
  }

  if (activitiesError) {
    throw new Error(activitiesError.message);
  }

  if (transferEstimatesError && transferEstimatesError.code !== "42P01") {
    throw new Error(transferEstimatesError.message);
  }

  const normalizedActivities = (activities ?? []).map((activity) => {
    const images = (activity.activity_place_images ?? []) as ItineraryActivity["image"][];
    const { activity_place_images, ...rest } = activity;
    void activity_place_images;
    return {
      ...rest,
      image: images[0] ?? null,
    };
  }) as ItineraryActivity[];
  const normalizedDays = ((days ?? []) as Omit<ItineraryDay, "activities" | "transfer_estimates">[]).map((day) => ({
    ...day,
    activities: normalizedActivities.filter((activity) => activity.day_id === day.id),
    transfer_estimates: ((transferEstimates ?? []) as ActivityTransferEstimate[]).filter((estimate) => estimate.day_id === day.id),
  }));

  return {
    ...itinerary,
    days: normalizedDays,
  } as ItineraryViewModel;
}
