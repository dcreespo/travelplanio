"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { assertLimitAllowed, canAddActivityToDay, canAddDay } from "@/lib/billing/entitlements";
import { requireItineraryEditorAccess, requireItineraryOwner } from "@/lib/itinerary/access";
import { addDays } from "@/lib/itinerary/dates";
import { STOP_NOTES_MAX_LENGTH } from "@/lib/itinerary/notes";
import {
  createGooglePlaceDestinationScope,
  findGooglePlace,
  getGoogleMapPoiDetails,
  getGooglePlaceDetails,
  isGooglePlaceInDestinationScope,
  isInvalidGooglePlaceIdError,
  type GooglePlaceDetails,
  type GooglePlaceViewport,
} from "@/lib/places/google";
import { backfillGooglePlacePhotosForItinerary, upsertGooglePlacePhotoForActivity } from "@/lib/places/photo-metadata";
import { createSupabaseServerClient } from "@/lib/supabase/server";

function getRequiredString(formData: FormData, name: string) {
  const value = String(formData.get(name) ?? "").trim();

  if (!value) {
    throw new Error(`${name} is required.`);
  }

  return value;
}

function revalidateItinerary(itineraryId: string) {
  revalidatePath(`/app/itineraries/${itineraryId}`);
  revalidatePath(`/itineraries/${itineraryId}`);
  revalidatePath("/app");
}

async function renumberActivities(supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>, itineraryId: string, dayId: string) {
  const { data: activities } = await supabase.from("activities").select("id").eq("itinerary_id", itineraryId).eq("day_id", dayId).order("sort_order");

  await Promise.all((activities ?? []).map((activity, sortOrder) => supabase.from("activities").update({ sort_order: sortOrder }).eq("id", activity.id).eq("itinerary_id", itineraryId).eq("day_id", dayId)));
}

async function renumberDays(supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>, itineraryId: string) {
  const { data: days } = await supabase.from("itinerary_days").select("id").eq("itinerary_id", itineraryId).order("sort_order");

  await Promise.all((days ?? []).map((day, index) => supabase.from("itinerary_days").update({ day_number: index + 1, sort_order: index }).eq("id", day.id).eq("itinerary_id", itineraryId)));
}

async function rebuildBaseTransfers(supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>, itineraryId: string) {
  const { data: days, error } = await supabase
    .from("itinerary_days")
    .select("id, base_id, sort_order")
    .eq("itinerary_id", itineraryId)
    .order("sort_order");

  if (error) throw new Error(error.message);

  const { error: deleteError } = await supabase.from("itinerary_transfers").delete().eq("itinerary_id", itineraryId);
  if (deleteError) throw new Error(deleteError.message);

  const transfers = (days ?? []).flatMap((day, index) => {
    const previous = index > 0 ? days?.[index - 1] : null;
    if (!previous?.base_id || !day.base_id || previous.base_id === day.base_id) return [];
    return [{
      itinerary_id: itineraryId,
      day_id: day.id,
      from_base_id: previous.base_id,
      to_base_id: day.base_id,
      transport_mode: "other",
      estimated_duration_minutes: null,
      summary: "Transfer to the next trip base.",
      sort_order: 0,
    }];
  });

  if (transfers.length) {
    const { error: transferError } = await supabase.from("itinerary_transfers").insert(transfers);
    if (transferError) throw new Error(transferError.message);
  }
}

async function requireGooglePlaceDetails(formData: FormData, destination: string) {
  const googlePlaceId = getRequiredString(formData, "googlePlaceId");
  const sessionToken = String(formData.get("googlePlaceSessionToken") ?? "").trim() || undefined;
  let place: GooglePlaceDetails | null = null;

  try {
    place = await getGooglePlaceDetails(googlePlaceId, "en", sessionToken, {
      source: "manualActivity.validation",
      placeId: googlePlaceId,
    });
  } catch (error) {
    if (!isInvalidGooglePlaceIdError(error)) {
      throw error;
    }

    const query = [formData.get("placeName"), formData.get("address"), destination].map((value) => String(value ?? "").trim()).filter(Boolean).join(", ");
    const refreshed = await findGooglePlace(query, "en", { source: "manualActivity.validation.refreshByText" });

    if (refreshed?.id) {
      const fallbackAddress = String(formData.get("address") ?? "").trim() || null;
      const fallbackName = String(formData.get("placeName") ?? "").trim();
      const label = refreshed.displayName?.text ?? fallbackName;
      const secondaryText = refreshed.formattedAddress ?? fallbackAddress;

      place = {
        placeId: refreshed.id,
        label,
        secondaryText,
        description: [label, secondaryText].filter(Boolean).join(", "),
        types: refreshed.types ?? [],
        latitude: refreshed.location?.latitude ?? null,
        longitude: refreshed.location?.longitude ?? null,
        viewport: refreshed.viewport ?? null,
        providerPayload: refreshed,
      };
    }
  }

  if (!place?.placeId || typeof place.latitude !== "number" || typeof place.longitude !== "number") {
    throw new Error("Select a valid Google place before saving this activity.");
  }

  return place;
}

