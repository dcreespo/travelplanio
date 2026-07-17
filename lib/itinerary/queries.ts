import type { ItineraryActivity, ItineraryBase, ItineraryDay, ItineraryTransfer, ItineraryViewModel } from "@/components/itinerary/types";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function getItineraryViewModel(id: string): Promise<ItineraryViewModel | null> {
  const supabase = await createSupabaseServerClient();
  const [
    { data: itinerary, error: itineraryError },
    { data: days, error: daysError },
    { data: activities, error: activitiesError },
    { data: bases, error: basesError },
    { data: itineraryTransfers, error: transfersError },
  ] = await Promise.all([
    supabase
      .from("itineraries")
      .select(
        "id, owner_id, title, destination, destination_google_place_id, destination_kind, planning_mode, destination_latitude, destination_longitude, destination_viewport, start_date, end_date, is_public, is_favorite",
      )
      .eq("id", id)
      .single(),
    supabase.from("itinerary_days").select("id, base_id, day_number, date, title, summary, sort_order").eq("itinerary_id", id).order("sort_order"),
    supabase
      .from("activities")
      .select(
        "id, day_id, activity_type, time_slot, title, description, category, notes, place_name, address, latitude, longitude, google_place_id, provider_payload, estimated_duration_minutes, sort_order, activity_place_images(id, provider, width, height, attribution_text, attribution_html)",
      )
      .eq("itinerary_id", id)
      .order("sort_order"),
    supabase
      .from("itinerary_bases")
      .select("id, itinerary_id, label, formatted_address, google_place_id, place_kind, latitude, longitude, viewport, sort_order")
      .eq("itinerary_id", id)
      .order("sort_order"),
    supabase
      .from("itinerary_transfers")
      .select("id, itinerary_id, day_id, from_base_id, to_base_id, transport_mode, estimated_duration_minutes, summary, sort_order")
      .eq("itinerary_id", id)
      .order("sort_order"),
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

  if (basesError) {
    throw new Error(basesError.message);
  }

  if (transfersError) {
    throw new Error(transfersError.message);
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
  const normalizedBases = (bases ?? []) as ItineraryBase[];
  const fallbackBase: ItineraryBase = {
    id: `legacy-${itinerary.id}`,
    itinerary_id: itinerary.id,
    label: itinerary.destination,
    formatted_address: itinerary.destination,
    google_place_id: itinerary.destination_google_place_id ?? null,
    place_kind: itinerary.destination_kind === "city" ? "city" : "unknown",
    latitude: itinerary.destination_latitude ?? null,
    longitude: itinerary.destination_longitude ?? null,
    viewport: itinerary.destination_viewport ?? null,
    sort_order: 0,
  };
  const resolvedBases = normalizedBases.length > 0 ? normalizedBases : [fallbackBase];
  const normalizedTransfers = (itineraryTransfers ?? []) as ItineraryTransfer[];
  const normalizedDays = ((days ?? []) as Omit<ItineraryDay, "activities" | "transfer_estimates" | "itinerary_transfers">[]).map((day) => ({
    ...day,
    base_id: day.base_id ?? resolvedBases[0]?.id ?? null,
    activities: normalizedActivities.filter((activity) => activity.day_id === day.id),
    transfer_estimates: [],
    itinerary_transfers: normalizedTransfers.filter((transfer) => transfer.day_id === day.id),
  }));

  return {
    ...itinerary,
    destination_kind: itinerary.destination_kind ?? "unknown",
    planning_mode: itinerary.planning_mode ?? "single_base",
    destination_google_place_id: itinerary.destination_google_place_id ?? null,
    destination_latitude: itinerary.destination_latitude ?? null,
    destination_longitude: itinerary.destination_longitude ?? null,
    destination_viewport: itinerary.destination_viewport ?? null,
    bases: resolvedBases,
    days: normalizedDays,
  } as ItineraryViewModel;
}
