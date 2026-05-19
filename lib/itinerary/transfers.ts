import { createSupabaseServerClient } from "@/lib/supabase/server";

type SupabaseServerClient = Awaited<ReturnType<typeof createSupabaseServerClient>>;

type TransferMode = "walking" | "transit" | "driving";

type ActivityForTransfer = {
  id: string;
  latitude: number | null;
  longitude: number | null;
  sort_order: number;
};

type RouteEstimate = {
  travelMode: TransferMode;
  durationSeconds: number;
  distanceMeters: number | null;
  providerPayload: unknown;
};

const walkingThresholdSeconds = 30 * 60;
const transitThresholdSeconds = 90 * 60;

function getRoutesApiKey() {
  return process.env.GOOGLE_ROUTES_API_KEY?.trim() || process.env.GOOGLE_PLACES_API_KEY?.trim() || null;
}

function hasCoordinates(activity: ActivityForTransfer): activity is ActivityForTransfer & { latitude: number; longitude: number } {
  return (
    typeof activity.latitude === "number" &&
    Number.isFinite(activity.latitude) &&
    typeof activity.longitude === "number" &&
    Number.isFinite(activity.longitude)
  );
}

async function computeRouteEstimate(from: ActivityForTransfer & { latitude: number; longitude: number }, to: ActivityForTransfer & { latitude: number; longitude: number }, mode: TransferMode): Promise<RouteEstimate | null> {
  const apiKey = getRoutesApiKey();

  if (!apiKey) {
    return null;
  }

  const response = await fetch("https://routes.googleapis.com/directions/v2:computeRoutes", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": apiKey,
      "X-Goog-FieldMask": "routes.duration,routes.staticDuration,routes.distanceMeters,routes.travelAdvisory",
    },
    body: JSON.stringify({
      origin: { location: { latLng: { latitude: from.latitude, longitude: from.longitude } } },
      destination: { location: { latLng: { latitude: to.latitude, longitude: to.longitude } } },
      travelMode: mode.toUpperCase(),
      routingPreference: mode === "driving" ? "TRAFFIC_UNAWARE" : undefined,
      computeAlternativeRoutes: false,
      languageCode: "en",
      units: "METRIC",
    }),
    next: { revalidate: 86_400 },
  });

  if (!response.ok) {
    return null;
  }

  const payload = (await response.json()) as { routes?: Array<{ duration?: string; staticDuration?: string; distanceMeters?: number }> };
  const route = payload.routes?.[0];
  const durationText = route?.duration ?? route?.staticDuration;
  const durationSeconds = durationText ? Number.parseInt(durationText.replace("s", ""), 10) : NaN;

  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) {
    return null;
  }

  return {
    travelMode: mode,
    durationSeconds,
    distanceMeters: typeof route?.distanceMeters === "number" ? route.distanceMeters : null,
    providerPayload: route ?? null,
  };
}

async function chooseBestTransferEstimate(from: ActivityForTransfer & { latitude: number; longitude: number }, to: ActivityForTransfer & { latitude: number; longitude: number }) {
  const walking = await computeRouteEstimate(from, to, "walking");
  if (walking && walking.durationSeconds <= walkingThresholdSeconds) {
    return walking;
  }

  const transit = await computeRouteEstimate(from, to, "transit");
  if (transit && transit.durationSeconds <= transitThresholdSeconds) {
    return transit;
  }

  const driving = await computeRouteEstimate(from, to, "driving");
  return driving ?? transit ?? null;
}

export async function recomputeTransferEstimatesForDay(supabase: SupabaseServerClient, itineraryId: string, dayId: string) {
  const { data: activities } = await supabase
    .from("activities")
    .select("id, latitude, longitude, sort_order")
    .eq("itinerary_id", itineraryId)
    .eq("day_id", dayId)
    .order("sort_order");

  await supabase.from("activity_transfer_estimates").delete().eq("itinerary_id", itineraryId).eq("day_id", dayId);

  const rows = [];
  const orderedActivities = (activities ?? []) as ActivityForTransfer[];

  for (let index = 0; index < orderedActivities.length - 1; index += 1) {
    const from = orderedActivities[index];
    const to = orderedActivities[index + 1];

    if (!hasCoordinates(from) || !hasCoordinates(to)) {
      continue;
    }

    try {
      const estimate = await chooseBestTransferEstimate(from, to);
      if (!estimate) continue;

      rows.push({
        itinerary_id: itineraryId,
        day_id: dayId,
        from_activity_id: from.id,
        to_activity_id: to.id,
        travel_mode: estimate.travelMode,
        duration_seconds: estimate.durationSeconds,
        distance_meters: estimate.distanceMeters,
        provider: "google_routes",
        provider_payload: estimate.providerPayload,
        calculated_at: new Date().toISOString(),
      });
    } catch (error) {
      console.warn("Failed to compute Google route transfer estimate.", error);
    }
  }

  if (rows.length) {
    await supabase.from("activity_transfer_estimates").insert(rows);
  }
}

export async function recomputeTransferEstimatesForItinerary(supabase: SupabaseServerClient, itineraryId: string) {
  const { data: days } = await supabase.from("itinerary_days").select("id").eq("itinerary_id", itineraryId);

  for (const day of days ?? []) {
    await recomputeTransferEstimatesForDay(supabase, itineraryId, day.id);
  }
}
