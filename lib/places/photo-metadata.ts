import { getGooglePlacePhotoMetadata } from "@/lib/places/google";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type SupabaseClient = Awaited<ReturnType<typeof createSupabaseServerClient>>;

export type ActivityPlaceImageRow = {
  id: string;
  activity_id: string;
  itinerary_id: string;
  provider: "google_places" | "wikimedia" | "unsplash" | "local";
  provider_photo_name: string | null;
  provider_reference: string | null;
  image_url: string | null;
  width: number | null;
  height: number | null;
  author_attributions: unknown;
  attribution_text: string | null;
  attribution_html: string | null;
  fetched_at: string;
  expires_at: string | null;
};

export async function upsertGooglePlacePhotoForActivity(
  supabase: SupabaseClient,
  input: {
    itineraryId: string;
    activityId: string;
    googlePlaceId: string | null | undefined;
    languageCode?: string;
  },
) {
  if (!input.googlePlaceId) {
    return null;
  }

  try {
    const photo = await getGooglePlacePhotoMetadata(input.googlePlaceId);

    if (!photo) {
      return null;
    }

    const { data, error } = await supabase
      .from("activity_place_images")
      .upsert(
        {
          itinerary_id: input.itineraryId,
          activity_id: input.activityId,
          provider: photo.provider,
          provider_photo_name: photo.providerPhotoName,
          provider_reference: photo.providerReference,
          width: photo.width,
          height: photo.height,
          author_attributions: photo.authorAttributions,
          attribution_text: photo.attributionText,
          attribution_html: photo.attributionHtml,
          fetched_at: new Date().toISOString(),
          expires_at: null,
        },
        { onConflict: "activity_id,provider" },
      )
      .select("id")
      .single();

    if (error) {
      console.error("Failed to upsert Google Places photo metadata.", error);
      return null;
    }

    return data;
  } catch (error) {
    console.error("Failed to resolve Google Places photo metadata.", error);
    return null;
  }
}

export async function backfillGooglePlacePhotosForItinerary(itineraryId: string) {
  const supabase = await createSupabaseServerClient();
  const { data: activities } = await supabase
    .from("activities")
    .select("id, itinerary_id, google_place_id, activity_place_images(id)")
    .eq("itinerary_id", itineraryId)
    .not("google_place_id", "is", null);

  let processed = 0;

  for (const activity of activities ?? []) {
    const hasImage = Array.isArray(activity.activity_place_images) && activity.activity_place_images.length > 0;

    if (hasImage) {
      continue;
    }

    await upsertGooglePlacePhotoForActivity(supabase, {
      itineraryId: activity.itinerary_id,
      activityId: activity.id,
      googlePlaceId: activity.google_place_id,
    });
    processed += 1;
  }

  return processed;
}
