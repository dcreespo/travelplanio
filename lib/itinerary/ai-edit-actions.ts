"use server";

import { createHash } from "node:crypto";

import { gateway } from "@ai-sdk/gateway";
import { generateObject } from "ai";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { assertLimitAllowed, canGenerateAiTrip, canUseAiEdit } from "@/lib/billing/entitlements";
import { classifyAiEditUsage } from "@/lib/billing/plans";
import { recordUsageEvent } from "@/lib/billing/usage";
import {
  AI_ACTIVITY_REPLACEMENT_COUNT,
  AI_SUGGESTION_COUNT,
  aiEditPreviewPayloadSchema,
  aiEditableDaySchema,
  aiActivityCandidateSchema,
  activityDetailAdjustmentPreviewSchema,
  activityReplacementPreviewSchema,
  dayTitleDescriptionSuggestionsPreviewSchema,
  dayReplacementPreviewSchema,
  titleSuggestionsPreviewSchema,
  tripReplacementPreviewSchema,
  type AiEditAction,
  type AiEditActionResponse,
  type AiEditPreviewPayload,
  type AiEditScope,
  type ResolvedAiActivity,
} from "@/lib/itinerary/ai-edit-schemas";
import {
  aiEditPromptVersions,
  buildActivityDetailPrompt,
  buildActivityReplacementPrompt,
  buildDayTitleDescriptionSuggestionsPrompt,
  buildDayRegenerationPrompt,
  buildTitleSuggestionsPrompt,
  buildTripRegenerationPrompt,
} from "@/lib/ai/edit-prompts";
import { getRequiredEnv } from "@/lib/env";
import { assertCanUseCollaborativeAiAction } from "@/lib/itinerary/access";
import { addDays, getItineraryDayCount } from "@/lib/itinerary/dates";
import { generatedItineraryModelSchema, generatedItinerarySchema, type GeneratedActivity, type GeneratedDay } from "@/lib/itinerary/schema";
import {
  createGooglePlaceDestinationScope,
  findGooglePlace,
  getGooglePlaceDestination,
  resolveGeneratedActivityPlace,
  type GooglePlaceDestinationScope,
} from "@/lib/places/google";
import { upsertGooglePlacePhotoForActivity } from "@/lib/places/photo-metadata";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { ItineraryActivity, ItineraryDay, ItineraryViewModel } from "@/components/itinerary/types";

type SupabaseServerClient = Awaited<ReturnType<typeof createSupabaseServerClient>>;

type OwnedContext = {
  supabase: SupabaseServerClient;
  userId: string;
  itinerary: ItineraryViewModel;
};

const uuidInputSchema = z.object({
  itineraryId: z.string().uuid(),
});

const tripRegenerationInputSchema = uuidInputSchema.extend({
  dayCountMode: z.enum(["original", "current"]).optional(),
});

const dayInputSchema = uuidInputSchema.extend({
  dayId: z.string().uuid(),
});

const activityInputSchema = uuidInputSchema.extend({
  activityId: z.string().uuid(),
});

const dayPaceInputSchema = dayInputSchema.extend({
  pace: z.enum(["relaxed", "packed", "reduce_walking"]),
});

const activityReplacementInputSchema = activityInputSchema.extend({
  mode: z.enum(["replacement", "nearby"]),
});

const activityDetailInputSchema = activityInputSchema.extend({
  mode: z.enum(["shorter", "immersive"]),
});

const applyInputSchema = uuidInputSchema.extend({
  runId: z.string().uuid(),
  selectionId: z.string().min(1).optional(),
});

const titleAiOutputSchema = z.object({
  suggestions: z.array(
    z.object({
      title: z.string().trim().min(1).max(160),
      rationale: z.string().trim().max(240).nullable(),
    }),
  ).length(AI_SUGGESTION_COUNT),
});

const dayTitleDescriptionAiOutputSchema = z.object({
  suggestions: z.array(
    z.object({
      title: z.string().trim().min(1).max(180),
      summary: z.string().trim().min(1).max(900),
      rationale: z.string().trim().max(240).nullable(),
    }),
  ).length(AI_SUGGESTION_COUNT),
});

function dayAiOutputSchemaForTarget(targetStopCount: number) {
  return z.object({
    day: aiEditableDaySchema.safeExtend({
      activities: z.array(aiActivityCandidateSchema).length(targetStopCount),
    }),
    warning: z.string().trim().max(400).nullable(),
    rationale: z.string().trim().max(500).nullable(),
  });
}

const activityReplacementAiOutputSchema = z.object({
  candidates: z.array(aiActivityCandidateSchema).length(AI_ACTIVITY_REPLACEMENT_COUNT),
  warning: z.string().trim().max(400).nullable(),
});