function activityPlacePatch(place: GooglePlaceDetails) {
  return {
    place_name: place.label,
    address: place.secondaryText,
    latitude: place.latitude,
    longitude: place.longitude,
    google_place_id: place.placeId,
    provider_payload: place.providerPayload,
  };
}

function formatPlaceType(value: string | null | undefined) {
  return value ? value.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase()) : null;
}

function inferActivityType(types: string[] = []) {
  return types.some((type) => ["restaurant", "cafe", "bar", "bakery", "meal_takeaway", "meal_delivery"].includes(type)) ? "meal" : "activity";
}

function inferTimeSlot(activityType: "activity" | "meal") {
  return activityType === "meal" ? "lunch" : "afternoon";
}

function activityDefaultsFromGooglePlace(place: GooglePlaceDetails) {
  const payload = place.providerPayload as { types?: string[] } | null;
  const types = Array.isArray(payload?.types) ? payload.types : [];
  const activityType = inferActivityType(types);
  const primaryType = types.find((type) => !["point_of_interest", "establishment"].includes(type));
  const title = place.label;
  const locationText = place.secondaryText ? ` at ${place.secondaryText}` : "";

  return {
    activity_type: activityType,
    time_slot: inferTimeSlot(activityType),
    title,
    description: `Visit ${title}${locationText}.`,
    category: formatPlaceType(primaryType),
    notes: null,
    estimated_duration_minutes: null,
  };
}

function getInsertPosition(formData: FormData) {
  const rawValue = String(formData.get("insertPosition") ?? "").trim();
  if (!rawValue) return null;
  const position = Number(rawValue);
  return Number.isInteger(position) && position >= 0 ? position : null;
}

function distanceKm(from: { latitude: number; longitude: number }, to: { latitude: number; longitude: number }) {
  const earthRadiusKm = 6371;
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
  const fromLat = toRadians(from.latitude);
  const toLat = toRadians(to.latitude);
  const deltaLat = toRadians(to.latitude - from.latitude);
  const deltaLng = toRadians(to.longitude - from.longitude);
  const haversine = Math.sin(deltaLat / 2) ** 2 + Math.cos(fromLat) * Math.cos(toLat) * Math.sin(deltaLng / 2) ** 2;
  return 2 * earthRadiusKm * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
}

async function assertPlaceNearDestination(place: GooglePlaceDetails, destination: string) {
  if (typeof place.latitude !== "number" || typeof place.longitude !== "number") {
    throw new Error("Selected place has no coordinates.");
  }

  const destinationPlace = await findGooglePlace(destination, "en", { source: "places.destinationProximity" });
  const destinationLocation = destinationPlace?.location;

  const destinationLatitude = destinationLocation?.latitude;
  const destinationLongitude = destinationLocation?.longitude;

  if (typeof destinationLatitude !== "number" || typeof destinationLongitude !== "number") {
    return;
  }

  if (distanceKm({ latitude: place.latitude, longitude: place.longitude }, { latitude: destinationLatitude, longitude: destinationLongitude }) > 80) {
    throw new Error("Selected place must be in the trip destination city.");
  }
}

async function assertPlaceInDayBase(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  itineraryId: string,
  dayId: string,
  place: GooglePlaceDetails,
  fallbackDestination: string,
) {
  const { data: day } = await supabase
    .from("itinerary_days")
    .select("base_id")
    .eq("id", dayId)
    .eq("itinerary_id", itineraryId)
    .single();
  const { data: base } = day?.base_id
    ? await supabase
        .from("itinerary_bases")
        .select("label, latitude, longitude, viewport")
        .eq("id", day.base_id)
        .eq("itinerary_id", itineraryId)
        .single()
    : { data: null };

  if (base && typeof base.latitude === "number" && typeof base.longitude === "number") {
    const scope = createGooglePlaceDestinationScope({
      latitude: base.latitude,
      longitude: base.longitude,
      viewport: base.viewport as GooglePlaceViewport | null,
      dayCount: 1,
    });
    if (!isGooglePlaceInDestinationScope(place, scope)) {
      throw new Error(`Selected place must be near ${base.label}.`);
    }
    return;
  }

  await assertPlaceNearDestination(place, fallbackDestination);
}

