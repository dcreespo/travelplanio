import { z } from "zod";

export const activityTypeSchema = z.enum(["activity", "meal"]);

export const timeSlotSchema = z.enum(["morning", "lunch", "afternoon", "dinner"]);

export const placeSchema = z.object({
  name: z.string().min(1),
  address: z.string().min(1).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  googlePlaceId: z.string().min(1).optional(),
});

export const generatedActivitySchema = z.object({
  clientId: z.string().min(1),
  type: activityTypeSchema,
  timeSlot: timeSlotSchema,
  title: z.string().min(1),
  description: z.string().min(1),
  category: z.string().min(1),
  estimatedDurationMinutes: z.number().int().positive().optional(),
  place: placeSchema,
  sortOrder: z.number().int().nonnegative(),
});

export const generatedDaySchema = z.object({
  dayNumber: z.number().int().positive(),
  date: z.string().date().optional(),
  title: z.string().min(1),
  summary: z.string().min(1),
  activities: z.array(generatedActivitySchema).length(6),
}).superRefine((day, context) => {
  const expectedSlots = ["morning", "morning", "lunch", "afternoon", "afternoon", "dinner"];

  expectedSlots.forEach((slot, index) => {
    if (day.activities[index]?.timeSlot !== slot) {
      context.addIssue({
        code: "custom",
        message: `Activity ${index + 1} must use the ${slot} time slot.`,
        path: ["activities", index, "timeSlot"],
      });
    }
  });
});

export const generatedItinerarySchema = z.object({
  title: z.string().min(1),
  destination: z.string().min(1),
  startDate: z.string().date().optional(),
  endDate: z.string().date().optional(),
  locale: z.literal("en"),
  days: z.array(generatedDaySchema).min(1),
});

export const persistedActivitySchema = generatedActivitySchema.extend({
  place: placeSchema.extend({
    providerPayload: z.record(z.string(), z.unknown()).optional(),
  }),
});

export const persistedDaySchema = generatedDaySchema.safeExtend({
  activities: z.array(persistedActivitySchema).length(6),
});

export const persistedItinerarySchema = generatedItinerarySchema.extend({
  days: z.array(persistedDaySchema).min(1),
});

export const itineraryGenerationInputSchema = z
  .object({
    destination: z.string().trim().min(2).max(120),
    destinationPlaceId: z.string().trim().min(1),
    destinationSessionToken: z.string().trim().optional().or(z.literal("")),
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
export type PersistedItinerary = z.infer<typeof persistedItinerarySchema>;
export type ItineraryGenerationInput = z.infer<typeof itineraryGenerationInputSchema>;