const activityDetailAiOutputSchema = z.object({
  description: z.string().trim().min(1).max(900).nullable(),
  notes: z.string().trim().max(900).nullable(),
  category: z.string().trim().min(1).max(80).nullable(),
  estimatedDurationMinutes: z.number().int().positive().max(720).nullable(),
  placeChange: z.boolean(),
  rationale: z.string().trim().max(400).nullable(),
});

function revalidateItinerary(itineraryId: string) {
  revalidatePath(`/app/itineraries/${itineraryId}`);
  revalidatePath(`/itineraries/${itineraryId}`);
  revalidatePath("/app");
}

function fail(error: unknown): AiEditActionResponse {
  return {
    ok: false,
    error: error instanceof Error ? error.message : "The AI edit could not be completed.",
  };
}

function modelName() {
  return process.env.AI_GATEWAY_MODEL ?? "google/gemini-25-flash-lite";
}

function hashJson(value: unknown) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

function sortDays(days: ItineraryDay[]) {
  return [...days].sort((a, b) => a.sort_order - b.sort_order || a.day_number - b.day_number);
}

function sortActivities(activities: ItineraryActivity[]) {
  return [...activities].sort((a, b) => a.sort_order - b.sort_order);
}

function contextHash(itinerary: ItineraryViewModel, scope: AiEditScope, scopeId: string | null) {
  if (scope === "title" || scope === "trip") {
    return hashJson({
      id: itinerary.id,
      title: itinerary.title,
      destination: itinerary.destination,
      startDate: itinerary.start_date,
      endDate: itinerary.end_date,
      days: sortDays(itinerary.days).map((day) => ({
        id: day.id,
        title: day.title,
        summary: day.summary,
        date: day.date,
        activities: sortActivities(day.activities).map((activity) => ({
          id: activity.id,
          title: activity.title,
          description: activity.description,
          place: activity.google_place_id ?? activity.place_name,
          duration: activity.estimated_duration_minutes,
          sortOrder: activity.sort_order,
        })),
      })),
    });
  }

  if (scope === "day") {
    const day = itinerary.days.find((candidate) => candidate.id === scopeId);
    return hashJson(day ? { day, activities: sortActivities(day.activities) } : null);
  }

  const activity = itinerary.days.flatMap((day) => day.activities.map((item) => ({ day, activity: item }))).find(({ activity: item }) => item.id === scopeId);
  return hashJson(activity ? { dayId: activity.day.id, dayNumber: activity.day.day_number, activity: activity.activity, dayActivities: sortActivities(activity.day.activities) } : null);
}

async function getAuthenticatedUser(supabase: SupabaseServerClient) {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("Sign in before using AI editing.");
  }

  return user;
}

async function requireEditorContext(itineraryId: string): Promise<OwnedContext> {
  const supabase = await createSupabaseServerClient();
  const user = await getAuthenticatedUser(supabase);
  const [
    { data: itinerary, error: itineraryError },
    { data: days, error: daysError },
    { data: activities, error: activitiesError },
    { data: bases, error: basesError },
  ] = await Promise.all([
    supabase
      .from("itineraries")
      .select("id, owner_id, title, destination, destination_google_place_id, destination_kind, planning_mode, destination_latitude, destination_longitude, destination_viewport, start_date, end_date, is_public, is_favorite")
      .eq("id", itineraryId)
      .single(),
    supabase.from("itinerary_days").select("id, base_id, day_number, date, title, summary, sort_order").eq("itinerary_id", itineraryId).order("sort_order"),
    supabase
      .from("activities")
      .select("id, day_id, activity_type, time_slot, title, description, category, notes, place_name, address, latitude, longitude, google_place_id, provider_payload, estimated_duration_minutes, sort_order")
      .eq("itinerary_id", itineraryId)
      .order("sort_order"),
    supabase.from("itinerary_bases").select("id, itinerary_id, label, formatted_address, google_place_id, place_kind, latitude, longitude, viewport, sort_order").eq("itinerary_id", itineraryId).order("sort_order"),
  ]);

  if (itineraryError || !itinerary) {
    throw new Error("Itinerary not found or not editable.");
  }

  if (itinerary.owner_id !== user.id) {
    const { data: collaborator } = await supabase
      .from("itinerary_collaborators")
      .select("role")
      .eq("itinerary_id", itineraryId)
      .eq("user_id", user.id)
      .eq("role", "editor")
      .maybeSingle();

    if (!collaborator) {
      throw new Error("Itinerary not found or not editable.");
    }
  }

  if (daysError) throw new Error(daysError.message);
  if (activitiesError) throw new Error(activitiesError.message);
  if (basesError) throw new Error(basesError.message);

  const normalizedActivities = ((activities ?? []) as Array<Omit<ItineraryActivity, "image">>).map((activity) => ({ ...activity, image: null }));
  const normalizedDays = ((days ?? []) as Omit<ItineraryDay, "activities" | "transfer_estimates">[]).map((day) => ({
    ...day,
    activities: normalizedActivities.filter((activity) => activity.day_id === day.id),
    transfer_estimates: [],
  }));

  return {
    supabase,
    userId: user.id,
    itinerary: {
      ...itinerary,
      bases: bases ?? [],
      days: normalizedDays,
    } as ItineraryViewModel,
  };
}

