"use server";

import { gateway } from "@ai-sdk/gateway";
import { generateObject } from "ai";
import { redirect } from "next/navigation";
import { randomUUID } from "node:crypto";

import { buildItineraryPrompt, itineraryPromptVersion } from "@/lib/ai/itinerary-prompt";
import { canCreateTrip, canGenerateAiTrip, getTripEntitlement } from "@/lib/billing/entitlements";
import type { PlanLimits } from "@/lib/billing/plans";
import { recordUsageEvent } from "@/lib/billing/usage";
import { getRequiredEnv } from "@/lib/env";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { addDays, getRequestedItineraryDayCount } from "@/lib/itinerary/dates";
import { generatedItinerarySchema, itineraryGenerationInputSchema, type ItineraryGenerationInput, type PersistedItinerary } from "@/lib/itinerary/schema";
import { recomputeTransferEstimatesForDay } from "@/lib/itinerary/transfers";
import { enrichItineraryPlaces, findGooglePlace, getGooglePlaceDestination, isInvalidGooglePlaceIdError, type GooglePlaceDestination } from "@/lib/places/google";
import { upsertGooglePlacePhotoForActivity } from "@/lib/places/photo-metadata";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type GenerateItineraryState = {
  error?: string;
  paywallReason?: "ai_trip_generation_limit" | "trip_length_limit" | "trip_count_limit";
  limit?: number;
  used?: number;
};

type CreationContext = {
  limits: PlanLimits;
  proActive: boolean;
};

class CreationLimitError extends Error {
  constructor(
    message: string,
    public readonly reason: NonNullable<GenerateItineraryState["paywallReason"]>,
    public readonly limit?: number,
    public readonly used?: number,
  ) {
    super(message);
  }
}

