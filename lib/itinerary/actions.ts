"use server";

import { gateway } from "@ai-sdk/gateway";
import { generateObject, NoObjectGeneratedError } from "ai";
import { redirect } from "next/navigation";
import { randomUUID } from "node:crypto";

import { buildItineraryPrompt, buildMultiBaseItineraryPrompt, itineraryPromptVersion } from "@/lib/ai/itinerary-prompt";
import { analyticsEvents, trackServerEvent } from "@/lib/analytics/server";
import { canCreateTrip, canGenerateAiTrip, getTripEntitlement } from "@/lib/billing/entitlements";
import type { PlanLimits } from "@/lib/billing/plans";
import { recordUsageEvent } from "@/lib/billing/usage";
import { getRequiredEnv } from "@/lib/env";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { addDays, getRequestedItineraryDayCount } from "@/lib/itinerary/dates";
import { classifyGeographicScope, getMaximumBaseCount, getPlanningMode, isMultiScopeItinerariesEnabled, type GeographicScopeKind, type PlanningMode, type TransferMode } from "@/lib/itinerary/geography";
import {
  generatedActivitySchema,
  generatedItinerarySchema,
  generatedItineraryModelSchema,
  generatedMultiBaseItineraryModelSchema,
  generatedMultiBaseItinerarySchema,
  itineraryGenerationInputSchema,
  type GeneratedItinerary,
  type GeneratedActivity,
  type GeneratedMultiBaseItinerary,
  type ItineraryGenerationInput,
  type NormalizedGeneratedItinerary,
  type PersistedItinerary,
} from "@/lib/itinerary/schema";
import {
  createGooglePlaceDestinationScope,
  enrichItineraryPlaces,
  findGooglePlace,
  getGooglePlaceDestination,
  isGoogleCityWithinDestinationScope,
  isGooglePlaceCityDestination,
  isInvalidGooglePlaceIdError,
  resolveGeneratedActivityPlace,
  type GooglePlaceDestination,
} from "@/lib/places/google";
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

const generationRetryMessage = "We couldn't generate a fully mapped itinerary for that destination. Please try again.";
const cityDestinationMessage = "Select a city destination from the suggestions before generating an itinerary.";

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

class UserSafeGenerationError extends Error {}

class MultiBaseContractError extends Error {}

type ResolvedItineraryBase = {
  key: string;
  place: GooglePlaceDestination;
};

type PreparedActivity = GeneratedActivity & {
  sortOrder: number;
  place: {
    name: string;
    address: string | null;
    latitude: number;
    longitude: number;
    googlePlaceId: string;
    providerPayload: unknown;
  };
};

type PreparedDay = {
  dayNumber: number;
  date: string | null;
  baseKey: string;
  title: string | null;
  summary: string | null;
  transfer: { mode: TransferMode; estimatedDurationMinutes: number | null; summary: string } | null;
  activities: PreparedActivity[];
};

type PreparedItinerary = {
  title: string;
  destination: string;
  scopeKind: Exclude<GeographicScopeKind, "unknown">;
  planningMode: PlanningMode;
  bases: ResolvedItineraryBase[];
  days: PreparedDay[];
};

function cleanOptionalDate(value: string | undefined) {
  return value ? value : undefined;
}

function clampGeneratedDuration(activity: GeneratedItinerary["days"][number]["activities"][number]) {
  const minimum = activity.type === "meal" ? 45 : 20;
  const maximum = 180;
  return Math.min(Math.max(activity.estimatedDurationMinutes, minimum), maximum);
}