export async function updateShareAction(formData: FormData) {
  const itineraryId = getRequiredString(formData, "itineraryId");
  const visibility = String(formData.get("visibility") ?? "");
  const isPublic = visibility ? visibility === "public" : formData.get("isPublic") === "on";
  const { supabase } = await requireItineraryOwner(itineraryId);

  await supabase.from("itineraries").update({ is_public: isPublic }).eq("id", itineraryId);
  revalidateItinerary(itineraryId);
}

export async function toggleItineraryFavoriteAction(formData: FormData) {
  const itineraryId = getRequiredString(formData, "itineraryId");
  const isFavorite = String(formData.get("isFavorite") ?? "") === "true";
  const { supabase, user } = await requireItineraryOwner(itineraryId);

  await supabase.from("itineraries").update({ is_favorite: isFavorite }).eq("id", itineraryId).eq("owner_id", user.id);
  revalidateItinerary(itineraryId);
}

export async function deleteItineraryAction(formData: FormData) {
  const itineraryId = getRequiredString(formData, "itineraryId");
  const redirectTo = String(formData.get("redirectTo") ?? "").trim();
  const { supabase, user } = await requireItineraryOwner(itineraryId);

  await supabase.from("itineraries").delete().eq("id", itineraryId).eq("owner_id", user.id);
  revalidatePath("/app");
  revalidatePath(`/app/itineraries/${itineraryId}`);
  revalidatePath(`/itineraries/${itineraryId}`);

  if (redirectTo === "/app") {
    redirect("/app");
  }
}

export async function updateItineraryTitleAction(formData: FormData) {
  const itineraryId = getRequiredString(formData, "itineraryId");
  const title = getRequiredString(formData, "title").slice(0, 160);
  const { supabase } = await requireItineraryEditorAccess(itineraryId);

  await supabase.from("itineraries").update({ title }).eq("id", itineraryId);
  revalidateItinerary(itineraryId);
}

export async function updateDayAction(formData: FormData) {
  const itineraryId = getRequiredString(formData, "itineraryId");
  const dayId = getRequiredString(formData, "dayId");
  const date = String(formData.get("date") ?? "").trim() || null;
  const { supabase } = await requireItineraryEditorAccess(itineraryId);

  await supabase
    .from("itinerary_days")
    .update({
      title: String(formData.get("title") ?? "").trim() || null,
      summary: String(formData.get("summary") ?? "").trim() || null,
      date,
    })
    .eq("id", dayId)
    .eq("itinerary_id", itineraryId);

  revalidateItinerary(itineraryId);
}

const activityNotesSchema = z.object({
  itineraryId: z.string().uuid(),
  activityId: z.string().uuid(),
  notes: z.string().trim().max(STOP_NOTES_MAX_LENGTH).nullable(),
});

export async function updateActivityNotesAction(formData: FormData) {
  const data = activityNotesSchema.parse({
    itineraryId: formData.get("itineraryId"),
    activityId: formData.get("activityId"),
    notes: String(formData.get("notes") ?? "").trim() || null,
  });
  const { supabase } = await requireItineraryEditorAccess(data.itineraryId);
  const { error } = await supabase
    .from("activities")
    .update({ notes: data.notes })
    .eq("id", data.activityId)
    .eq("itinerary_id", data.itineraryId);

  if (error) {
    throw new Error(error.message);
  }

  revalidateItinerary(data.itineraryId);
}

export async function addDayAction(formData: FormData) {
  const itineraryId = getRequiredString(formData, "itineraryId");
  const { supabase, itinerary } = await requireItineraryEditorAccess(itineraryId);
  const { data: days } = await supabase.from("itinerary_days").select("id, base_id").eq("itinerary_id", itineraryId).order("sort_order");
  const dayCount = days?.length ?? 0;

  await assertLimitAllowed(canAddDay(itinerary.owner_id, itineraryId, supabase));

  await supabase.from("itinerary_days").insert({
    itinerary_id: itineraryId,
    day_number: dayCount + 1,
    date: itinerary.start_date ? addDays(itinerary.start_date, dayCount) : null,
    title: `Day ${dayCount + 1}`,
    summary: null,
    sort_order: dayCount,
    base_id: days?.at(-1)?.base_id ?? null,
  });

  await rebuildBaseTransfers(supabase, itineraryId);

  revalidateItinerary(itineraryId);
}