function requireDay(itinerary: ItineraryViewModel, dayId: string) {
  const day = itinerary.days.find((candidate) => candidate.id === dayId);
  if (!day) throw new Error("Day not found.");
  return day;
}

function requireActivity(itinerary: ItineraryViewModel, activityId: string) {
  for (const day of itinerary.days) {
    const activity = day.activities.find((candidate) => candidate.id === activityId);
    if (activity) return { day, activity };
  }

  throw new Error("Activity not found.");
}

function candidateFromGeneratedActivity(activity: GeneratedActivity, sortOrder: number) {
  const placeQuery = [activity.placeQuery, activity.place.name, activity.place.address].filter(Boolean).join(", ");
  return aiActivityCandidateSchema.parse({
    id: `activity-${sortOrder + 1}`,
    type: activity.type,
    timeSlot: activity.timeSlot,
    title: activity.title,
    description: activity.description,
    category: activity.category ?? null,
    notes: null,
    estimatedDurationMinutes: activity.estimatedDurationMinutes ?? null,
    sortOrder,
    placeQuery: placeQuery || activity.title,
    rationale: null,
    place: {
      name: activity.place.name,
      address: activity.place.address ?? null,
    },
  });
}

function targetStopCountForDayEdit(day: ItineraryDay, action: Extract<AiEditAction, "regenerate_day" | "relax_day" | "pack_day" | "reduce_walking">) {
  const currentCount = sortActivities(day.activities).length;
  const baseline = currentCount || 6;

  if (action === "relax_day") {
    return Math.max(3, baseline - 2);
  }

  if (action === "pack_day") {
    return Math.min(12, baseline + 2);
  }

  return baseline;
}

async function getAiEditDestinationScope(itinerary: ItineraryViewModel, dayCount: number, day?: ItineraryDay): Promise<GooglePlaceDestinationScope> {
  const base = day?.base_id ? itinerary.bases?.find((candidate) => candidate.id === day.base_id) : null;
  if (base && typeof base.latitude === "number" && typeof base.longitude === "number") {
    return createGooglePlaceDestinationScope({
      latitude: base.latitude,
      longitude: base.longitude,
      viewport: base.viewport as Parameters<typeof createGooglePlaceDestinationScope>[0]["viewport"],
      dayCount: 1,
    });
  }

  const destinationPlace = await findGooglePlace(itinerary.destination, "en", {
    source: "aiEdit.destinationTextResolution",
    itineraryId: itinerary.id,
  });
  const destinationDetails = destinationPlace?.id
    ? await getGooglePlaceDestination(destinationPlace.id, "en", undefined, {
        source: "aiEdit.destinationDetails",
        itineraryId: itinerary.id,
        placeId: destinationPlace.id,
      })
    : null;

  if (!destinationDetails) {
    throw new Error("The itinerary destination could not be resolved for AI place validation.");
  }

  return createGooglePlaceDestinationScope({
    latitude: destinationDetails.latitude,
    longitude: destinationDetails.longitude,
    viewport: destinationDetails.viewport,
    dayCount,
  });
}

async function resolveCandidate(
  candidate: z.infer<typeof aiActivityCandidateSchema>,
  itinerary: ItineraryViewModel,
  destinationScope: GooglePlaceDestinationScope,
  seenPlaceIds: Set<string>,
  destination = itinerary.destination,
): Promise<ResolvedAiActivity> {
  const resolved = await resolveGeneratedActivityPlace({
    activity: candidate,
    destination,
    locale: "en",
    destinationScope,
    seenPlaceIds,
    source: "aiEdit.candidateTextResolution",
    context: { itineraryId: itinerary.id },
  });

  if (!resolved) {
    return {
      ...candidate,
      category: candidate.category ?? "Place",
      placeStatus: "unmapped_text_only",
      placeResolutionMessage: "Google Places did not return a confident match. This stop will not be map-visible until a place is selected.",
      place: {
        ...candidate.place,
        latitude: null,
        longitude: null,
        googlePlaceId: null,
      },
    };
  }

  const { activity, place: placeDetails, repaired } = resolved;
  seenPlaceIds.add(placeDetails.placeId);

  return {
    ...activity,
    placeStatus: "resolved",
    placeResolutionMessage: repaired ? "The original AI place was replaced with a Google Place-backed match inside the selected destination." : null,
    category: activity.category ?? "Place",
    place: {
      name: placeDetails.label,
      address: placeDetails.secondaryText,
      latitude: placeDetails.latitude,
      longitude: placeDetails.longitude,
      googlePlaceId: placeDetails.placeId,
      providerPayload: placeDetails.providerPayload,
    },
  };
}

