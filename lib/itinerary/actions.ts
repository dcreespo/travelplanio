"use server";

import { gateway } from "@ai-sdk/gateway";
import { generateObject } from "ai";
import { redirect } from "next/navigation";

import { buildItineraryPrompt, itineraryPromptVersion } from "@/lib/ai/itinerary-prompt";
import { getRequiredEnv } from "@/lib/env";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { addDays, getItineraryDayCount } from "@/lib/itinerary/dates";
import { generatedItinerarySchema, itineraryGenerationInputSchema, type PersistedItinerary } from "@/lib/itinerary/schema";
import { enrichItineraryPlaces } from "@/lib/places/google";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type GenerateItineraryState = {
  error?: string;
};

function cleanOptionalDate(value: string | undefined) {
  return value ? value : undefined;
}

function getSafeLocale(formData: FormData): Locale {
  const locale = String(formData.get("locale") ?? "en");
  return isLocale(locale) ? locale : "en";
}

function normalizeItinerary(itinerary: PersistedItinerary, dayCount: number, startDate?: string, endDate?: string): PersistedItinerary {
  return {
    ...itinerary,
    startDate,
    endDate,
    days: itinerary.days.slice(0, dayCount).map((day, dayIndex) => ({
      ...day,
      dayNumber: dayIndex + 1,
      date: startDate ? addDays(startDate, dayIndex) : undefined,
      activities: day.activities.map((activity, activityIndex) => ({
        ...activity,
        sortOrder: activityIndex,
      })),
    })),
  };
}

async function createGenerationRecord(userId: string, destination: string, startDate: string | undefined, endDate: string | undefined, model: string) {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("ai_generations")
    .insert({
      user_id: userId,
      status: "started",
      model,
      prompt_version: itineraryPromptVersion,
      destination,
      start_date: startDate ?? null,
      end_date: endDate ?? null,
    })
    .select("id")
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data.id as string;
}

export async function generateItineraryAction(_state: GenerateItineraryState, formData: FormData): Promise<GenerateItineraryState> {
  const locale = getSafeLocale(formData);
  const input = itineraryGenerationInputSchema.safeParse({
    destination: formData.get("destination"),
    startDate: formData.get("startDate"),
    endDate: formData.get("endDate"),
    locale,
  });

  if (!input.success) {
    return { error: getDictionary(locale).itinerary.invalidGeneration };
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/${locale}/login`);
  }

  const startDate = cleanOptionalDate(input.data.startDate);
  const endDate = cleanOptionalDate(input.data.endDate);
  const dayCount = getItineraryDayCount(startDate, endDate);
  const model = process.env.AI_GATEWAY_MODEL ?? "google/gemini-3.1-flash-lite";
  let generationId: string | undefined;
  let createdItineraryId: string | undefined;

  try {
    generationId = await createGenerationRecord(user.id, input.data.destination, startDate, endDate, model);
    getRequiredEnv("AI_GATEWAY_API_KEY");

    const result = await generateObject({
      model: gateway(model),
      schema: generatedItinerarySchema,
      prompt: buildItineraryPrompt({ ...input.data, startDate, endDate, dayCount }),
    });

    if (result.object.days.length !== dayCount) {
      throw new Error(`Expected ${dayCount} itinerary day(s), received ${result.object.days.length}.`);
    }

    const normalized = normalizeItinerary(result.object, dayCount, startDate, endDate);
    const enriched = await enrichItineraryPlaces(normalized);

    const { data: itinerary, error: itineraryError } = await supabase
      .from("itineraries")
      .insert({
        owner_id: user.id,
        title: enriched.title,
        destination: enriched.destination,
        start_date: startDate ?? null,
        end_date: endDate ?? null,
        locale,
        ai_model: model,
        prompt_version: itineraryPromptVersion,
      })
      .select("id")
      .single();

    if (itineraryError) {
      throw new Error(itineraryError.message);
    }

    const itineraryId = itinerary.id as string;

    for (const day of enriched.days) {
      const { data: createdDay, error: dayError } = await supabase
        .from("itinerary_days")
        .insert({
          itinerary_id: itineraryId,
          day_number: day.dayNumber,
          date: day.date ?? null,
          title: day.title,
          summary: day.summary,
          sort_order: day.dayNumber - 1,
        })
        .select("id")
        .single();

      if (dayError) {
        throw new Error(dayError.message);
      }

      const dayId = createdDay.id as string;
      const { error: activitiesError } = await supabase.from("activities").insert(
        day.activities.map((activity) => ({
          itinerary_id: itineraryId,
          day_id: dayId,
          activity_type: activity.type,
          time_slot: activity.timeSlot,
          title: activity.title,
          description: activity.description,
          category: activity.category,
          place_name: activity.place.name,
          address: activity.place.address ?? null,
          latitude: activity.place.latitude ?? null,
          longitude: activity.place.longitude ?? null,
          google_place_id: activity.place.googlePlaceId ?? null,
          provider_payload: activity.place.providerPayload ?? null,
          estimated_duration_minutes: activity.estimatedDurationMinutes ?? null,
          sort_order: activity.sortOrder,
        })),
      );

      if (activitiesError) {
        throw new Error(activitiesError.message);
      }
    }

    await supabase.from("ai_generations").update({ status: "succeeded", itinerary_id: itineraryId }).eq("id", generationId);
    createdItineraryId = itineraryId;
  } catch (error) {
    const message = error instanceof Error ? error.message : "The itinerary could not be generated.";
    if (generationId) {
      await supabase.from("ai_generations").update({ status: "failed", validation_error: message }).eq("id", generationId);
    }
    return { error: message };
  }

  redirect(`/${locale}/app/itineraries/${createdItineraryId}`);
}