export async function deleteDayAction(formData: FormData) {
  const itineraryId = getRequiredString(formData, "itineraryId");
  const dayId = getRequiredString(formData, "dayId");
  const { supabase } = await requireItineraryEditorAccess(itineraryId);
  const { data: days } = await supabase.from("itinerary_days").select("id").eq("itinerary_id", itineraryId).order("sort_order");

  if ((days?.length ?? 0) <= 1) {
    throw new Error("An itinerary must keep at least 1 day.");
  }

  await supabase.from("itinerary_days").delete().eq("id", dayId).eq("itinerary_id", itineraryId);
  await renumberDays(supabase, itineraryId);
  await rebuildBaseTransfers(supabase, itineraryId);
  revalidateItinerary(itineraryId);
}

export async function deleteActivityAction(formData: FormData) {
  const itineraryId = getRequiredString(formData, "itineraryId");
  const activityId = getRequiredString(formData, "activityId");
  const { supabase } = await requireItineraryEditorAccess(itineraryId);
  const { data: activity } = await supabase.from("activities").select("day_id").eq("id", activityId).eq("itinerary_id", itineraryId).single();

  await supabase.from("activities").delete().eq("id", activityId).eq("itinerary_id", itineraryId);
  if (activity?.day_id) {
    await renumberActivities(supabase, itineraryId, activity.day_id);
  }
  revalidateItinerary(itineraryId);
}

export async function addActivityAction(formData: FormData) {
  const itineraryId = getRequiredString(formData, "itineraryId");
  const dayId = getRequiredString(formData, "dayId");
  const { supabase, itinerary } = await requireItineraryEditorAccess(itineraryId);
  await assertLimitAllowed(canAddActivityToDay(itinerary.owner_id, dayId, supabase));

  const { data: existing } = await supabase.from("activities").select("id, sort_order").eq("itinerary_id", itineraryId).eq("day_id", dayId).order("sort_order");
  const insertPosition = getInsertPosition(formData);
  const clampedInsertPosition = Math.min(insertPosition ?? existing?.length ?? 0, existing?.length ?? 0);
  const sortOrder = clampedInsertPosition;
  const place = await requireGooglePlaceDetails(formData, itinerary.destination);
  await assertPlaceInDayBase(supabase, itineraryId, dayId, place, itinerary.destination);
  const defaults = activityDefaultsFromGooglePlace(place);

  if (existing?.length) {
    await Promise.all(
      existing
        .filter((activity) => (activity.sort_order as number) >= clampedInsertPosition)
        .map((activity) =>
          supabase
            .from("activities")
            .update({ sort_order: (activity.sort_order as number) + 1 })
            .eq("id", activity.id)
            .eq("itinerary_id", itineraryId)
            .eq("day_id", dayId),
        ),
    );
  }

  const { data: insertedActivity, error } = await supabase.from("activities").insert({
    itinerary_id: itineraryId,
    day_id: dayId,
    ...defaults,
    sort_order: sortOrder,
    ...activityPlacePatch(place),
  }).select("id").single();

  if (error) {
    throw new Error(error.message);
  }

  if (insertedActivity?.id) {
    await upsertGooglePlacePhotoForActivity(supabase, {
      itineraryId,
      activityId: insertedActivity.id,
      googlePlaceId: place.placeId,
      languageCode: "en",
    });
  }

  revalidateItinerary(itineraryId);
}

export async function addPoiToTripAction(formData: FormData) {
  const itineraryId = getRequiredString(formData, "itineraryId");
  const dayId = getRequiredString(formData, "dayId");
  const googlePlaceId = getRequiredString(formData, "googlePlaceId");
  const { supabase, itinerary } = await requireItineraryEditorAccess(itineraryId);
  await assertLimitAllowed(canAddActivityToDay(itinerary.owner_id, dayId, supabase));

  const { data: day } = await supabase.from("itinerary_days").select("id").eq("id", dayId).eq("itinerary_id", itineraryId).single();

  if (!day) {
    throw new Error("Day not found.");
  }

  const poi = await getGoogleMapPoiDetails(googlePlaceId, "en");

  if (!poi) {
    throw new Error("Select a valid Google place before adding it to the trip.");
  }

  const place: GooglePlaceDetails = {
    placeId: poi.placeId,
    label: poi.name,
    secondaryText: poi.address,
    description: [poi.name, poi.address].filter(Boolean).join(", "),
    types: poi.types,
    latitude: poi.latitude,
    longitude: poi.longitude,
    viewport: null,
    providerPayload: poi,
  };
  await assertPlaceInDayBase(supabase, itineraryId, dayId, place, itinerary.destination);

  const { data: existing } = await supabase.from("activities").select("sort_order").eq("day_id", dayId).order("sort_order", { ascending: false }).limit(1);
  const sortOrder = ((existing?.[0]?.sort_order as number | undefined) ?? -1) + 1;
  const category = poi.types[0]?.replace(/_/g, " ") ?? null;
  const defaults = activityDefaultsFromGooglePlace(place);

  const { data: insertedActivity, error } = await supabase
    .from("activities")
    .insert({
      itinerary_id: itineraryId,
      day_id: dayId,
      ...defaults,
      category: formatPlaceType(category) ?? defaults.category,
      sort_order: sortOrder,
      ...activityPlacePatch(place),
    })
    .select("id")
    .single();

  if (error) {
    throw new Error(error.message);
  }

  if (insertedActivity?.id) {
    await upsertGooglePlacePhotoForActivity(supabase, {
      itineraryId,
      activityId: insertedActivity.id,
      googlePlaceId: poi.placeId,
      languageCode: "en",
    });
  }

  revalidateItinerary(itineraryId);
}

