import { z } from "zod";
import { geographicScopeKinds, planningModes, transferModes } from "@/lib/itinerary/geography";

export const activityTypeSchema = z.enum(["activity", "meal"]);

export const timeSlotSchema = z.enum(["morning", "lunch", "afternoon", "dinner"]);

function generatedText(maxLength: number) {
  return z.string().trim().min(1).transform((value) => value.slice(0, maxLength));
}

function nullableGeneratedText(maxLength: number) {
  return z.string().trim().min(1).transform((value) => value.slice(0, maxLength)).nullable();
}

export const generatedPlaceSchema = z.object({
  name: generatedText(160),
  address: nullableGeneratedText(240),
});

export const generatedPlaceModelSchema = z.object({
  name: z.string().trim().min(1).max(240),
  address: z.string().trim().min(1).max(360).nullable(),
});

export const resolvedPlaceSchema = z.object({
  name: z.string().trim().min(1).max(160),
  address: z.string().trim().min(1).max(240).nullable(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  googlePlaceId: z.string().trim().min(1),
  providerPayload: z.unknown().optional(),
});

export const bannedGeneratedStopPatterns = [
  /\bairport\b/i,
  /\barrival\b/i,
  /\barrive\b/i,
  /\bdeparture\b/i,
  /\bdepart\b/i,
  /\bcheck[-\s]?in\b/i,
  /\bcheck[-\s]?out\b/i,
  /\bluggage\b/i,
  /\bbaggage\b/i,
  /\bhotel\b/i,
  /\blodging\b/i,
  /\btransfer\b/i,
  /\bcommute\b/i,
  /\btaxi\b/i,
  /\brideshare\b/i,
  /\bget settled\b/i,
] as const;

export function hasGeneratedLogisticsContent(...values: Array<string | null | undefined>) {
  const content = values.filter(Boolean).join(" ");
  return bannedGeneratedStopPatterns.some((pattern) => pattern.test(content));
}

export const generatedActivityModelSchema = z.object({
  type: activityTypeSchema,
  timeSlot: timeSlotSchema,
  title: z.string().trim().min(1).max(240),
  description: z.string().trim().min(1).max(1200),
  category: z.string().trim().min(1).max(120).nullable(),
  estimatedDurationMinutes: z.number().int().positive().max(720),
  placeQuery: z.string().trim().min(1).max(320),
  place: generatedPlaceModelSchema,
});

export const generatedDayModelSchema = z.object({
  dayNumber: z.number().int().positive().nullable(),
  date: z.string().date().nullable(),
  title: z.string().trim().min(1).max(240),
  summary: z.string().trim().min(1).max(1400),
  activities: z.array(generatedActivityModelSchema).length(6),
});

export const generatedItineraryModelSchema = z.object({
  title: z.string().trim().min(1).max(240),
  days: z.array(generatedDayModelSchema).min(1),
});

export const generatedRouteBaseModelSchema = z.object({
  key: z.string().trim().min(1).max(40),
  name: z.string().trim().min(1).max(160),
  placeQuery: z.string().trim().min(1).max(240),
});

export const generatedTransferModelSchema = z.object({
  mode: z.enum(transferModes),
  estimatedDurationMinutes: z.number().int().min(15).max(1440),
  summary: z.string().trim().min(1).max(240),
}).nullable();

export const generatedMultiBaseDayModelSchema = z.object({
  dayNumber: z.number().int().positive().nullable(),
  date: z.string().date().nullable(),
  baseKey: z.string().trim().min(1).max(40),
  title: z.string().trim().min(1).max(240),
  summary: z.string().trim().min(1).max(1400),
  transfer: generatedTransferModelSchema,
  activities: z.array(generatedActivityModelSchema).min(4).max(6),
});

export const generatedMultiBaseItineraryModelSchema = z.object({
  title: z.string().trim().min(1).max(240),
  bases: z.array(generatedRouteBaseModelSchema).min(1).max(5),
  days: z.array(generatedMultiBaseDayModelSchema).min(1),
});

export const generatedActivitySchema = z.object({
  type: activityTypeSchema,
  timeSlot: timeSlotSchema,
  title: generatedText(180),
  description: generatedText(700),
  category: nullableGeneratedText(80),
  estimatedDurationMinutes: z.number().int().positive().max(720),
  placeQuery: generatedText(240),
  place: generatedPlaceSchema,
});

export const generatedDaySchema = z.object({
  dayNumber: z.number().int().positive().nullable(),
  date: z.string().date().nullable(),
  title: generatedText(180),
  summary: generatedText(900),
  activities: z.array(generatedActivitySchema).length(6),
}).superRefine((day, context) => {
  const expectedSlots = ["morning", "morning", "lunch", "afternoon", "afternoon", "dinner"];
  const expectedTypes = ["activity", "activity", "meal", "activity", "activity", "meal"];

  expectedSlots.forEach((slot, index) => {
    if (day.activities[index]?.timeSlot !== slot) {
      context.addIssue({
        code: "custom",
        message: `Activity ${index + 1} must use the ${slot} time slot.`,
        path: ["activities", index, "timeSlot"],
      });
    }

    if (day.activities[index]?.type !== expectedTypes[index]) {
      context.addIssue({
        code: "custom",
        message: `Activity ${index + 1} must use the ${expectedTypes[index]} type.`,
        path: ["activities", index, "type"],
      });
    }
  });

});

export const generatedItinerarySchema = z.object({
  title: generatedText(160),
  days: z.array(generatedDaySchema).min(1),
});

export const generatedMultiBaseDaySchema = z.object({
  dayNumber: z.number().int().positive().nullable(),
  date: z.string().date().nullable(),
  baseKey: generatedText(40),
  title: generatedText(180),
  summary: generatedText(900),
  transfer: z.object({
    mode: z.enum(transferModes),
    estimatedDurationMinutes: z.number().int().min(15).max(1440),
    summary: generatedText(200),
  }).nullable(),
  activities: z.array(generatedActivitySchema).min(4).max(6),
});

export const generatedMultiBaseItinerarySchema = z.object({
  title: generatedText(160),
  bases: z.array(z.object({
    key: generatedText(40),
    name: generatedText(160),
    placeQuery: generatedText(240),
  })).min(1).max(5),
  days: z.array(generatedMultiBaseDaySchema).min(1),
});

export const normalizedGeneratedActivitySchema = generatedActivitySchema.extend({
  sortOrder: z.number().int().nonnegative(),
});

export const normalizedGeneratedDaySchema = generatedDaySchema.safeExtend({
  dayNumber: z.number().int().positive(),
  activities: z.array(normalizedGeneratedActivitySchema).length(6),
});

export const normalizedGeneratedItinerarySchema = generatedItinerarySchema.safeExtend({
  destination: z.string().min(1),
  startDate: z.string().date().optional(),
  endDate: z.string().date().optional(),
  locale: z.literal("en"),
  days: z.array(normalizedGeneratedDaySchema).min(1),
});

export const persistedActivitySchema = z.object({
  type: activityTypeSchema,
  timeSlot: timeSlotSchema,
  title: z.string().trim().min(1).max(180),
  description: z.string().trim().min(1).max(700),
  category: z.string().trim().min(1).max(80).nullable(),
  estimatedDurationMinutes: z.number().int().min(20).max(180),
  place: resolvedPlaceSchema,
  sortOrder: z.number().int().nonnegative(),
});

export const persistedDaySchema = z.object({
  dayNumber: z.number().int().positive(),
  date: z.string().date().nullable(),
  title: z.string().trim().min(1).max(180),
  summary: z.string().trim().min(1).max(900),
  activities: z.array(persistedActivitySchema).length(6),
});

export const persistedItinerarySchema = z.object({
  title: z.string().trim().min(1).max(160),
  destination: z.string().min(1),
  startDate: z.string().date().optional(),
  endDate: z.string().date().optional(),
  locale: z.literal("en"),
  days: z.array(persistedDaySchema).min(1),
});

export const itineraryGenerationInputSchema = z
  .object({
    destination: z.string().trim().min(2).max(120),
    destinationPlaceId: z.string().trim().min(1),
    destinationSessionToken: z.string().trim().optional().or(z.literal("")),
    destinationKind: z.enum(geographicScopeKinds).optional(),
    routeChoice: z.enum(["automatic", "custom"]).default("custom"),
    itineraryBases: z.preprocess(
      (value) => {
        if (typeof value !== "string") return value ?? [];
        try {
          return JSON.parse(value);
        } catch {
          return [];
        }
      },
      z.array(z.object({ placeId: z.string().trim().min(1), sessionToken: z.string().trim().optional().or(z.literal("")) })).max(5).default([]),
    ),
    startDate: z.string().date().optional().or(z.literal("")),
    endDate: z.string().date().optional().or(z.literal("")),
    locale: z.literal("en"),
  })
  .refine(
    (value) => {
      if (!value.startDate || !value.endDate) {
        return true;
      }

      return value.startDate <= value.endDate;
    },
    {
      message: "End date must be on or after start date.",
      path: ["endDate"],
    },
  );

export type ActivityType = z.infer<typeof activityTypeSchema>;
export type TimeSlot = z.infer<typeof timeSlotSchema>;
export type GeneratedItinerary = z.infer<typeof generatedItinerarySchema>;
export type GeneratedActivity = z.infer<typeof generatedActivitySchema>;
export type GeneratedDay = z.infer<typeof generatedDaySchema>;
export type NormalizedGeneratedItinerary = z.infer<typeof normalizedGeneratedItinerarySchema>;
export type NormalizedGeneratedActivity = z.infer<typeof normalizedGeneratedActivitySchema>;
export type PersistedItinerary = z.infer<typeof persistedItinerarySchema>;
export type ItineraryGenerationInput = z.infer<typeof itineraryGenerationInputSchema>;
export type GeneratedMultiBaseItineraryModel = z.infer<typeof generatedMultiBaseItineraryModelSchema>;
export type GeneratedMultiBaseItinerary = z.infer<typeof generatedMultiBaseItinerarySchema>;
export type GeneratedRouteBaseModel = z.infer<typeof generatedRouteBaseModelSchema>;
export type GeneratedTransferModel = z.infer<typeof generatedTransferModelSchema>;
export type PlanningModeInput = (typeof planningModes)[number];