async function resolveCandidates(
  candidates: z.infer<typeof aiActivityCandidateSchema>[],
  itinerary: ItineraryViewModel,
  destinationScope: GooglePlaceDestinationScope,
  destination = itinerary.destination,
) {
  const resolved: ResolvedAiActivity[] = [];
  const seenPlaceIds = new Set<string>();
  for (const candidate of candidates) {
    resolved.push(await resolveCandidate(candidate, itinerary, destinationScope, seenPlaceIds, destination));
  }
  return resolved;
}

async function createPreviewRun(input: {
  context: OwnedContext;
  scope: AiEditScope;
  scopeId: string | null;
  action: AiEditAction;
  payload: AiEditPreviewPayload;
  inputSummary?: unknown;
}) {
  const promptVersion = aiEditPromptVersions[input.action];
  const { data, error } = await input.context.supabase
    .from("ai_edit_runs")
    .insert({
      user_id: input.context.userId,
      itinerary_id: input.context.itinerary.id,
      scope: input.scope,
      scope_id: input.scopeId,
      action: input.action,
      status: "preview_ready",
      model: modelName(),
      prompt_version: promptVersion,
      context_hash: contextHash(input.context.itinerary, input.scope, input.scopeId),
      input_summary: input.inputSummary ?? null,
      preview_payload: input.payload,
      expires_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    })
    .select("id")
    .single();

  if (error) {
    throw new Error(error.message);
  }

  await recordUsageEvent({
    userId: input.context.itinerary.owner_id ?? input.context.userId,
    itineraryId: input.context.itinerary.id,
    eventType: classifyAiEditUsage(input.action),
    metadata: { action: input.action, scope: input.scope },
    supabase: input.context.supabase,
  });

  return {
    ok: true,
    run: {
      id: data.id as string,
      itineraryId: input.context.itinerary.id,
      scope: input.scope,
      scopeId: input.scopeId,
      action: input.action,
      payload: input.payload,
    },
  } satisfies AiEditActionResponse;
}

async function assertCanUseAiEdit(context: OwnedContext, action: AiEditAction) {
  await assertCanUseCollaborativeAiAction({
    userId: context.userId,
    itineraryId: context.itinerary.id,
    ownerId: context.itinerary.owner_id ?? context.userId,
    action,
  });

  const billingUserId = context.itinerary.owner_id ?? context.userId;
  const usageEvent = classifyAiEditUsage(action);

  if (usageEvent === "ai_trip_generation") {
    await assertLimitAllowed(canGenerateAiTrip(billingUserId, context.itinerary.id, context.supabase));
  } else {
    await assertLimitAllowed(canUseAiEdit(billingUserId, context.itinerary.id, context.supabase));
  }
}

async function generateWithGateway<T>(schema: z.ZodType<T>, prompt: string) {
  getRequiredEnv("AI_GATEWAY_API_KEY");
  const result = await generateObject({
    model: gateway(modelName()),
    schema,
    prompt,
  });

  return result.object;
}

export async function regenerateTrip(input: z.infer<typeof tripRegenerationInputSchema>): Promise<AiEditActionResponse> {
  try {
    const { itineraryId, dayCountMode = "original" } = tripRegenerationInputSchema.parse(input);
    const context = await requireEditorContext(itineraryId);
    await assertCanUseAiEdit(context, "regenerate_trip");
    const originalDayCount = getItineraryDayCount(context.itinerary.start_date ?? undefined, context.itinerary.end_date ?? undefined);
    const currentDayCount = Math.min(Math.max(context.itinerary.days.length || originalDayCount, 1), 21);
    const dayCount = dayCountMode === "current" ? currentDayCount : originalDayCount;
    const object = generatedItinerarySchema.parse(await generateWithGateway(generatedItineraryModelSchema, buildTripRegenerationPrompt(context.itinerary, dayCount)));

    if (object.days.length !== dayCount) {
      throw new Error(`Expected ${dayCount} day(s), received ${object.days.length}.`);
    }

    const days = [];
    for (const [dayIndex, day] of object.days.entries()) {
      const existingDay = context.itinerary.days[dayIndex] ?? context.itinerary.days.at(-1);
      const destinationScope = await getAiEditDestinationScope(context.itinerary, dayCount, existingDay);
      const base = existingDay?.base_id ? context.itinerary.bases?.find((candidate) => candidate.id === existingDay.base_id) : null;
      const normalizedDay: GeneratedDay = {
        ...day,
        dayNumber: dayIndex + 1,
        date: context.itinerary.start_date ? addDays(context.itinerary.start_date, dayIndex) : null,
        activities: day.activities.map((activity, activityIndex) => ({ ...activity, sortOrder: activityIndex })),
      };
      const candidates = normalizedDay.activities.map((activity, activityIndex) => candidateFromGeneratedActivity(activity, activityIndex));
      days.push({
        baseId: existingDay?.base_id ?? null,
        dayNumber: normalizedDay.dayNumber,
        date: normalizedDay.date ?? null,
        title: normalizedDay.title,
        summary: normalizedDay.summary,
        activities: await resolveCandidates(candidates, context.itinerary, destinationScope, base?.formatted_address || base?.label),
      });
    }

    const payload = tripReplacementPreviewSchema.parse({
      kind: "trip_replacement",
      title: object.title,
      destination: context.itinerary.destination,
      startDate: context.itinerary.start_date,
      endDate: context.itinerary.end_date,
      days,
      warning: "Applying this preview replaces the current days and activities for this trip.",
    });

    return createPreviewRun({ context, scope: "trip", scopeId: null, action: "regenerate_trip", payload, inputSummary: { dayCountMode, dayCount } });
  } catch (error) {
    return fail(error);
  }
}