const reorderSchema = z.object({
  itineraryId: z.string().uuid(),
  dayId: z.string().uuid(),
  activityIds: z.array(z.string().uuid()).min(1),
});

export async function reorderActivitiesAction(input: z.infer<typeof reorderSchema>) {
  const data = reorderSchema.parse(input);
  const { supabase } = await requireItineraryEditorAccess(data.itineraryId);
  const { data: activities } = await supabase.from("activities").select("id").eq("itinerary_id", data.itineraryId).eq("day_id", data.dayId);
  const existingIds = new Set((activities ?? []).map((activity) => activity.id));

  if (existingIds.size !== data.activityIds.length || data.activityIds.some((activityId) => !existingIds.has(activityId))) {
    throw new Error("Invalid reorder request.");
  }

  await Promise.all(
    data.activityIds.map((activityId, sortOrder) =>
      supabase.from("activities").update({ sort_order: sortOrder }).eq("id", activityId).eq("day_id", data.dayId).eq("itinerary_id", data.itineraryId),
    ),
  );

  revalidateItinerary(data.itineraryId);
}

export async function refreshItineraryPlacesAction(formData: FormData) {
  const itineraryId = getRequiredString(formData, "itineraryId");
  const { supabase } = await requireItineraryEditorAccess(itineraryId);
  const { data: itinerary } = await supabase.from("itineraries").select("destination").eq("id", itineraryId).single();

  if (!itinerary) {
    return;
  }

  const { data: activities } = await supabase
    .from("activities")
    .select("id, title, place_name, address, latitude, longitude")
    .eq("itinerary_id", itineraryId)
    .or("latitude.is.null,longitude.is.null");

  let updatedCount = 0;

  try {
    for (const activity of activities ?? []) {
      const query = [activity.place_name ?? activity.title, activity.address, itinerary.destination].filter(Boolean).join(", ");
      const place = await findGooglePlace(query, "en", { source: "places.refreshMissingCoordinates", itineraryId });

      if (!place?.location) {
        continue;
      }

      const { error } = await supabase
        .from("activities")
        .update({
          place_name: place.displayName?.text ?? activity.place_name,
          address: place.formattedAddress ?? activity.address,
          latitude: place.location.latitude ?? null,
          longitude: place.location.longitude ?? null,
          google_place_id: place.id ?? null,
          provider_payload: place,
        })
        .eq("id", activity.id)
        .eq("itinerary_id", itineraryId);

      if (!error) {
        await upsertGooglePlacePhotoForActivity(supabase, {
          itineraryId,
          activityId: activity.id,
          googlePlaceId: place.id,
          languageCode: "en",
        });
        updatedCount += 1;
      }
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Google Places failed.";
    const reason = message.includes("status 403") ? "places-403" : "places-error";

    redirect(`/app/itineraries/${itineraryId}?notice=${reason}`);
  }

  revalidateItinerary(itineraryId);
  redirect(`/app/itineraries/${itineraryId}?notice=${updatedCount > 0 ? "places-updated" : "places-empty"}`);
}

export async function backfillItineraryPlacePhotosAction(formData: FormData) {
  const itineraryId = getRequiredString(formData, "itineraryId");
  await requireItineraryEditorAccess(itineraryId);
  await backfillGooglePlacePhotosForItinerary(itineraryId);
  revalidateItinerary(itineraryId);
}

export async function requireOwnerOrRedirect() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  return user;
}
