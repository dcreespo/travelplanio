import type { ItineraryActivity, ItineraryDay, ItineraryViewModel } from "@/components/itinerary/types";
import type { AiEditAction } from "@/lib/itinerary/ai-edit-schemas";

export const aiEditPromptVersions: Record<AiEditAction, string> = {
  regenerate_trip: "travelplanio-trip-regenerate-v3",
  generate_title_suggestions: "travelplanio-title-suggestions-v2",
  generate_day_title_description_suggestions: "travelplanio-day-title-description-v2",
  regenerate_day: "travelplanio-day-regenerate-v3",
  relax_day: "travelplanio-day-pace-v3",
  pack_day: "travelplanio-day-pace-v3",
  reduce_walking: "travelplanio-day-pace-v3",
  replace_activity: "travelplanio-activity-replacement-v3",
  nearby_activity_alternative: "travelplanio-activity-replacement-v3",
  shorten_activity: "travelplanio-activity-details-v1",
  make_activity_immersive: "travelplanio-activity-details-v1",
};

function compactActivity(activity: ItineraryActivity) {
  return {
    id: activity.id,
    type: activity.activity_type,
    timeSlot: activity.time_slot,
    title: activity.title,
    description: activity.description,
    category: activity.category,
    notes: activity.notes,
    placeName: activity.place_name,
    address: activity.address,
    latitude: activity.latitude,
    longitude: activity.longitude,
    googlePlaceId: activity.google_place_id,
    estimatedDurationMinutes: activity.estimated_duration_minutes,
    sortOrder: activity.sort_order,
  };
}

function compactDay(day: ItineraryDay) {
  return {
    id: day.id,
    dayNumber: day.day_number,
    date: day.date,
    title: day.title,
    summary: day.summary,
    activities: day.activities.map(compactActivity),
  };
}

function compactTrip(itinerary: ItineraryViewModel) {
  return {
    id: itinerary.id,
    title: itinerary.title,
    destination: itinerary.destination,
    startDate: itinerary.start_date,
    endDate: itinerary.end_date,
    days: itinerary.days.map(compactDay),
  };
}

const structuredRules = `Return structured JSON only matching the requested schema.
Include every schema key. Use null for nullable fields when the value is unknown or intentionally empty; do not omit keys.
Use English.
Use real, specific, visitable places.
Every stop must be one mappable place with an official public name searchable on Google Maps.
Do not propose airports, hotel check-in, lodging, luggage, transfer-only, arrival/departure, commute-only, taxi/rideshare, or generic "get settled" stops.
Do not include coordinates.
Every activity needs a placeQuery that can be searched in Google Places.
Do not include Google Place IDs. The server resolves all provider identifiers from Google Places.
Include estimatedDurationMinutes for every activity.
Use category only as a fallback editorial label; use null when no useful category is available.
Use zero-based sortOrder values within the output day only when the schema asks for sortOrder.
activity type is "activity" for attractions and "meal" for lunch or dinner.
timeSlot must be morning, lunch, afternoon, or dinner.`;

export function buildTripRegenerationPrompt(itinerary: ItineraryViewModel, dayCount: number) {
  return `Regenerate this Travelplanio itinerary as a complete replacement preview.

${structuredRules}

Hard constraints:
- Preserve destination: ${itinerary.destination}
- Preserve date range: ${itinerary.start_date ?? "flexible"} through ${itinerary.end_date ?? "flexible"}
- Generate exactly ${dayCount} day(s).
- Each day must contain exactly 6 stops in this order: 2 morning activities, 1 lunch meal, 2 afternoon activities, 1 dinner meal.
- Keep the route practical and minimize backtracking.

Current itinerary context:
${JSON.stringify(compactTrip(itinerary))}`;
}

export function buildTitleSuggestionsPrompt(itinerary: ItineraryViewModel) {
  return `Generate concise alternative trip titles for this Travelplanio itinerary.

Return exactly 3 suggestions. Do not change itinerary content.
Titles should be specific to the destination, dates, day themes, and activity mix.
Return rationale as one short sentence or null. Do not include rationale in the title text.

Current itinerary context:
${JSON.stringify(compactTrip(itinerary))}`;
}

export function buildDayTitleDescriptionSuggestionsPrompt(itinerary: ItineraryViewModel, day: ItineraryDay) {
  const dayIndex = itinerary.days.findIndex((candidate) => candidate.id === day.id);
  const neighboringDays = {
    previous: dayIndex > 0 ? { dayNumber: itinerary.days[dayIndex - 1].day_number, title: itinerary.days[dayIndex - 1].title, summary: itinerary.days[dayIndex - 1].summary } : null,
    next: dayIndex >= 0 && dayIndex < itinerary.days.length - 1 ? { dayNumber: itinerary.days[dayIndex + 1].day_number, title: itinerary.days[dayIndex + 1].title, summary: itinerary.days[dayIndex + 1].summary } : null,
  };

  return `Generate alternative day titles and descriptions for one selected Travelplanio itinerary day.

Return exactly 3 suggestions. Do not change itinerary content.
Titles and descriptions should be specific to the destination, selected day date, activity mix, and neighboring-day context.
Return rationale as one short sentence or null. Do not include rationale in the title or summary text.

Hard constraints:
- Preserve trip destination: ${itinerary.destination}
- Apply only to Day ${day.day_number}.
- Do not change the date, activities, activity order, mapped place data, coordinates, Google Place IDs, photos, or other days.
- If the selected day has no activities, use the destination, day number, date, current title, current summary, and neighboring-day context to suggest useful draft copy.

Trip context:
${JSON.stringify({ id: itinerary.id, title: itinerary.title, destination: itinerary.destination, startDate: itinerary.start_date, endDate: itinerary.end_date, dayCount: itinerary.days.length })}

Neighboring days:
${JSON.stringify(neighboringDays)}

Selected day:
${JSON.stringify(compactDay(day))}`;
}

