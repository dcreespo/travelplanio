"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { activityTypeSchema, timeSlotSchema } from "@/lib/itinerary/schema";
import { addDays } from "@/lib/itinerary/dates";
import { findGooglePlace } from "@/lib/places/google";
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

async function getAuthenticatedUser() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  return { supabase, user };
}

async function requireOwnedItinerary(itineraryId: string) {
  const { supabase, user } = await getAuthenticatedUser();
  const { data: itinerary, error } = await supabase.from("itineraries").select("id, owner_id, start_date").eq("id", itineraryId).eq("owner_id", user.id).single();

  if (error || !itinerary) {
    throw new Error("Itinerary not found or not editable.");
  }

  return { supabase, user, itinerary };
}

async function renumberActivities(supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>, itineraryId: string, dayId: string) {
  const { data: activities } = await supabase.from("activities").select("id").eq("itinerary_id", itineraryId).eq("day_id", dayId).order("sort_order");

  await Promise.all((activities ?? []).map((activity, sortOrder) => supabase.from("activities").update({ sort_order: sortOrder }).eq("id", activity.id).eq("itinerary_id", itineraryId).eq("day_id", dayId)));
}

async function renumberDays(supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>, itineraryId: string) {
  const { data: days } = await supabase.from("itinerary_days").select("id").eq("itinerary_id", itineraryId).order("sort_order");

  await Promise.all((days ?? []).map((day, index) => supabase.from("itinerary_days").update({ day_number: index + 1, sort_order: index }).eq("id", day.id).eq("itinerary_id", itineraryId)));
}

export async function updateShareAction(formData: FormData) {
  const itineraryId = getRequiredString(formData, "itineraryId");
  const visibility = String(formData.get("visibility") ?? "");
  const isPublic = visibility ? visibility === "public" : formData.get("isPublic") === "on";
  const { supabase } = await requireOwnedItinerary(itineraryId);

  await supabase.from("itineraries").update({ is_public: isPublic }).eq("id", itineraryId);
  revalidateItinerary(itineraryId);
}

export async function toggleItineraryFavoriteAction(formData: FormData) {
  const itineraryId = getRequiredString(formData, "itineraryId");
  const isFavorite = String(formData.get("isFavorite") ?? "") === "true";
  const { supabase, user } = await getAuthenticatedUser();

  await supabase.from("itineraries").update({ is_favorite: isFavorite }).eq("id", itineraryId).eq("owner_id", user.id);
  revalidateItinerary(itineraryId);
}

export async function deleteItineraryAction(formData: FormData) {
  const itineraryId = getRequiredString(formData, "itineraryId");
  const redirectTo = String(formData.get("redirectTo") ?? "").trim();
  const { supabase, user } = await getAuthenticatedUser();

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
  const { supabase } = await requireOwnedItinerary(itineraryId);

  await supabase.from("itineraries").update({ title }).eq("id", itineraryId);
  revalidateItinerary(itineraryId);
}