function cleanOptionalDate(value: string | undefined) {
  return value ? value : undefined;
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

async function getCreationContext(userId: string, supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>): Promise<CreationContext> {
  const entitlement = await getTripEntitlement(userId, null, supabase);

  if (entitlement.kind === "pro") {
    return { limits: entitlement.limits, proActive: true };
  }

  return { limits: entitlement.limits, proActive: false };
}

function buildBlankTripTitle(destination: string) {
  const [primary] = destination.split(",");
  return primary ? `${primary.trim()} itinerary` : "Untitled itinerary";
}

async function assertCreationLimits(input: {
  userId: string;
  dayCount: number;
  context: CreationContext;
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>;
  needsAiGeneration: boolean;
}) {
  const tripCheck = await canCreateTrip(input.userId, input.supabase);
  if (!tripCheck.allowed) {
    throw new CreationLimitError(tripCheck.reason, "trip_count_limit", tripCheck.limit, tripCheck.used);
  }

  if (input.dayCount > input.context.limits.maxDaysPerTrip) {
    throw new CreationLimitError(
      input.context.limits.maxDaysPerTrip === 3 ? "The Free plan supports up to 3 days per trip." : "This plan supports up to 21 days per trip.",
      "trip_length_limit",
      input.context.limits.maxDaysPerTrip,
      input.dayCount,
    );
  }

  if (input.needsAiGeneration) {
    const aiCheck = await canGenerateAiTrip(input.userId, null, input.supabase);
    if (!aiCheck.allowed) {
      throw new CreationLimitError(aiCheck.reason, "ai_trip_generation_limit", aiCheck.limit, aiCheck.used);
    }
  }
}

async function assertBlankCreationLimits(input: {
  userId: string;
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>;
}) {
  const tripCheck = await canCreateTrip(input.userId, input.supabase);
  if (!tripCheck.allowed) {
    throw new CreationLimitError(tripCheck.reason, "trip_count_limit", tripCheck.limit, tripCheck.used);
  }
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

async function resolveDestinationForCreation(userId: string, input: ItineraryGenerationInput, source: string): Promise<GooglePlaceDestination | null> {
  try {
    const destination = await getGooglePlaceDestination(input.destinationPlaceId, "en", input.destinationSessionToken || undefined, {
      source,
      userId,
    });

    if (destination) {
      return destination;
    }
  } catch (error) {
    if (!isInvalidGooglePlaceIdError(error)) {
      throw error;
    }

    console.warn("Selected destination Place ID is stale. Refreshing destination by text search.", {
      source,
      userId,
      placeId: input.destinationPlaceId,
    });
  }

  const refreshed = await findGooglePlace(input.destination, "en", {
    source: `${source}.refreshByText`,
    userId,
  });

  if (!refreshed?.id || !refreshed.displayName?.text) {
    return null;
  }

  return {
    placeId: refreshed.id,
    label: refreshed.displayName.text,
    secondaryText: refreshed.formattedAddress ?? null,
    description: [refreshed.displayName.text, refreshed.formattedAddress].filter(Boolean).join(", "),
  };
}

export async function createItineraryForUser(userId: string, input: ItineraryGenerationInput) {
  const supabase = await createSupabaseServerClient();
  const validatedDestination = await resolveDestinationForCreation(userId, input, "create.destinationValidation");

  if (!validatedDestination) {
    throw new Error("Select a destination from the suggestions before generating an itinerary.");
  }

  const destination = validatedDestination.description;
  const startDate = cleanOptionalDate(input.startDate);
  const endDate = cleanOptionalDate(input.endDate);
  const context = await getCreationContext(userId, supabase);
  const dayCount = getRequestedItineraryDayCount(startDate, endDate);
  const model = process.env.AI_GATEWAY_MODEL ?? "google/gemini-3.1-flash-lite";
  let generationId: string | undefined;

  try {
    await assertCreationLimits({ userId, dayCount, context, supabase, needsAiGeneration: true });
    generationId = await createGenerationRecord(userId, destination, startDate, endDate, model);
    getRequiredEnv("AI_GATEWAY_API_KEY");

    const result = await generateObject({
      model: gateway(model),
      schema: generatedItinerarySchema,
      prompt: buildItineraryPrompt({ ...input, destination, startDate, endDate, dayCount }),
    });

    if (result.object.days.length !== dayCount) {
      throw new Error(`Expected ${dayCount} itinerary day(s), received ${result.object.days.length}.`);
    }

    const normalized = normalizeItinerary(result.object, dayCount, startDate, endDate);
    const enriched = await enrichItineraryPlaces(normalized);

    const itineraryId = randomUUID();
    const { error: itineraryError } = await supabase
      .from("itineraries")
      .insert({
        id: itineraryId,
        owner_id: userId,
        title: enriched.title,
        destination: destination,
        start_date: startDate ?? null,
        end_date: endDate ?? null,
        locale: "en",
        ai_model: model,
        prompt_version: itineraryPromptVersion,
      });

    if (itineraryError) {
      throw new Error(itineraryError.message);
    }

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
      const { data: createdActivities, error: activitiesError } = await supabase.from("activities").insert(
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
      ).select("id, google_place_id");

      if (activitiesError) {
        throw new Error(activitiesError.message);
      }

      for (const activity of createdActivities ?? []) {
        await upsertGooglePlacePhotoForActivity(supabase, {
          itineraryId,
          activityId: activity.id,
          googlePlaceId: activity.google_place_id,
          languageCode: "en",
        });
      }

      await recomputeTransferEstimatesForDay(supabase, itineraryId, dayId);
    }

    await supabase.from("ai_generations").update({ status: "succeeded", itinerary_id: itineraryId }).eq("id", generationId);
    await recordUsageEvent({
      userId,
      itineraryId,
      eventType: "ai_trip_generation",
      metadata: { source: "initial_generation" },
      supabase,
    });

    return itineraryId;
  } catch (error) {
    const message = error instanceof Error ? error.message : "The itinerary could not be generated.";
    if (error instanceof CreationLimitError) {
      throw error;
    }
    if (generationId) {
      await supabase.from("ai_generations").update({ status: "failed", validation_error: message }).eq("id", generationId);
    }
    throw new Error(message);
  }
}

export async function createBlankItineraryForUser(userId: string, input: ItineraryGenerationInput) {
  const supabase = await createSupabaseServerClient();
  const validatedDestination = await resolveDestinationForCreation(userId, input, "create.blankDestinationValidation");

  if (!validatedDestination) {
    throw new Error("Select a destination from the suggestions before creating an itinerary.");
  }

  const destination = validatedDestination.description;
  const startDate = cleanOptionalDate(input.startDate);
  const endDate = cleanOptionalDate(input.endDate);
  const dayCount = getRequestedItineraryDayCount(startDate, endDate);

  await assertBlankCreationLimits({ userId, supabase });

  const itineraryId = randomUUID();
  const { error: itineraryError } = await supabase
    .from("itineraries")
    .insert({
      id: itineraryId,
      owner_id: userId,
      title: buildBlankTripTitle(destination),
      destination,
      start_date: startDate ?? null,
      end_date: endDate ?? null,
      locale: "en",
      ai_model: null,
      prompt_version: null,
    });

  if (itineraryError) {
    throw new Error(itineraryError.message);
  }

  for (let index = 0; index < dayCount; index += 1) {
    const dayNumber = index + 1;
    const { error: dayError } = await supabase.from("itinerary_days").insert({
      itinerary_id: itineraryId,
      day_number: dayNumber,
      date: startDate ? addDays(startDate, index) : null,
      title: `Day ${dayNumber}`,
      summary: null,
      sort_order: index,
    });

    if (dayError) {
      throw new Error(dayError.message);
    }
  }

  return itineraryId;
}

export async function generateItineraryAction(_state: GenerateItineraryState, formData: FormData): Promise<GenerateItineraryState> {
  const input = itineraryGenerationInputSchema.safeParse({
    destination: formData.get("destination"),
    destinationPlaceId: formData.get("destinationPlaceId"),
    destinationSessionToken: formData.get("destinationSessionToken"),
    startDate: formData.get("startDate"),
    endDate: formData.get("endDate"),
    locale: "en",
  });

  if (!input.success) {
    return { error: getDictionary("en").itinerary.invalidGeneration };
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  let createdItineraryId: string | undefined;

  try {
    createdItineraryId = await createItineraryForUser(user.id, input.data);
  } catch (error) {
    const message = error instanceof Error ? error.message : "The itinerary could not be generated.";
    if (error instanceof CreationLimitError) {
      return { error: message, paywallReason: error.reason, limit: error.limit, used: error.used };
    }
    return { error: message };
  }

  redirect(`/app/itineraries/${createdItineraryId}`);
}

export async function createBlankItineraryAction(_state: GenerateItineraryState, formData: FormData): Promise<GenerateItineraryState> {
  const input = itineraryGenerationInputSchema.safeParse({
    destination: formData.get("destination"),
    destinationPlaceId: formData.get("destinationPlaceId"),
    destinationSessionToken: formData.get("destinationSessionToken"),
    startDate: formData.get("startDate"),
    endDate: formData.get("endDate"),
    locale: "en",
  });

  if (!input.success) {
    return { error: getDictionary("en").itinerary.invalidGeneration };
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  let createdItineraryId: string | undefined;

  try {
    createdItineraryId = await createBlankItineraryForUser(user.id, input.data);
  } catch (error) {
    const message = error instanceof Error ? error.message : "The itinerary could not be created.";
    if (error instanceof CreationLimitError) {
      return { error: message, paywallReason: error.reason, limit: error.limit, used: error.used };
    }
    return { error: message };
  }

  redirect(`/app/itineraries/${createdItineraryId}`);
}