export function buildDayRegenerationPrompt(itinerary: ItineraryViewModel, day: ItineraryDay, action: Extract<AiEditAction, "regenerate_day" | "relax_day" | "pack_day" | "reduce_walking">, targetStopCount: number) {
  const actionInstruction: Record<typeof action, string> = {
    regenerate_day: "Create a fresh replacement for the selected day while preserving trip-level context.",
    relax_day: "Make the selected day more relaxed with the target stop count, keep the route coherent, and avoid overpacking.",
    pack_day: "Make the selected day more packed with the target stop count while keeping route order practical.",
    reduce_walking: "Reduce walking where feasible. Prefer reordering or nearby alternatives before replacing anchor stops. If coordinates are missing, make a best-effort route-aware suggestion and explain the limitation in the rationale.",
  };

  return `Create a selected-day AI edit preview for a Travelplanio itinerary.

${structuredRules}

Action: ${action}
Instruction: ${actionInstruction[action]}

Hard constraints:
- Preserve trip destination: ${itinerary.destination}
- Apply only to Day ${day.day_number}.
- Preserve the selected day date unless a same-trip date correction is clearly required.
- Do not change other days.
- Return exactly ${targetStopCount} activities.
- Preserve lunch and dinner when the target stop count allows meal structure.
- Do not stack all extra packed-day stops in one time slot.

Trip context:
${JSON.stringify({ ...compactTrip(itinerary), days: itinerary.days.map((candidate) => ({ id: candidate.id, dayNumber: candidate.day_number, title: candidate.title, summary: candidate.summary })) })}

Selected day:
${JSON.stringify(compactDay(day))}`;
}

export function buildActivityReplacementPrompt(itinerary: ItineraryViewModel, day: ItineraryDay, activity: ItineraryActivity, action: Extract<AiEditAction, "replace_activity" | "nearby_activity_alternative">) {
  const ordered = [...day.activities].sort((a, b) => a.sort_order - b.sort_order);
  const index = ordered.findIndex((candidate) => candidate.id === activity.id);
  const nearby = {
    previous: index > 0 ? compactActivity(ordered[index - 1]) : null,
    next: index >= 0 && index < ordered.length - 1 ? compactActivity(ordered[index + 1]) : null,
  };

  return `Propose replacement candidates for one Travelplanio itinerary stop.

${structuredRules}

Action: ${action}
${action === "nearby_activity_alternative" ? "Prefer alternatives near the current stop and compatible with nearby route stops." : "Propose high-quality alternatives that fit the same day, time slot, and trip theme."}

Hard constraints:
- Apply only to the selected activity.
- Keep the same day membership.
- Preserve the selected activity type and time slot unless the selected activity is a meal and a better meal candidate requires lunch/dinner alignment.
- Return exactly 3 candidates.
- Return rationale as one short sentence or null.

Trip context:
${JSON.stringify({ id: itinerary.id, destination: itinerary.destination, startDate: itinerary.start_date, endDate: itinerary.end_date })}

Selected day:
${JSON.stringify(compactDay(day))}

Selected activity:
${JSON.stringify(compactActivity(activity))}

Nearby route context:
${JSON.stringify(nearby)}`;
}

export function buildActivityDetailPrompt(itinerary: ItineraryViewModel, day: ItineraryDay, activity: ItineraryActivity, action: Extract<AiEditAction, "shorten_activity" | "make_activity_immersive">) {
  return `Create a non-place detail adjustment for one Travelplanio itinerary stop.

Return structured JSON only. Do not change mapped place data.
Include every schema key. Use null for nullable fields when the value is unknown or intentionally unchanged; do not omit keys.

Action: ${action}
${action === "shorten_activity" ? "Make this stop shorter and easier to fit into the route." : "Make this stop more immersive with richer visit guidance."}

Hard constraints:
- placeChange must be false.
- Do not change title, placeName, address, coordinates, googlePlaceId, or provider data.
- You may update description, notes, category, and estimatedDurationMinutes only.
- Keep the result practical and concise.

Trip context:
${JSON.stringify({ id: itinerary.id, destination: itinerary.destination, startDate: itinerary.start_date, endDate: itinerary.end_date })}

Selected day:
${JSON.stringify(compactDay(day))}

Selected activity:
${JSON.stringify(compactActivity(activity))}`;
}