export async function updateDayAction(formData: FormData) {
  const itineraryId = getRequiredString(formData, "itineraryId");
  const dayId = getRequiredString(formData, "dayId");
  const date = String(formData.get("date") ?? "").trim() || null;
  const { supabase } = await requireOwnedItinerary(itineraryId);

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

export async function addDayAction(formData: FormData) {
  const itineraryId = getRequiredString(formData, "itineraryId");
  const { supabase, itinerary } = await requireOwnedItinerary(itineraryId);
  const { data: days } = await supabase.from("itinerary_days").select("id").eq("itinerary_id", itineraryId).order("sort_order");
  const dayCount = days?.length ?? 0;

  if (dayCount >= 7) {
    throw new Error("An itinerary can have at most 7 days.");
  }

  await supabase.from("itinerary_days").insert({
    itinerary_id: itineraryId,
    day_number: dayCount + 1,
    date: itinerary.start_date ? addDays(itinerary.start_date, dayCount) : null,
    title: `Day ${dayCount + 1}`,
    summary: null,
    sort_order: dayCount,
  });

  revalidateItinerary(itineraryId);
}

export async function deleteDayAction(formData: FormData) {
  const itineraryId = getRequiredString(formData, "itineraryId");
  const dayId = getRequiredString(formData, "dayId");
  const { supabase } = await requireOwnedItinerary(itineraryId);
  const { data: days } = await supabase.from("itinerary_days").select("id").eq("itinerary_id", itineraryId).order("sort_order");

  if ((days?.length ?? 0) <= 1) {
    throw new Error("An itinerary must keep at least 1 day.");
  }

  await supabase.from("itinerary_days").delete().eq("id", dayId).eq("itinerary_id", itineraryId);
  await renumberDays(supabase, itineraryId);
  revalidateItinerary(itineraryId);
}

export async function updateActivityAction(formData: FormData) {
  const itineraryId = getRequiredString(formData, "itineraryId");
  const activityId = getRequiredString(formData, "activityId");
  const { supabase } = await requireOwnedItinerary(itineraryId);
  const durationValue = Number.parseInt(String(formData.get("estimatedDurationMinutes") ?? ""), 10);

  await supabase
    .from("activities")
    .update({
      title: getRequiredString(formData, "title"),
      description: String(formData.get("description") ?? "").trim() || null,
      category: String(formData.get("category") ?? "").trim() || null,
      place_name: String(formData.get("placeName") ?? "").trim() || null,
      address: String(formData.get("address") ?? "").trim() || null,
      notes: String(formData.get("notes") ?? "").trim() || null,
      activity_type: activityTypeSchema.parse(String(formData.get("activityType") ?? "activity")),
      time_slot: timeSlotSchema.parse(String(formData.get("timeSlot") ?? "afternoon")),
      estimated_duration_minutes: Number.isFinite(durationValue) && durationValue > 0 ? durationValue : null,
    })
    .eq("id", activityId)
    .eq("itinerary_id", itineraryId);

  revalidateItinerary(itineraryId);
}

export async function deleteActivityAction(formData: FormData) {
  const itineraryId = getRequiredString(formData, "itineraryId");
  const activityId = getRequiredString(formData, "activityId");
  const { supabase } = await requireOwnedItinerary(itineraryId);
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
  const activityType = activityTypeSchema.parse(String(formData.get("activityType") ?? "activity"));
  const timeSlot = timeSlotSchema.parse(String(formData.get("timeSlot") ?? "afternoon"));
  const { supabase } = await requireOwnedItinerary(itineraryId);
  const durationValue = Number.parseInt(String(formData.get("estimatedDurationMinutes") ?? ""), 10);
  const { count } = await supabase.from("activities").select("id", { count: "exact", head: true }).eq("itinerary_id", itineraryId).eq("day_id", dayId);

  if ((count ?? 0) >= 8) {
    throw new Error("A day can have at most 8 activities.");
  }

  const { data: existing } = await supabase.from("activities").select("sort_order").eq("day_id", dayId).order("sort_order", { ascending: false }).limit(1);
  const sortOrder = ((existing?.[0]?.sort_order as number | undefined) ?? -1) + 1;

  await supabase.from("activities").insert({
    itinerary_id: itineraryId,
    day_id: dayId,
    activity_type: activityType,
    time_slot: timeSlot,
    title: getRequiredString(formData, "title"),
    description: String(formData.get("description") ?? "").trim() || null,
    category: String(formData.get("category") ?? "").trim() || null,
    place_name: String(formData.get("placeName") ?? "").trim() || null,
    address: String(formData.get("address") ?? "").trim() || null,
    notes: String(formData.get("notes") ?? "").trim() || null,
    estimated_duration_minutes: Number.isFinite(durationValue) && durationValue > 0 ? durationValue : null,
    sort_order: sortOrder,
  });

  revalidateItinerary(itineraryId);
}

const reorderSchema = z.object({
  itineraryId: z.string().uuid(),
  dayId: z.string().uuid(),
  activityIds: z.array(z.string().uuid()).min(1),
});

export async function reorderActivitiesAction(input: z.infer<typeof reorderSchema>) {
  const data = reorderSchema.parse(input);
  const { supabase } = await requireOwnedItinerary(data.itineraryId);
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
  const supabase = await createSupabaseServerClient();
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
      const place = await findGooglePlace(query, "en");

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
  await requireOwnedItinerary(itineraryId);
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