export async function generateTripTitleSuggestions(input: z.infer<typeof uuidInputSchema>): Promise<AiEditActionResponse> {
  try {
    const { itineraryId } = uuidInputSchema.parse(input);
    const context = await requireEditorContext(itineraryId);
    await assertCanUseAiEdit(context, "generate_title_suggestions");
    const object = await generateWithGateway(titleAiOutputSchema, buildTitleSuggestionsPrompt(context.itinerary));
    const payload = titleSuggestionsPreviewSchema.parse({
      kind: "title_suggestions",
      suggestions: object.suggestions.map((suggestion, index) => ({
        id: `title-${index + 1}`,
        title: suggestion.title,
        rationale: suggestion.rationale,
      })),
    });

    return createPreviewRun({ context, scope: "title", scopeId: null, action: "generate_title_suggestions", payload });
  } catch (error) {
    return fail(error);
  }
}

export async function generateDayTitleDescriptionSuggestions(input: z.infer<typeof dayInputSchema>): Promise<AiEditActionResponse> {
  try {
    const { itineraryId, dayId } = dayInputSchema.parse(input);
    const context = await requireEditorContext(itineraryId);
    const day = requireDay(context.itinerary, dayId);
    await assertCanUseAiEdit(context, "generate_day_title_description_suggestions");
    const object = await generateWithGateway(dayTitleDescriptionAiOutputSchema, buildDayTitleDescriptionSuggestionsPrompt(context.itinerary, day));
    const payload = dayTitleDescriptionSuggestionsPreviewSchema.parse({
      kind: "day_title_description_suggestions",
      suggestions: object.suggestions.map((suggestion, index) => ({
        id: `day-copy-${index + 1}`,
        title: suggestion.title,
        summary: suggestion.summary,
        rationale: suggestion.rationale,
      })),
    });

    return createPreviewRun({ context, scope: "day", scopeId: dayId, action: "generate_day_title_description_suggestions", payload });
  } catch (error) {
    return fail(error);
  }
}

export async function regenerateDay(input: z.infer<typeof dayInputSchema>): Promise<AiEditActionResponse> {
  try {
    const { itineraryId, dayId } = dayInputSchema.parse(input);
    const context = await requireEditorContext(itineraryId);
    const day = requireDay(context.itinerary, dayId);
    await assertCanUseAiEdit(context, "regenerate_day");
    const targetStopCount = targetStopCountForDayEdit(day, "regenerate_day");
    const destinationScope = await getAiEditDestinationScope(context.itinerary, context.itinerary.days.length || 1, day);
    const base = day.base_id ? context.itinerary.bases?.find((candidate) => candidate.id === day.base_id) : null;
    const object = await generateWithGateway(dayAiOutputSchemaForTarget(targetStopCount), buildDayRegenerationPrompt(context.itinerary, day, "regenerate_day", targetStopCount));
    const payload = dayReplacementPreviewSchema.parse({
      kind: "day_replacement",
      day: { ...object.day, baseId: day.base_id ?? null, dayNumber: day.day_number, date: day.date, activities: await resolveCandidates(object.day.activities, context.itinerary, destinationScope, base?.formatted_address || base?.label) },
      warning: object.warning ?? "Applying this preview replaces the selected day activities.",
      rationale: object.rationale ?? null,
    });

    return createPreviewRun({ context, scope: "day", scopeId: dayId, action: "regenerate_day", payload, inputSummary: { targetStopCount } });
  } catch (error) {
    return fail(error);
  }
}