function normalizeItinerary(itinerary: GeneratedItinerary, destination: string, dayCount: number, startDate?: string, endDate?: string): NormalizedGeneratedItinerary {
  return {
    ...itinerary,
    destination,
    startDate,
    endDate,
    locale: "en",
    days: itinerary.days.slice(0, dayCount).map((day, dayIndex) => ({
      ...day,
      dayNumber: dayIndex + 1,
      date: startDate ? addDays(startDate, dayIndex) : null,
      activities: day.activities.map((activity, activityIndex) => ({
        ...activity,
        estimatedDurationMinutes: clampGeneratedDuration(activity),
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

function safeDiagnostic(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return message.slice(0, 500);
}

function logGenerationFailure(error: unknown, context: { userId: string; destination: string; generationId?: string; itineraryId?: string }) {
  console.warn("itinerary_generation_failed", {
    userId: context.userId,
    generationId: context.generationId ?? null,
    itineraryId: context.itineraryId ?? null,
    destinationLength: context.destination.length,
    errorName: error instanceof Error ? error.name : typeof error,
    errorMessage: safeDiagnostic(error),
  });
}

async function cleanupFailedItinerary(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  input: { itineraryId: string; userId: string },
) {
  const { error } = await supabase.from("itineraries").delete().eq("id", input.itineraryId).eq("owner_id", input.userId);

  if (error) {
    console.warn("Failed to clean up partial generated itinerary.", {
      itineraryId: input.itineraryId,
      userId: input.userId,
      error: error.message,
    });
  }
}

async function resolveDestinationForCreation(userId: string, input: ItineraryGenerationInput, source: string): Promise<GooglePlaceDestination | null> {
  try {
    const destination = await getGooglePlaceDestination(input.destinationPlaceId, "en", input.destinationSessionToken || undefined, {
      source,
      userId,
    });

    if (destination) {
      const kind = classifyGeographicScope(destination.types);
      return kind && (kind === "city" || isMultiScopeItinerariesEnabled()) ? destination : null;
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

  const destination = await getGooglePlaceDestination(refreshed.id, "en", undefined, {
    source: `${source}.refreshDetails`,
    userId,
  });
  const kind = classifyGeographicScope(destination?.types);
  return destination && kind && (kind === "city" || isMultiScopeItinerariesEnabled()) ? destination : null;
}

async function resolveSubmittedBases(
  userId: string,
  input: ItineraryGenerationInput,
  destination: GooglePlaceDestination,
  scopeKind: Exclude<GeographicScopeKind, "unknown">,
  dayCount: number,
): Promise<ResolvedItineraryBase[]> {
  if (scopeKind === "city") {
    return [{ key: "base-1", place: destination }];
  }

  if (input.routeChoice === "automatic") {
    return [];
  }

  const maxBaseCount = getMaximumBaseCount(dayCount);
  if (input.itineraryBases.length < 1 || input.itineraryBases.length > maxBaseCount) {
    throw new UserSafeGenerationError(`Choose between 1 and ${maxBaseCount} city ${maxBaseCount === 1 ? "base" : "bases"} for this trip.`);
  }

  const seenPlaceIds = new Set<string>();
  const bases: ResolvedItineraryBase[] = [];
  for (const [index, selectedBase] of input.itineraryBases.entries()) {
    if (seenPlaceIds.has(selectedBase.placeId)) {
      throw new UserSafeGenerationError("Choose each city base only once.");
    }

    const place = await getGooglePlaceDestination(selectedBase.placeId, "en", selectedBase.sessionToken || undefined, {
      source: "create.baseValidation",
      userId,
      placeId: selectedBase.placeId,
    });

    if (!place || !isGooglePlaceCityDestination(place) || !isGoogleCityWithinDestinationScope(place, destination, scopeKind)) {
      throw new UserSafeGenerationError("Every city base must be inside the selected trip destination.");
    }

    seenPlaceIds.add(place.placeId);
    bases.push({ key: `base-${index + 1}`, place });
  }

  return bases;
}

async function resolveAutomaticBases(
  userId: string,
  generated: GeneratedMultiBaseItinerary,
  destination: GooglePlaceDestination,
  scopeKind: "region" | "country",
  maxBaseCount: number,
): Promise<ResolvedItineraryBase[]> {
  if (generated.bases.length < 1 || generated.bases.length > maxBaseCount) {
    throw new Error(`Generated route must contain between 1 and ${maxBaseCount} bases.`);
  }

  const seenPlaceIds = new Set<string>();
  const seenKeys = new Set<string>();
  const bases: ResolvedItineraryBase[] = [];
  for (const candidate of generated.bases) {
    if (seenKeys.has(candidate.key)) throw new Error("Generated route used a duplicate base key.");
    const match = await findGooglePlace(`${candidate.placeQuery}, ${destination.description}`, "en", {
      source: "create.automaticBaseResolution",
      userId,
    });
    const place = match?.id
      ? await getGooglePlaceDestination(match.id, "en", undefined, {
          source: "create.automaticBaseDetails",
          userId,
          placeId: match.id,
        })
      : null;

    if (!place || seenPlaceIds.has(place.placeId) || !isGooglePlaceCityDestination(place) || !isGoogleCityWithinDestinationScope(place, destination, scopeKind)) {
      throw new Error(`Generated base ${candidate.name} could not be verified inside the selected destination.`);
    }

    seenKeys.add(candidate.key);
    seenPlaceIds.add(place.placeId);
    bases.push({ key: candidate.key, place });
  }

  return bases;
}

function normalizeMultiBaseTransfers(generated: GeneratedMultiBaseItinerary): GeneratedMultiBaseItinerary {
  let previousBaseKey: string | null = null;
  return {
    ...generated,
    days: generated.days.map((day) => {
      const changesBase = previousBaseKey !== null && previousBaseKey !== day.baseKey;
      previousBaseKey = day.baseKey;
      return changesBase || day.transfer === null ? day : { ...day, transfer: null };
    }),
  };
}

function assertMultiBaseDayContract(generated: GeneratedMultiBaseItinerary, bases: Array<{ key: string }>, dayCount: number) {
  if (generated.days.length !== dayCount) {
    throw new MultiBaseContractError(`Expected ${dayCount} itinerary day(s), received ${generated.days.length}.`);
  }

  const baseIndexes = new Map(bases.map((base, index) => [base.key, index]));
  let previousBaseKey: string | null = null;
  let previousBaseIndex = -1;
  const usedBaseKeys = new Set<string>();

  for (const [index, day] of generated.days.entries()) {
    const baseIndex = baseIndexes.get(day.baseKey);
    if (baseIndex === undefined || baseIndex < previousBaseIndex) {
      throw new MultiBaseContractError(`Generated day ${index + 1} used an invalid or out-of-order base.`);
    }

    const changesBase = previousBaseKey !== null && previousBaseKey !== day.baseKey;
    if (changesBase) {
      if (!day.transfer || day.activities.length !== 4) throw new MultiBaseContractError(`Generated transition day ${index + 1} must contain a transfer and exactly 4 stops.`);
      const expectedSlots = ["lunch", "afternoon", "afternoon", "dinner"];
      const expectedTypes = ["meal", "activity", "activity", "meal"];
      day.activities.forEach((activity, activityIndex) => {
        if (activity.timeSlot !== expectedSlots[activityIndex] || activity.type !== expectedTypes[activityIndex]) {
          throw new MultiBaseContractError(`Generated transition day ${index + 1} used an invalid stop sequence.`);
        }
      });
    } else if (day.transfer || day.activities.length !== 6) {
      throw new MultiBaseContractError(`Generated full day ${index + 1} must have no inter-base transfer and exactly 6 stops.`);
    }

    usedBaseKeys.add(day.baseKey);
    previousBaseKey = day.baseKey;
    previousBaseIndex = baseIndex;
  }

  if (usedBaseKeys.size !== bases.length) {
    throw new MultiBaseContractError("Every generated route base must be assigned to at least one day.");
  }
}

async function prepareMultiBaseItinerary(input: {
  userId: string;
  generated: GeneratedMultiBaseItinerary;
  destination: GooglePlaceDestination;
  scopeKind: "region" | "country";
  bases: ResolvedItineraryBase[];
  dayCount: number;
  startDate?: string;
}): Promise<PreparedItinerary> {
  assertMultiBaseDayContract(input.generated, input.bases, input.dayCount);
  const baseByKey = new Map(input.bases.map((base) => [base.key, base]));
  const days: PreparedDay[] = [];

  for (const [dayIndex, generatedDay] of input.generated.days.entries()) {
    const base = baseByKey.get(generatedDay.baseKey);
    if (!base) throw new Error(`Generated day ${dayIndex + 1} has no resolved base.`);
    const daysAtBase = input.generated.days.filter((day) => day.baseKey === generatedDay.baseKey).length;
    const destinationScope = createGooglePlaceDestinationScope({
      latitude: base.place.latitude,
      longitude: base.place.longitude,
      viewport: base.place.viewport,
      dayCount: daysAtBase,
    });
    const seenPlaceIds = new Set<string>();
    const activities: PreparedActivity[] = [];

    for (const [activityIndex, rawActivity] of generatedDay.activities.entries()) {
      const activity = generatedActivitySchema.parse(rawActivity);
      const resolved = await resolveGeneratedActivityPlace({
        activity,
        destination: base.place.description,
        locale: "en",
        destinationScope,
        seenPlaceIds,
        source: "places.multiBaseActivityResolution",
        context: { userId: input.userId, dayId: String(dayIndex + 1) },
      });

      if (!resolved || typeof resolved.place.latitude !== "number" || typeof resolved.place.longitude !== "number") {
        throw new Error(`Generated stop ${activityIndex + 1} on day ${dayIndex + 1} could not be resolved inside ${base.place.label}.`);
      }

      seenPlaceIds.add(resolved.place.placeId);
      activities.push({
        ...resolved.activity,
        estimatedDurationMinutes: clampGeneratedDuration(resolved.activity),
        sortOrder: activityIndex,
        place: {
          name: resolved.place.label,
          address: resolved.place.secondaryText,
          latitude: resolved.place.latitude,
          longitude: resolved.place.longitude,
          googlePlaceId: resolved.place.placeId,
          providerPayload: resolved.place.providerPayload,
        },
      });
    }

    days.push({
      dayNumber: dayIndex + 1,
      date: input.startDate ? addDays(input.startDate, dayIndex) : null,
      baseKey: generatedDay.baseKey,
      title: generatedDay.title,
      summary: generatedDay.summary,
      transfer: generatedDay.transfer,
      activities,
    });
  }

  return {
    title: input.generated.title,
    destination: input.destination.description,
    scopeKind: input.scopeKind,
    planningMode: getPlanningMode(input.bases.length),
    bases: input.bases,
    days,
  };
}

function prepareSingleBaseItinerary(enriched: PersistedItinerary, destination: GooglePlaceDestination): PreparedItinerary {
  return {
    title: enriched.title,
    destination: enriched.destination,
    scopeKind: "city",
    planningMode: "single_base",
    bases: [{ key: "base-1", place: destination }],
    days: enriched.days.map((day) => ({
      dayNumber: day.dayNumber,
      date: day.date,
      baseKey: "base-1",
      title: day.title,
      summary: day.summary,
      transfer: null,
      activities: day.activities as PreparedActivity[],
    })),
  };
}

async function persistPreparedItinerary(input: {
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>;
  itineraryId: string;
  userId: string;
  itinerary: PreparedItinerary;
  destination: GooglePlaceDestination;
  startDate?: string;
  endDate?: string;
  model: string | null;
}) {
  const { supabase, itineraryId, userId, itinerary, destination, startDate, endDate, model } = input;
  const { error: itineraryError } = await supabase.from("itineraries").insert({
    id: itineraryId,
    owner_id: userId,
    title: itinerary.title,
    destination: itinerary.destination,
    destination_google_place_id: destination.placeId,
    destination_kind: itinerary.scopeKind,
    planning_mode: itinerary.planningMode,
    destination_latitude: destination.latitude,
    destination_longitude: destination.longitude,
    destination_viewport: destination.viewport,
    start_date: startDate ?? null,
    end_date: endDate ?? null,
    locale: "en",
    ai_model: model,
    prompt_version: model ? itineraryPromptVersion : null,
  });

  if (itineraryError) throw new Error(itineraryError.message);

  const baseIds = new Map<string, string>();
  for (const [index, base] of itinerary.bases.entries()) {
    const { data, error } = await supabase
      .from("itinerary_bases")
      .insert({
        itinerary_id: itineraryId,
        label: base.place.label,
        formatted_address: base.place.secondaryText,
        google_place_id: base.place.placeId,
        place_kind: "city",
        latitude: base.place.latitude,
        longitude: base.place.longitude,
        viewport: base.place.viewport,
        sort_order: index,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    baseIds.set(base.key, data.id as string);
  }

  let previousBaseKey: string | null = null;
  for (const day of itinerary.days) {
    const baseId = baseIds.get(day.baseKey);
    if (!baseId) throw new Error(`Missing persisted base for day ${day.dayNumber}.`);
    const { data: createdDay, error: dayError } = await supabase
      .from("itinerary_days")
      .insert({
        itinerary_id: itineraryId,
        base_id: baseId,
        day_number: day.dayNumber,
        date: day.date,
        title: day.title,
        summary: day.summary,
        sort_order: day.dayNumber - 1,
      })
      .select("id")
      .single();
    if (dayError) throw new Error(dayError.message);
    const dayId = createdDay.id as string;

    if (day.transfer && previousBaseKey && previousBaseKey !== day.baseKey) {
      const fromBaseId = baseIds.get(previousBaseKey);
      if (!fromBaseId) throw new Error(`Missing transfer origin for day ${day.dayNumber}.`);
      const { error: transferError } = await supabase.from("itinerary_transfers").insert({
        itinerary_id: itineraryId,
        day_id: dayId,
        from_base_id: fromBaseId,
        to_base_id: baseId,
        transport_mode: day.transfer.mode,
        estimated_duration_minutes: day.transfer.estimatedDurationMinutes,
        summary: day.transfer.summary,
        sort_order: 0,
      });
      if (transferError) throw new Error(transferError.message);
    }

    if (day.activities.length > 0) {
      const { data: createdActivities, error: activitiesError } = await supabase
        .from("activities")
        .insert(
          day.activities.map((activity) => ({
          itinerary_id: itineraryId,
          day_id: dayId,
          activity_type: activity.type,
          time_slot: activity.timeSlot,
          title: activity.title,
          description: activity.description,
          category: activity.category,
          place_name: activity.place.name,
          address: activity.place.address,
          latitude: activity.place.latitude,
          longitude: activity.place.longitude,
          google_place_id: activity.place.googlePlaceId,
          provider_payload: activity.place.providerPayload,
          estimated_duration_minutes: activity.estimatedDurationMinutes,
          sort_order: activity.sortOrder,
          })),
        )
        .select("id, google_place_id");
      if (activitiesError) throw new Error(activitiesError.message);

      for (const activity of createdActivities ?? []) {
        await upsertGooglePlacePhotoForActivity(supabase, {
          itineraryId,
          activityId: activity.id,
          googlePlaceId: activity.google_place_id,
          languageCode: "en",
        });
      }
    }

    previousBaseKey = day.baseKey;
  }
}

export async function createItineraryForUser(userId: string, input: ItineraryGenerationInput) {
  const supabase = await createSupabaseServerClient();
  const validatedDestination = await resolveDestinationForCreation(userId, input, "create.destinationValidation");

  if (!validatedDestination) {
    throw new UserSafeGenerationError(cityDestinationMessage);
  }

  const destination = validatedDestination.description;
  const scopeKind = classifyGeographicScope(validatedDestination.types);
  if (!scopeKind) throw new UserSafeGenerationError("Select a supported city, region, or country from the suggestions.");
  const startDate = cleanOptionalDate(input.startDate);
  const endDate = cleanOptionalDate(input.endDate);
  const context = await getCreationContext(userId, supabase);
  const dayCount = getRequestedItineraryDayCount(startDate, endDate);
  const model = process.env.AI_GATEWAY_MODEL ?? "google/gemini-2.5-flash-lite";
  let generationId: string | undefined;
  let itineraryId: string | undefined;

  try {
    await assertCreationLimits({ userId, dayCount, context, supabase, needsAiGeneration: true });
    await trackServerEvent({
      event: analyticsEvents.itineraryGenerationStarted,
      userId,
      properties: {
        day_count: dayCount,
        has_dates: Boolean(startDate || endDate),
        entitlement: context.proActive ? "pro" : "free",
      },
    });
    generationId = await createGenerationRecord(userId, destination, startDate, endDate, model);
    getRequiredEnv("AI_GATEWAY_API_KEY");
    let prepared: PreparedItinerary;

    if (scopeKind === "city") {
      const result = await generateObject({
        model: gateway(model),
        schema: generatedItineraryModelSchema,
        prompt: buildItineraryPrompt({ ...input, destination, startDate, endDate, dayCount }),
      });
      const generated = generatedItinerarySchema.parse(result.object);
      if (generated.days.length !== dayCount) throw new Error(`Expected ${dayCount} itinerary day(s), received ${generated.days.length}.`);
      const normalized = normalizeItinerary(generated, destination, dayCount, startDate, endDate);
      const enriched = await enrichItineraryPlaces(normalized, {
        latitude: validatedDestination.latitude,
        longitude: validatedDestination.longitude,
        viewport: validatedDestination.viewport,
      });
      prepared = prepareSingleBaseItinerary(enriched, validatedDestination);
    } else {
      const submittedBases = await resolveSubmittedBases(userId, input, validatedDestination, scopeKind, dayCount);
      const confirmedBases = submittedBases.map((base) => ({ key: base.key, name: base.place.label }));
      const maxBaseCount = getMaximumBaseCount(dayCount);
      let generated: GeneratedMultiBaseItinerary | null = null;
      let contractCorrection: string | undefined;

      for (let attempt = 0; attempt < 2; attempt += 1) {
        try {
          const result = await generateObject({
            model: gateway(model),
            schema: generatedMultiBaseItineraryModelSchema,
            maxOutputTokens: 48_000,
            prompt: buildMultiBaseItineraryPrompt({
              ...input,
              destination,
              startDate,
              endDate,
              dayCount,
              scopeKind,
              maxBaseCount,
              confirmedBases,
              contractCorrection,
            }),
          });
          const candidate = normalizeMultiBaseTransfers(generatedMultiBaseItinerarySchema.parse(result.object));

          if (candidate.bases.length > maxBaseCount) {
            throw new MultiBaseContractError(`Generated route exceeded the maximum of ${maxBaseCount} bases.`);
          }
          if (submittedBases.length > 0) {
            const echoedKeys = candidate.bases.map((base) => base.key);
            const confirmedKeys = submittedBases.map((base) => base.key);
            if (JSON.stringify(echoedKeys) !== JSON.stringify(confirmedKeys)) {
              throw new MultiBaseContractError("Generated route did not preserve the confirmed city bases.");
            }
          }
          assertMultiBaseDayContract(candidate, submittedBases.length > 0 ? submittedBases : candidate.bases, dayCount);
          generated = candidate;
          break;
        } catch (error) {
          if (attempt === 1) throw error;
          if (error instanceof MultiBaseContractError) {
            contractCorrection = error.message;
            continue;
          }
          if (NoObjectGeneratedError.isInstance(error)) {
            contractCorrection = error.finishReason === "length"
              ? "The response was truncated. Keep descriptions concise while returning every required day and stop."
              : "The response did not match the schema. Return every required key, exact activity count, activity type, time slot, and nullable transfer value.";
            continue;
          }
          throw error;
        }
      }

      if (!generated) throw new MultiBaseContractError("The generated route could not satisfy the multi-base day contract.");
      const bases = submittedBases.length > 0 ? submittedBases : await resolveAutomaticBases(userId, generated, validatedDestination, scopeKind, maxBaseCount);
      prepared = await prepareMultiBaseItinerary({
        userId,
        generated,
        destination: validatedDestination,
        scopeKind,
        bases,
        dayCount,
        startDate,
      });
    }

    itineraryId = randomUUID();
    await persistPreparedItinerary({
      supabase,
      itineraryId,
      userId,
      itinerary: prepared,
      destination: validatedDestination,
      startDate,
      endDate,
      model,
    });

    await supabase.from("ai_generations").update({ status: "succeeded", itinerary_id: itineraryId }).eq("id", generationId);
    await recordUsageEvent({
      userId,
      itineraryId,
      eventType: "ai_trip_generation",
      metadata: { source: "initial_generation" },
      supabase,
    });
    await trackServerEvent({
      event: analyticsEvents.itineraryGenerationSucceeded,
      userId,
      properties: {
        day_count: prepared.days.length,
        stop_count: prepared.days.reduce((total, day) => total + day.activities.length, 0),
        has_dates: Boolean(startDate || endDate),
        entitlement: context.proActive ? "pro" : "free",
        scope_kind: prepared.scopeKind,
        planning_mode: prepared.planningMode,
        base_count: prepared.bases.length,
      },
    });

    return itineraryId;
  } catch (error) {
    if (error instanceof CreationLimitError) {
      throw error;
    }
    if (itineraryId) {
      await cleanupFailedItinerary(supabase, { itineraryId, userId });
    }
    logGenerationFailure(error, { userId, destination, generationId, itineraryId });
    const message = error instanceof UserSafeGenerationError ? error.message : generationRetryMessage;
    if (generationId) {
      await supabase.from("ai_generations").update({ status: "failed", validation_error: safeDiagnostic(error) }).eq("id", generationId);
    }
    await trackServerEvent({
      event: analyticsEvents.itineraryGenerationFailed,
      userId,
      properties: {
        day_count: dayCount,
        has_dates: Boolean(startDate || endDate),
        error_type: error instanceof Error ? error.name : typeof error,
        user_safe_error: error instanceof UserSafeGenerationError,
      },
    });
    throw new Error(message);
  }
}

export async function createBlankItineraryForUser(userId: string, input: ItineraryGenerationInput) {
  const supabase = await createSupabaseServerClient();
  const validatedDestination = await resolveDestinationForCreation(userId, input, "create.blankDestinationValidation");

  if (!validatedDestination) {
    throw new Error("Select a supported city, region, or country from the suggestions before creating an itinerary.");
  }

  const destination = validatedDestination.description;
  const startDate = cleanOptionalDate(input.startDate);
  const endDate = cleanOptionalDate(input.endDate);
  const dayCount = getRequestedItineraryDayCount(startDate, endDate);
  const scopeKind = classifyGeographicScope(validatedDestination.types);
  if (!scopeKind) throw new Error("Select a supported trip destination.");
  if (scopeKind !== "city" && input.routeChoice !== "custom") {
    throw new UserSafeGenerationError("Choose the city bases before creating a blank regional or country trip.");
  }
  const context = await getCreationContext(userId, supabase);
  await assertCreationLimits({ userId, dayCount, context, supabase, needsAiGeneration: false });
  const bases = await resolveSubmittedBases(userId, input, validatedDestination, scopeKind, dayCount);
  const planningMode = getPlanningMode(bases.length);

  const itineraryId = randomUUID();

  try {
    let previousBaseKey: string | null = null;
    const days: PreparedDay[] = Array.from({ length: dayCount }, (_, index) => {
      const baseIndex = Math.min(Math.floor((index * bases.length) / dayCount), bases.length - 1);
      const base = bases[baseIndex];
      const changesBase = previousBaseKey !== null && previousBaseKey !== base.key;
      const fromBase = changesBase ? bases.find((candidate) => candidate.key === previousBaseKey) : null;
      previousBaseKey = base.key;
      return {
        dayNumber: index + 1,
        date: startDate ? addDays(startDate, index) : null,
        baseKey: base.key,
        title: `Day ${index + 1}`,
        summary: null,
        transfer: changesBase && fromBase ? { mode: "other", estimatedDurationMinutes: null, summary: `Travel from ${fromBase.place.label} to ${base.place.label}.` } : null,
        activities: [],
      };
    });
    await persistPreparedItinerary({
      supabase,
      itineraryId,
      userId,
      itinerary: {
        title: buildBlankTripTitle(destination),
        destination,
        scopeKind,
        planningMode,
        bases,
        days,
      },
      destination: validatedDestination,
      startDate,
      endDate,
      model: null,
    });
  } catch (error) {
    await cleanupFailedItinerary(supabase, { itineraryId, userId });
    throw error;
  }

  return itineraryId;
}

export async function generateItineraryAction(_state: GenerateItineraryState, formData: FormData): Promise<GenerateItineraryState> {
  const input = itineraryGenerationInputSchema.safeParse({
    destination: formData.get("destination"),
    destinationPlaceId: formData.get("destinationPlaceId"),
    destinationSessionToken: formData.get("destinationSessionToken"),
    destinationKind: formData.get("destinationKind") || undefined,
    routeChoice: formData.get("routeChoice") || "custom",
    itineraryBases: formData.get("itineraryBases") || "[]",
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

  redirect(`/app/itineraries/${createdItineraryId}?generated=1`);
}

export async function createBlankItineraryAction(_state: GenerateItineraryState, formData: FormData): Promise<GenerateItineraryState> {
  const input = itineraryGenerationInputSchema.safeParse({
    destination: formData.get("destination"),
    destinationPlaceId: formData.get("destinationPlaceId"),
    destinationSessionToken: formData.get("destinationSessionToken"),
    destinationKind: formData.get("destinationKind") || undefined,
    routeChoice: formData.get("routeChoice") || "custom",
    itineraryBases: formData.get("itineraryBases") || "[]",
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
