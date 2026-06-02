import type { ItineraryGenerationInput } from "@/lib/itinerary/schema";

type BuildItineraryPromptInput = ItineraryGenerationInput & {
  dayCount: number;
};

export const itineraryPromptVersion = "travelplanio-itinerary-v3";

export function buildItineraryPrompt({
  destination,
  startDate,
  endDate,
  dayCount,
}: BuildItineraryPromptInput) {
  const language = "English";
  const dateInstruction =
    startDate && endDate
      ? `Use dates from ${startDate} through ${endDate}.`
      : "No dates were provided. Generate exactly one day and use null for date fields.";

  return `Create a practical, geographically coherent travel itinerary for ${destination}.

Language: ${language}.
${dateInstruction}
Number of days: ${dayCount}.

Rules:
- Return structured data only matching the schema.
- Include every schema key. Use null for nullable fields when the value is unknown or intentionally empty; do not omit keys.
- Each day must contain exactly 6 stops.
- The exact daily structure is: 2 morning activity stops, 1 lunch meal stop, 2 afternoon activity stops, 1 dinner meal stop.
- Use real, specific, visitable places such as restaurants, cafés, food halls, monuments, museums, parks, markets, viewpoints, squares, streets, venues, or attractions.
- Each stop must refer to one specific mappable place with an official public name searchable on Google Maps.
- Avoid broad neighborhoods as stops unless the placeQuery points to a specific square, market, viewpoint, street, or landmark inside that neighborhood.
- Include placeQuery for every stop in this format: "<official place name>, <city>, <country>".
- Do not include Google Place IDs, provider payloads, coordinates, phone numbers, websites, ratings, opening hours, or photo data.
- Include an approximate address or neighborhood hint only when useful. If unsure, use null rather than inventing details.
- Order every day as a geographically sensible walking/transit route with minimal obvious backtracking.
- Lunch should sit logically between morning and afternoon stops.
- Dinner should sit logically after the afternoon stops.
- Use short descriptions suitable for visual cards.
- Include estimatedDurationMinutes for every stop.
- Use realistic durations: 45-150 minutes for attractions, 60-90 minutes for lunch, 75-120 minutes for dinner, and 20-45 minutes only for short scenic/photo stops.
- Do not include clientId or sortOrder. The server derives all internal identifiers and ordering from the array position.
- activity type is "activity" for attractions and "meal" for lunch/dinner.
- timeSlot must be morning, lunch, afternoon, or dinner.
- Use category only as a fallback editorial label; use null when no useful category is available.
- Lunch and dinner must be specific restaurants, cafés, food halls, markets, or casual dining places likely to exist on Google Maps.
- Do not generate airport arrival, hotel check-in, lodging, luggage, transfer-only, arrival/departure, commute-only, taxi/rideshare, or generic "get settled" stops.
- Avoid generic entries like "explore downtown", "walk around the old town", "local café", or "shopping time" unless tied to one specific mappable place.`;
}