export async function adjustDayPace(input: z.infer<typeof dayPaceInputSchema>): Promise<AiEditActionResponse> {
  try {
    const { itineraryId, dayId, pace } = dayPaceInputSchema.parse(input);
    const action: AiEditAction = pace === "relaxed" ? "relax_day" : pace === "packed" ? "pack_day" : "reduce_walking";
    const context = await requireEditorContext(itineraryId);
    const day = requireDay(context.itinerary, dayId);
    await assertCanUseAiEdit(context, action);
    const targetStopCount = targetStopCountForDayEdit(day, action as Extract<AiEditAction, "regenerate_day" | "relax_day" | "pack_day" | "reduce_walking">);
    const destinationScope = await getAiEditDestinationScope(context.itinerary, context.itinerary.days.length || 1, day);
    const base = day.base_id ? context.itinerary.bases?.find((candidate) => candidate.id === day.base_id) : null;
    const object = await generateWithGateway(
      dayAiOutputSchemaForTarget(targetStopCount),
      buildDayRegenerationPrompt(context.itinerary, day, action as Extract<AiEditAction, "regenerate_day" | "relax_day" | "pack_day" | "reduce_walking">, targetStopCount),
    );
    const payload = dayReplacementPreviewSchema.parse({
      kind: "day_replacement",
      day: { ...object.day, baseId: day.base_id ?? null, dayNumber: day.day_number, date: day.date, activities: await resolveCandidates(object.day.activities, context.itinerary, destinationScope, base?.formatted_address || base?.label) },
      warning: object.warning ?? "Applying this preview changes only the selected day.",
      rationale: object.rationale ?? null,
    });

    return createPreviewRun({ context, scope: "day", scopeId: dayId, action, payload, inputSummary: { pace, targetStopCount } });
  } catch (error) {
    return fail(error);
  }
}

export async function proposeActivityReplacement(input: z.infer<typeof activityReplacementInputSchema>): Promise<AiEditActionResponse> {
  try {
    const { itineraryId, activityId, mode } = activityReplacementInputSchema.parse(input);
    const action: AiEditAction = mode === "nearby" ? "nearby_activity_alternative" : "replace_activity";
    const context = await requireEditorContext(itineraryId);
    const { day, activity } = requireActivity(context.itinerary, activityId);
    await assertCanUseAiEdit(context, action);
    const destinationScope = await getAiEditDestinationScope(context.itinerary, context.itinerary.days.length || 1, day);
    const base = day.base_id ? context.itinerary.bases?.find((candidate) => candidate.id === day.base_id) : null;
    const object = await generateWithGateway(activityReplacementAiOutputSchema, buildActivityReplacementPrompt(context.itinerary, day, activity, action));
    const payload = activityReplacementPreviewSchema.parse({
      kind: "activity_replacement",
      candidates: await resolveCandidates(object.candidates.map((candidate) => ({ ...candidate, sortOrder: activity.sort_order })), context.itinerary, destinationScope, base?.formatted_address || base?.label),
      warning: object.warning ?? "Applying a candidate replaces only the selected stop.",
    });

    return createPreviewRun({ context, scope: "activity", scopeId: activityId, action, payload, inputSummary: { mode } });
  } catch (error) {
    return fail(error);
  }
}

export async function adjustActivityDetails(input: z.infer<typeof activityDetailInputSchema>): Promise<AiEditActionResponse> {
  try {
    const { itineraryId, activityId, mode } = activityDetailInputSchema.parse(input);
    const action: AiEditAction = mode === "shorter" ? "shorten_activity" : "make_activity_immersive";
    const context = await requireEditorContext(itineraryId);
    const { day, activity } = requireActivity(context.itinerary, activityId);
    await assertCanUseAiEdit(context, action);
    const object = await generateWithGateway(activityDetailAiOutputSchema, buildActivityDetailPrompt(context.itinerary, day, activity, action));
    if (object.placeChange) {
      throw new Error("The AI tried to change the mapped place. Try again or choose a replacement action instead.");
    }
    const payload = activityDetailAdjustmentPreviewSchema.parse({
      kind: "activity_detail_adjustment",
      patch: {
        description: object.description ?? undefined,
        notes: object.notes,
        category: object.category,
        estimatedDurationMinutes: object.estimatedDurationMinutes,
        placeChange: false,
      },
      rationale: object.rationale ?? null,
    });

    return createPreviewRun({ context, scope: "activity", scopeId: activityId, action, payload, inputSummary: { mode } });
  } catch (error) {
    return fail(error);
  }
}

function activityInsert(itineraryId: string, dayId: string, activity: ResolvedAiActivity, sortOrder: number) {
  if (activity.placeStatus !== "resolved" || !activity.place.googlePlaceId || typeof activity.place.latitude !== "number" || typeof activity.place.longitude !== "number") {
    throw new Error("AI-generated activities must resolve to Google Places before they can be applied.");
  }

  return {
    itinerary_id: itineraryId,
    day_id: dayId,
    activity_type: activity.type,
    time_slot: activity.timeSlot,
    title: activity.title,
    description: activity.description,
    category: activity.category,
    notes: activity.notes ?? null,
    place_name: activity.place.name,
    address: activity.place.address ?? null,
    latitude: activity.place.latitude ?? null,
    longitude: activity.place.longitude ?? null,
    google_place_id: activity.place.googlePlaceId ?? null,
    provider_payload: activity.place.providerPayload ?? null,
    estimated_duration_minutes: activity.estimatedDurationMinutes ?? null,
    sort_order: sortOrder,
  };
}

