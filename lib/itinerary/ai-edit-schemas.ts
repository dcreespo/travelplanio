import { z } from "zod";

import { activityTypeSchema, hasGeneratedLogisticsContent, timeSlotSchema } from "@/lib/itinerary/schema";
import { MAX_ACTIVITIES_PER_DAY } from "@/lib/billing/plans";

export const AI_SUGGESTION_COUNT = 3;
export const AI_ACTIVITY_REPLACEMENT_COUNT = 3;

export const aiEditScopeSchema = z.enum(["trip", "title", "day", "activity"]);

export const aiEditActionSchema = z.enum([
  "regenerate_trip",
  "generate_title_suggestions",
  "generate_day_title_description_suggestions",
  "regenerate_day",
  "relax_day",
  "pack_day",
  "reduce_walking",
  "replace_activity",
  "nearby_activity_alternative",
  "shorten_activity",
  "make_activity_immersive",
]);

export const titleSuggestionSchema = z.object({
  id: z.string().min(1),
  title: z.string().trim().min(1).max(160),
  rationale: z.string().trim().max(240).nullable(),
});

export const titleSuggestionsPreviewSchema = z.object({
  kind: z.literal("title_suggestions"),
  suggestions: z.array(titleSuggestionSchema).length(AI_SUGGESTION_COUNT),
});

export const dayTitleDescriptionSuggestionSchema = z.object({
  id: z.string().min(1),
  title: z.string().trim().min(1).max(180),
  summary: z.string().trim().min(1).max(900),
  rationale: z.string().trim().max(240).nullable(),
});

export const dayTitleDescriptionSuggestionsPreviewSchema = z.object({
  kind: z.literal("day_title_description_suggestions"),
  suggestions: z.array(dayTitleDescriptionSuggestionSchema).length(AI_SUGGESTION_COUNT),
});

export const aiPlaceSchema = z.object({
  name: z.string().trim().min(1).max(160),
  address: z.string().trim().min(1).max(240).nullable(),
});

export const resolvedAiPlaceSchema = aiPlaceSchema.extend({
  latitude: z.number().min(-90).max(90).nullable(),
  longitude: z.number().min(-180).max(180).nullable(),
  googlePlaceId: z.string().trim().min(1).nullable(),
  providerPayload: z.unknown().optional(),
});

export const aiActivityCandidateSchema = z.object({
  id: z.string().min(1),
  type: activityTypeSchema,
  timeSlot: timeSlotSchema,
  title: z.string().trim().min(1).max(180),
  description: z.string().trim().min(1).max(700),
  category: z.string().trim().min(1).max(80).nullable(),
  notes: z.string().trim().max(700).nullable(),
  estimatedDurationMinutes: z.number().int().positive().max(720),
  sortOrder: z.number().int().nonnegative(),
  placeQuery: z.string().trim().min(1).max(240),
  place: aiPlaceSchema,
  rationale: z.string().trim().max(400).nullable(),
}).superRefine((activity, context) => {
  if (hasGeneratedLogisticsContent(activity.title, activity.description, activity.category, activity.notes, activity.placeQuery, activity.place.name, activity.place.address)) {
    context.addIssue({
      code: "custom",
      message: "AI activity candidates must be visitable places, not travel logistics.",
    });
  }
});

export const placeResolutionStatusSchema = z.enum(["resolved", "unmapped_text_only"]);

export const resolvedAiActivitySchema = aiActivityCandidateSchema.safeExtend({
  category: z.string().trim().min(1).max(80),
  place: resolvedAiPlaceSchema,
  placeStatus: placeResolutionStatusSchema,
  placeResolutionMessage: z.string().trim().max(300).nullable().optional(),
});

export const aiEditableDaySchema = z.object({
  baseId: z.string().uuid().nullable().optional(),
  dayNumber: z.number().int().positive(),
  date: z.string().date().nullable(),
  title: z.string().trim().min(1).max(180),
  summary: z.string().trim().min(1).max(900),
  activities: z.array(aiActivityCandidateSchema).min(1).max(MAX_ACTIVITIES_PER_DAY),
});

export const dayReplacementPreviewSchema = z.object({
  kind: z.literal("day_replacement"),
  day: aiEditableDaySchema.extend({
    activities: z.array(resolvedAiActivitySchema).min(1).max(MAX_ACTIVITIES_PER_DAY),
  }),
  warning: z.string().trim().max(400).nullable().optional(),
  rationale: z.string().trim().max(500).nullable().optional(),
});

export const tripReplacementPreviewSchema = z.object({
  kind: z.literal("trip_replacement"),
  title: z.string().trim().min(1).max(160),
  destination: z.string().trim().min(1),
  startDate: z.string().date().nullable().optional(),
  endDate: z.string().date().nullable().optional(),
  days: z.array(
    aiEditableDaySchema.extend({
      activities: z.array(resolvedAiActivitySchema).min(1).max(MAX_ACTIVITIES_PER_DAY),
    }),
  ).min(1).max(21),
  warning: z.string().trim().max(500),
});

export const activityReplacementPreviewSchema = z.object({
  kind: z.literal("activity_replacement"),
  candidates: z.array(resolvedAiActivitySchema).length(AI_ACTIVITY_REPLACEMENT_COUNT),
  warning: z.string().trim().max(400).nullable().optional(),
});

export const activityDetailAdjustmentPreviewSchema = z.object({
  kind: z.literal("activity_detail_adjustment"),
  patch: z.object({
    description: z.string().trim().min(1).max(900).optional(),
    notes: z.string().trim().max(900).nullable().optional(),
    category: z.string().trim().min(1).max(80).nullable().optional(),
    estimatedDurationMinutes: z.number().int().positive().max(720).nullable().optional(),
    placeChange: z.literal(false),
  }),
  rationale: z.string().trim().max(400).nullable().optional(),
});

export const aiEditPreviewPayloadSchema = z.discriminatedUnion("kind", [
  titleSuggestionsPreviewSchema,
  dayTitleDescriptionSuggestionsPreviewSchema,
  dayReplacementPreviewSchema,
  tripReplacementPreviewSchema,
  activityReplacementPreviewSchema,
  activityDetailAdjustmentPreviewSchema,
]);

export const aiEditRunPreviewSchema = z.object({
  id: z.string().uuid(),
  itineraryId: z.string().uuid(),
  scope: aiEditScopeSchema,
  scopeId: z.string().uuid().nullable(),
  action: aiEditActionSchema,
  payload: aiEditPreviewPayloadSchema,
});

export const aiEditActionResponseSchema = z.object({
  ok: z.boolean(),
  error: z.string().optional(),
  run: aiEditRunPreviewSchema.optional(),
});

export type AiEditScope = z.infer<typeof aiEditScopeSchema>;
export type AiEditAction = z.infer<typeof aiEditActionSchema>;
export type AiEditPreviewPayload = z.infer<typeof aiEditPreviewPayloadSchema>;
export type AiEditRunPreview = z.infer<typeof aiEditRunPreviewSchema>;
export type AiEditActionResponse = z.infer<typeof aiEditActionResponseSchema>;
export type ResolvedAiActivity = z.infer<typeof resolvedAiActivitySchema>;
