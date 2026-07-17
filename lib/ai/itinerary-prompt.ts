import type { ItineraryGenerationInput } from "@/lib/itinerary/schema";
import type { GeographicScopeKind } from "@/lib/itinerary/geography";

type BuildItineraryPromptInput = ItineraryGenerationInput & {
  dayCount: number;
};

export const itineraryPromptVersion = "travelplanio-itinerary-v5";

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

export function buildMultiBaseItineraryPrompt({
  destination,
  startDate,
  endDate,
  dayCount,
  scopeKind,
  maxBaseCount,
  confirmedBases,
  contractCorrection,
}: BuildItineraryPromptInput & {
  scopeKind: Exclude<GeographicScopeKind, "unknown" | "city">;
  maxBaseCount: number;
  confirmedBases: Array<{ key: string; name: string }>;
  contractCorrection?: string;
}) {
  const dateInstruction = startDate && endDate ? `Use dates from ${startDate} through ${endDate}.` : "No dates were provided. Generate exactly one day and use null for date fields.";
  const routeInstruction = confirmedBases.length
    ? `Use exactly these bases in this order and repeat them unchanged in bases: ${JSON.stringify(confirmedBases)}. Do not add, remove, rename, or reorder them.`
    : `Choose between 1 and ${maxBaseCount} practical city bases inside ${destination}. Favor fewer bases and give each base enough time to be useful.`;
  const correctionInstruction = contractCorrection
    ? `A previous output was rejected for this reason: ${contractCorrection} Correct that issue and verify every day against the route rules before responding.`
    : "";

  return `Create a practical itinerary for the selected ${scopeKind} ${destination}.

Language: English.
${dateInstruction}
Number of days: ${dayCount}.
${routeInstruction}
${correctionInstruction}

Route rules:
- Return structured data only matching the schema and include every key.
- Every base needs a short stable key, a real city name, and a Google-searchable placeQuery.
- Assign every day to one baseKey and group days for the same base consecutively.
- The first day has transfer set to null and exactly 6 stops.
- When baseKey changes, include a start-of-day transfer and exactly 4 stops in this order: lunch meal, afternoon activity, afternoon activity, dinner meal.
- Days without a base change have transfer set to null and exactly 6 stops in this order: morning activity, morning activity, lunch meal, afternoon activity, afternoon activity, dinner meal.
- Transfer mode must be train, driving, flight, ferry, bus, or other. Duration and summary are approximate and must not claim live schedule or ticket information.

Place rules:
- Every stop must be a real, specific, visitable place inside that day's city base.
- Include placeQuery as "<official place name>, <base city>, <country>".
- Do not include Google Place IDs, coordinates, provider payloads, phone numbers, ratings, opening hours, or photo data.
- Order each day as a geographically sensible route with minimal obvious backtracking.
- Use realistic durations and short card-friendly descriptions.
- Lunch and dinner must be specific restaurants, cafes, food halls, markets, or casual dining places.
- Do not generate airports, lodging, luggage, transfer-only activities, check-in, arrival/departure chores, taxi/rideshare stops, or generic exploration entries.`;
}