async function upsertPhotosForRows(supabase: SupabaseServerClient, itineraryId: string, rows: Array<{ id: string; google_place_id: string | null }>) {
  for (const activity of rows) {
    await upsertGooglePlacePhotoForActivity(supabase, {
      itineraryId,
      activityId: activity.id,
      googlePlaceId: activity.google_place_id,
      languageCode: "en",
    });
  }
}

async function insertDayActivities(supabase: SupabaseServerClient, itineraryId: string, dayId: string, activities: ResolvedAiActivity[]) {
  const { data, error } = await supabase
    .from("activities")
    .insert(activities.map((activity, index) => activityInsert(itineraryId, dayId, activity, index)))
    .select("id, google_place_id");

  if (error) throw new Error(error.message);
  await upsertPhotosForRows(supabase, itineraryId, (data ?? []) as Array<{ id: string; google_place_id: string | null }>);
}

async function applyTripReplacement(supabase: SupabaseServerClient, itineraryId: string, payload: z.infer<typeof tripReplacementPreviewSchema>) {
  await supabase.from("activity_place_images").delete().eq("itinerary_id", itineraryId);
  await supabase.from("activities").delete().eq("itinerary_id", itineraryId);
  await supabase.from("itinerary_days").delete().eq("itinerary_id", itineraryId);

  const { error: itineraryError } = await supabase
    .from("itineraries")
    .update({
      title: payload.title,
      ai_model: modelName(),
      prompt_version: aiEditPromptVersions.regenerate_trip,
    })
    .eq("id", itineraryId);

  if (itineraryError) throw new Error(itineraryError.message);

  let previousBaseId: string | null = null;
  for (const [index, day] of payload.days.entries()) {
    const { data: createdDay, error } = await supabase
      .from("itinerary_days")
      .insert({
        itinerary_id: itineraryId,
        day_number: index + 1,
        date: day.date ?? null,
        title: day.title,
        summary: day.summary,
        sort_order: index,
        base_id: day.baseId ?? null,
      })
      .select("id")
      .single();

    if (error) throw new Error(error.message);
    if (previousBaseId && day.baseId && previousBaseId !== day.baseId) {
      const { error: transferError } = await supabase.from("itinerary_transfers").insert({
        itinerary_id: itineraryId,
        day_id: createdDay.id,
        from_base_id: previousBaseId,
        to_base_id: day.baseId,
        transport_mode: "other",
        estimated_duration_minutes: null,
        summary: "Transfer to the next trip base.",
        sort_order: 0,
      });
      if (transferError) throw new Error(transferError.message);
    }
    await insertDayActivities(supabase, itineraryId, createdDay.id as string, day.activities);
    previousBaseId = day.baseId ?? previousBaseId;
  }
}

async function applyDayReplacement(supabase: SupabaseServerClient, itineraryId: string, dayId: string, payload: z.infer<typeof dayReplacementPreviewSchema>) {
  const { data: existingActivities } = await supabase.from("activities").select("id").eq("itinerary_id", itineraryId).eq("day_id", dayId);
  const activityIds = (existingActivities ?? []).map((activity) => activity.id as string);
  if (activityIds.length) {
    await supabase.from("activity_place_images").delete().in("activity_id", activityIds);
  }

  await supabase.from("activities").delete().eq("itinerary_id", itineraryId).eq("day_id", dayId);

  const { error } = await supabase
    .from("itinerary_days")
    .update({
      title: payload.day.title,
      summary: payload.day.summary,
      date: payload.day.date ?? null,
    })
    .eq("id", dayId)
    .eq("itinerary_id", itineraryId);

  if (error) throw new Error(error.message);
  await insertDayActivities(supabase, itineraryId, dayId, payload.day.activities);
}

async function applyActivityReplacement(supabase: SupabaseServerClient, itineraryId: string, activityId: string, payload: z.infer<typeof activityReplacementPreviewSchema>, selectionId?: string) {
  const selected = payload.candidates.find((candidate) => candidate.id === selectionId) ?? payload.candidates[0];
  if (!selected) throw new Error("Choose an activity replacement before applying.");
  if (selected.placeStatus !== "resolved") {
    throw new Error("Choose a Google Place-backed candidate before applying this replacement.");
  }

  const { data: current, error: currentError } = await supabase.from("activities").select("day_id, sort_order").eq("id", activityId).eq("itinerary_id", itineraryId).single();
  if (currentError || !current) throw new Error("Activity not found.");

  await supabase.from("activity_place_images").delete().eq("activity_id", activityId);
  const { error } = await supabase
    .from("activities")
    .update(activityInsert(itineraryId, current.day_id as string, selected, current.sort_order as number))
    .eq("id", activityId)
    .eq("itinerary_id", itineraryId);

  if (error) throw new Error(error.message);

  await upsertGooglePlacePhotoForActivity(supabase, {
    itineraryId,
    activityId,
    googlePlaceId: selected.place.googlePlaceId,
    languageCode: "en",
  });
}

