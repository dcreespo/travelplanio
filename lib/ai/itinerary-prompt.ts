import type { ItineraryGenerationInput } from "@/lib/itinerary/schema";

type BuildItineraryPromptInput = ItineraryGenerationInput & {
  dayCount: number;
};

export const itineraryPromptVersion = "travelplanio-itinerary-v1";

export function buildItineraryPrompt({ destination, startDate, endDate, locale, dayCount }: BuildItineraryPromptInput) {
  const language = locale === "es" ? "Spanish" : "English";
  const dateInstruction = startDate && endDate ? `Use dates from ${startDate} through ${endDate}.` : "No dates were provided. Generate exactly one day and omit date fields.";

  return `Create a practical, route-aware travel itinerary for ${destination}.

Language: ${language}.
${dateInstruction}
Number of days: ${dayCount}.

Rules:
- Return structured data only matching the schema.
- Each day must contain exactly 6 activities.
- The exact daily structure is: 2 morning activities, 1 lunch meal, 2 afternoon activities, 1 dinner meal.
- Use real, specific places, restaurants, monuments, neighborhoods, museums, parks, or attractions.
- Order every day as a logical walking/transit route with minimal backtracking.
- Lunch should sit logically between morning and afternoon stops.
- Dinner should sit logically after the afternoon stops.
- Use short descriptions suitable for visual cards.
- Include approximate address and coordinates when you know them. If unsure, omit coordinates rather than inventing precise values.
- Use stable clientId values such as day-1-stop-1.
- Use zero-based sortOrder values within each day.
- activity type is "activity" for attractions and "meal" for lunch/dinner.
- timeSlot must be morning, lunch, afternoon, or dinner.
- Avoid generic entries like "explore downtown" unless tied to a specific place.`;
}
