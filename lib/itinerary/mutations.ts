"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { isLocale, type Locale } from "@/lib/i18n/config";
import { activityTypeSchema, timeSlotSchema } from "@/lib/itinerary/schema";
import { findGooglePlace } from "@/lib/places/google";
import { createSupabaseServerClient } from "@/lib/supabase/server";

function getLocale(formData: FormData): Locale {
  const locale = String(formData.get("locale") ?? "en");
  return isLocale(locale) ? locale : "en";
}

function getRequiredString(formData: FormData, name: string) {
  const value = String(formData.get(name) ?? "").trim();

  if (!value) {
    throw new Error(`${name} is required.`);
  }

  return value;
}

function revalidateItinerary(locale: Locale, itineraryId: string) {
  revalidatePath(`/${locale}/app/itineraries/${itineraryId}`);
  revalidatePath(`/${locale}/itineraries/${itineraryId}`);
  revalidatePath(`/${locale}/app`);
}

export async function updateShareAction(formData: FormData) {
  const locale = getLocale(formData);
  const itineraryId = getRequiredString(formData, "itineraryId");
  const visibility = String(formData.get("visibility") ?? "");
  const isPublic = visibility ? visibility === "public" : formData.get("isPublic") === "on";
  const supabase = await createSupabaseServerClient();

  await supabase.from("itineraries").update({ is_public: isPublic }).eq("id", itineraryId);
  revalidateItinerary(locale, itineraryId);
}

export async function updateActivityAction(formData: FormData) {
  const locale = getLocale(formData);
  const itineraryId = getRequiredString(formData, "itineraryId");
  const activityId = getRequiredString(formData, "activityId");
  const supabase = await createSupabaseServerClient();

  await supabase
    .from("activities")
    .update({
      title: getRequiredString(formData, "title"),
      description: String(formData.get("description") ?? "").trim() || null,
      category: String(formData.get("category") ?? "").trim() || null,
      place_name: String(formData.get("placeName") ?? "").trim() || null,
      address: String(formData.get("address") ?? "").trim() || null,
      notes: String(formData.get("notes") ?? "").trim() || null,
    })
    .eq("id", activityId)
    .eq("itinerary_id", itineraryId);

  revalidateItinerary(locale, itineraryId);
}

export async function deleteActivityAction(formData: FormData) {
  const locale = getLocale(formData);
  const itineraryId = getRequiredString(formData, "itineraryId");
  const activityId = getRequiredString(formData, "activityId");
  const supabase = await createSupabaseServerClient();

  await supabase.from("activities").delete().eq("id", activityId).eq("itinerary_id", itineraryId);
  revalidateItinerary(locale, itineraryId);
}

export async function addActivityAction(formData: FormData) {
  const locale = getLocale(formData);
  const itineraryId = getRequiredString(formData, "itineraryId");
  const dayId = getRequiredString(formData, "dayId");
  const activityType = activityTypeSchema.parse(String(formData.get("activityType") ?? "activity"));
  const timeSlot = timeSlotSchema.parse(String(formData.get("timeSlot") ?? "afternoon"));
  const supabase = await createSupabaseServerClient();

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
    sort_order: sortOrder,
  });

  revalidateItinerary(locale, itineraryId);
}

const reorderSchema = z.object({
  locale: z.enum(["en", "es"]),
  itineraryId: z.string().uuid(),
  dayId: z.string().uuid(),
  activityIds: z.array(z.string().uuid()).min(1),
});

export async function reorderActivitiesAction(input: z.infer<typeof reorderSchema>) {
  const data = reorderSchema.parse(input);
  const supabase = await createSupabaseServerClient();

  await Promise.all(
    data.activityIds.map((activityId, sortOrder) =>
      supabase.from("activities").update({ sort_order: sortOrder }).eq("id", activityId).eq("day_id", data.dayId).eq("itinerary_id", data.itineraryId),
    ),
  );

  revalidateItinerary(data.locale, data.itineraryId);
}

export async function refreshItineraryPlacesAction(formData: FormData) {
  const locale = getLocale(formData);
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
      const place = await findGooglePlace(query, locale);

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
        updatedCount += 1;
      }
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Google Places failed.";
    const reason = message.includes("status 403") ? "places-403" : "places-error";

    redirect(`/${locale}/app/itineraries/${itineraryId}?notice=${reason}`);
  }

  revalidateItinerary(locale, itineraryId);
  redirect(`/${locale}/app/itineraries/${itineraryId}?notice=${updatedCount > 0 ? "places-updated" : "places-empty"}`);
}

export async function requireOwnerOrRedirect(locale: Locale) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/${locale}/login`);
  }

  return user;
}