async function applyActivityDetailAdjustment(supabase: SupabaseServerClient, itineraryId: string, activityId: string, payload: z.infer<typeof activityDetailAdjustmentPreviewSchema>) {
  const patch: Record<string, string | number | null> = {};
  if ("description" in payload.patch && payload.patch.description !== undefined) patch.description = payload.patch.description;
  if ("notes" in payload.patch) patch.notes = payload.patch.notes ?? null;
  if ("category" in payload.patch) patch.category = payload.patch.category ?? null;
  if ("estimatedDurationMinutes" in payload.patch) patch.estimated_duration_minutes = payload.patch.estimatedDurationMinutes ?? null;

  if (!Object.keys(patch).length) {
    throw new Error("The AI did not return any editable details.");
  }

  const { error } = await supabase.from("activities").update(patch).eq("id", activityId).eq("itinerary_id", itineraryId);
  if (error) throw new Error(error.message);
}

export async function applyAiEditRun(input: z.infer<typeof applyInputSchema>): Promise<AiEditActionResponse> {
  try {
    const { itineraryId, runId, selectionId } = applyInputSchema.parse(input);
    const context = await requireEditorContext(itineraryId);
    const { data: run, error } = await context.supabase
      .from("ai_edit_runs")
      .select("id, scope, scope_id, action, status, context_hash, preview_payload, expires_at")
      .eq("id", runId)
      .eq("itinerary_id", itineraryId)
      .eq("user_id", context.userId)
      .single();

    if (error || !run) throw new Error("AI preview not found.");
    if (run.status !== "preview_ready") throw new Error("This AI preview is no longer available.");
    if (new Date(run.expires_at as string).getTime() < Date.now()) throw new Error("This AI preview has expired. Generate a fresh preview.");

    const scope = run.scope as AiEditScope;
    const scopeId = (run.scope_id as string | null) ?? null;
    if (run.context_hash && run.context_hash !== contextHash(context.itinerary, scope, scopeId)) {
      throw new Error("This itinerary changed after the preview was generated. Generate a fresh preview before applying.");
    }

    const payload = aiEditPreviewPayloadSchema.parse(run.preview_payload);

    if (payload.kind === "title_suggestions") {
      const selected = payload.suggestions.find((suggestion) => suggestion.id === selectionId) ?? payload.suggestions[0];
      if (!selected) throw new Error("Choose a title before applying.");
      const { error: updateError } = await context.supabase.from("itineraries").update({ title: selected.title }).eq("id", itineraryId).eq("owner_id", context.userId);
      if (updateError) throw new Error(updateError.message);
    } else if (payload.kind === "day_title_description_suggestions") {
      if (scope !== "day" || !scopeId) throw new Error("Day title preview is missing its day scope.");
      const selected = payload.suggestions.find((suggestion) => suggestion.id === selectionId) ?? payload.suggestions[0];
      if (!selected) throw new Error("Choose a day title and description before applying.");
      const { error: updateError } = await context.supabase
        .from("itinerary_days")
        .update({ title: selected.title, summary: selected.summary })
        .eq("id", scopeId)
        .eq("itinerary_id", itineraryId);
      if (updateError) throw new Error(updateError.message);
    } else if (payload.kind === "trip_replacement") {
      await applyTripReplacement(context.supabase, itineraryId, payload);
    } else if (payload.kind === "day_replacement") {
      if (!scopeId) throw new Error("Day preview is missing its day scope.");
      await applyDayReplacement(context.supabase, itineraryId, scopeId, payload);
    } else if (payload.kind === "activity_replacement") {
      if (!scopeId) throw new Error("Activity preview is missing its activity scope.");
      await applyActivityReplacement(context.supabase, itineraryId, scopeId, payload, selectionId);
    } else if (payload.kind === "activity_detail_adjustment") {
      if (!scopeId) throw new Error("Activity preview is missing its activity scope.");
      await applyActivityDetailAdjustment(context.supabase, itineraryId, scopeId, payload);
    }

    await context.supabase.from("ai_edit_runs").update({ status: "applied", applied_at: new Date().toISOString() }).eq("id", runId).eq("user_id", context.userId);
    revalidateItinerary(itineraryId);

    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function cancelAiEditRun(input: { itineraryId: string; runId: string }) {
  const { itineraryId, runId } = applyInputSchema.pick({ itineraryId: true, runId: true }).parse(input);
  const context = await requireEditorContext(itineraryId);
  await context.supabase.from("ai_edit_runs").update({ status: "cancelled" }).eq("id", runId).eq("user_id", context.userId);
}
