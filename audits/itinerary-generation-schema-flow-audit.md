# Itinerary Generation Schema and Flow Audit

Date: 2026-06-02

## Scope

This audit reviews the current Travelplanio itinerary generation path before further implementation work. It focuses on the split between AI-generated output, Google Places-resolved data, and persisted itinerary/domain data.

Inspected files:

- `lib/itinerary/schema.ts`
- `lib/ai/itinerary-prompt.ts`
- `lib/itinerary/actions.ts`
- `lib/places/google.ts`
- `lib/itinerary/ai-edit-schemas.ts`
- `lib/itinerary/ai-edit-actions.ts`
- `lib/ai/edit-prompts.ts`
- `lib/itinerary/mutations.ts`
- `lib/billing/plans.ts`
- `lib/billing/entitlements.ts`
- `lib/itinerary/dates.ts`

## Executive Summary

The current generation pipeline has the right broad direction: AI produces structured travel content, the server validates the selected destination, Google Places resolves activity candidates, and persistence happens only after validation and enrichment. Recent schema changes also move the initial generation schema closer to OpenAI structured-output compatibility by using required nullable fields instead of optional fields.

The biggest remaining issue is schema coupling. `persistedActivitySchema` and `persistedItinerarySchema` extend AI-facing schemas, so persisted/domain data inherits AI-only concepts such as `clientId`, `placeQuery`, fixed 6-stop days, and the AI stop contract. The database persistence path does not actually store several of those fields, which means the TypeScript/Zod "persisted" type is not a clean representation of persisted rows.

The second biggest issue is ownership of place metadata. The prompt says not to invent precise coordinates, but `generatedPlaceSchema` still allows the AI to return `latitude` and `longitude`, and `enrichItineraryPlaces` falls back to AI-supplied coordinates when Google returns null. That is a correctness risk: map-visible data should come from Google Places or be treated as unresolved.

## 1. Current Schema Findings

### Initial Generation Schemas

`lib/itinerary/schema.ts` currently defines:

```ts
export const generatedPlaceSchema = z.object({
  name: z.string().min(1),
  address: z.string().min(1).nullable(),
  latitude: z.number().min(-90).max(90).nullable(),
  longitude: z.number().min(-180).max(180).nullable(),
});
```

This is now OpenAI-compatible in shape because every property is required and nullable where needed. However, `latitude` and `longitude` are still AI-facing. That conflicts with the intended ownership boundary where Google Places should own coordinates.

`generatedActivitySchema` asks the model for:

- `clientId`
- `type`
- `timeSlot`
- `title`
- `description`
- `category`
- `estimatedDurationMinutes`
- `placeQuery`
- `place`
- `sortOrder`

Most of these are reasonable intake fields, but `clientId` and `sortOrder` are deterministic server-owned presentation/order fields. The server already overwrites `sortOrder` during normalization in `normalizeItinerary`, so requiring it from AI mostly creates avoidable schema failure surface.

### AI Edit Schemas

`lib/itinerary/ai-edit-schemas.ts` is partially aligned with the initial schema. It uses required nullable fields for `aiPlaceSchema` and `aiActivityCandidateSchema`, which is good for OpenAI structured outputs.

Preview schemas still contain optional fields such as:

- `placeResolutionMessage`
- preview `warning`
- preview `rationale`
- `startDate` / `endDate`
- activity detail adjustment patch fields

These preview schemas are not always passed directly to `generateObject`, so optional fields are less risky there. The direct AI output schemas inside `lib/itinerary/ai-edit-actions.ts` are the more important structured-output surface and have been moved toward nullable required fields.

## 2. Prompt/Schema Mismatches

### Initial Prompt

`lib/ai/itinerary-prompt.ts` now says:

- "Include every schema key."
- "Use null for nullable fields."
- "Do not invent Google Place IDs, provider payloads, precise coordinates..."
- "Use clientId exactly in this format..."
- "Use zero-based sortOrder values..."

The mismatch is that the schema still permits coordinates, while the prompt says not to invent them. Models may still return coordinates when they believe they know them. If coordinates are not AI-owned, they should be removed from the AI schema rather than discouraged only in prose.

### Date Handling

The prompt now tells the model to use null for date fields when no dates exist. `normalizeItinerary` overwrites dates from `startDate` when present and sets null when absent. This is consistent enough, though day `date` should arguably be server-owned and not AI-facing.

### Sort Order and Client ID

The prompt requires exact `clientId` and `sortOrder`, but `normalizeItinerary` overwrites `sortOrder`. Client IDs are not persisted in `createItineraryForUser`. These fields are useful during model output debugging, but they are not true durable domain fields.

## 3. AI-Owned vs Google/Server-Owned Field Issues

### AI Should Own

The current schemas correctly ask AI for:

- trip title
- day title
- day summary
- activity title
- activity description
- fallback/editorial category
- duration estimate
- place name
- place query
- rough address/neighborhood hint

### Google/Server Should Own

The current pipeline mostly keeps these server-owned:

- `googlePlaceId`
- `providerPayload`
- photos
- ratings
- opening hours
- phone
- website

But coordinates are not cleanly server-owned. AI can produce `latitude`/`longitude`, and `enrichItineraryPlaces` can preserve them when Google resolution does not return coordinates:

```ts
latitude: place.latitude ?? activity.place.latitude,
longitude: place.longitude ?? activity.place.longitude,
```

If map accuracy matters, AI coordinates should not be persisted as mapped coordinates. Missing Google coordinates should keep the activity unmapped or fail a post-enrichment validation threshold.

## 4. OpenAI Structured Output Compatibility Issues

The initial schema is currently much closer to OpenAI-compatible because nullable fields are required. The previous error:

```text
required is required to be supplied and to be an array including every key in properties
```

was caused by optional fields inside nested objects. The current `generatedPlaceSchema`, `generatedActivitySchema`, and `generatedDaySchema` avoid optional model-facing fields.

Remaining compatibility risks:

- `placeSchema.googlePlaceId` remains optional, but `placeSchema` is not directly used by `generatedItinerarySchema`.
- Some AI edit output schemas are local to `ai-edit-actions.ts`; these should remain required-nullable if used with `generateObject`.
- Any future schema passed to OpenAI structured outputs should avoid `.optional()` inside object properties. Prefer required nullable fields and prompt instructions to return null.

## 5. Generated vs Persisted Schema Coupling Issues

This is the highest structural concern.

`persistedActivitySchema` extends `generatedActivitySchema`, and `persistedDaySchema` extends `generatedDaySchema`:

```ts
export const persistedActivitySchema = generatedActivitySchema.safeExtend(...)
export const persistedDaySchema = generatedDaySchema.safeExtend(...)
```

This means the persisted type inherits:

- `clientId`
- `placeQuery`
- exact generated 6-stop structure
- generated stop validation rules
- generated place shape

But `createItineraryForUser` does not insert `clientId` or `placeQuery` into `activities`. The DB row shape is separate:

- `activity_type`
- `time_slot`
- `title`
- `description`
- `category`
- `place_name`
- `address`
- `latitude`
- `longitude`
- `google_place_id`
- `provider_payload`
- `estimated_duration_minutes`
- `sort_order`

Recommendation: split into three layers:

1. `generated*Schema`: model intake only.
2. `resolved*Schema`: after Google Places enrichment, with explicit resolution status.
3. `persisted*Schema` or DB row types: actual persistence/domain shape, without AI-only fields.

Likely affected files:

- `lib/itinerary/schema.ts`
- `lib/itinerary/actions.ts`
- `lib/places/google.ts`
- `lib/itinerary/ai-edit-schemas.ts`
- `lib/itinerary/ai-edit-actions.ts`
- `lib/itinerary/mutations.ts`
- components consuming itinerary view models if shared types are adjusted

## 6. Coordinates and Google-Owned Fields

Current behavior:

- AI can return coordinates.
- Prompt tells AI not to invent precise coordinates.
- Google enrichment attempts to resolve every generated activity.
- If Google returns a place with coordinates, those replace AI values.
- If Google returns no confident place, unresolved activities can be returned with no `googlePlaceId` or `providerPayload`.
- If Google returns a place but lacks a coordinate, AI coordinate fallback can survive.

Recommendation:

- Remove `latitude` and `longitude` from `generatedPlaceSchema`.
- Keep `addressHint` or `areaHint` as an AI-owned nullable string.
- Add `resolvedPlaceSchema` with coordinates only after Google validation.
- Never persist AI-supplied coordinates as map coordinates.

## 7. PlaceQuery and Mappability

Strengths:

- Every generated activity requires `placeQuery`.
- Prompt requires `"<official place name>, <city>, <country>"`.
- `findItineraryGooglePlace` ranks up to 5 Google Text Search candidates.
- Disallowed Google place types include airports, lodging/hotels, transit stations, routes, street addresses, and parking.

Risks:

- The regex ban for plain `hotel` can block legitimate POIs such as "Hotel de Ville" or hotel restaurants.
- The prompt bans generic entries, but schema validation only catches the regex patterns. It does not explicitly block "explore downtown", "walk around old town", "shopping time", or broad neighborhood names.
- `scoreGeneratedPlaceCandidate` uses a low similarity threshold of `0.22`. This can accept weak matches if Google returns a plausible place.

Recommendations:

- Replace the broad `\bhotel\b` text ban with more contextual patterns such as `hotel check-in`, `check into`, `lodging`, `accommodation`, and `your hotel`.
- Add explicit generic-stop patterns for "explore downtown", "old town walk", "free time", "shopping time", "wander", and "stroll around" unless accompanied by a specific place query.
- Consider requiring `placeQuery` to contain at least two comma-separated parts.
- Add a post-enrichment city/destination proximity check for generated activities similar to manual activity validation.

## 8. Stop Count and Structure Validation

Current enforcement:

- Schema requires exactly 6 activities per generated day.
- `superRefine` enforces exact slot order:
  - morning
  - morning
  - lunch
  - afternoon
  - afternoon
  - dinner
- `superRefine` enforces exact type order:
  - activity
  - activity
  - meal
  - activity
  - activity
  - meal
- Prompt repeats the same structure.
- `normalizeItinerary` overwrites `sortOrder` from array index.

Gaps:

- `sortOrder` is not validated to equal the array index before normalization.
- `clientId` format is prompted but not validated.
- `generatedItinerarySchema.days` only has `.min(1)`. The server separately checks `result.object.days.length !== dayCount`, which is acceptable.
- `normalizeItinerary` slices days: `itinerary.days.slice(0, dayCount)`. This is defensive but can hide extra-day model behavior if the earlier explicit length check is ever removed or bypassed.

Recommendation:

- Remove `sortOrder` and `clientId` from AI intake, or validate them explicitly if they remain.
- Keep exact 6 stops for MVP if the product wants predictable cards/costs.
- Later, consider allowing 7-8 AI candidates and selecting the best valid 6 server-side, but that adds more evaluation complexity.

## 9. Text Length and Duration Validation

Current initial generation text length constraints are weak:

- `title`: no max
- day `title`: no max
- day `summary`: no max
- activity `title`: no max
- activity `description`: no max
- `place.name`: no max
- `address`: no max
- `category`: no max
- `placeQuery`: max 240

AI edit schemas have stronger max lengths, so initial generation should be aligned with them.

Recommended max lengths:

- trip title: 160
- day title: 180
- day summary: 900
- activity title: 180
- activity description: 700
- place name: 180
- address/hint: 240
- category: 80
- placeQuery: 240

Duration:

- Current `estimatedDurationMinutes` is positive and max 720.
- 720 minutes is too high for a single itinerary stop.

Recommended bounds:

- global max: 240 minutes for generated itinerary stops
- attractions: 30-180
- short scenic/photo stops: 20-60
- lunch: 45-120
- dinner: 60-150

Since Zod refinements can inspect `type` and `timeSlot`, duration validation can be slot-aware.

## 10. Normalization and Persistence

`normalizeItinerary` currently:

- adds verified destination
- adds locale
- overwrites day numbers
- overwrites date from server date range
- overwrites activity sort order
- slices days to requested day count

Good defensive behavior:

- server-owned destination/date/locale
- sort order based on array position
- day number based on array position

Risky behavior:

- slicing extra days can hide model over-generation if the explicit length check changes
- persisted type still includes generated fields that DB does not persist

Persistence risks in `createItineraryForUser`:

- itinerary is inserted before days/activities; a later day/activity/photo failure can leave partial data.
- photo metadata upsert runs inline and can fail generation after core trip rows are created.
- there is no transaction around itinerary/day/activity insertion.

Recommendations:

- Keep server-owned normalization for destination/date/locale/sort order.
- Do not silently accept extra days/stops; keep explicit validation.
- Move photo metadata failures to best-effort logging or post-create backfill so missing photos do not fail a valid trip.
- Use a database RPC or transaction-like server flow for itinerary/day/activity insertion, or add cleanup on failure.

## 11. Google Places Enrichment and Mappability Risks

Strengths:

- Uses Places API New through `lib/google/gateway.ts`.
- Generated activities are resolved via `findItineraryGooglePlace`.
- Candidate scoring rejects invalid Google place types and missing coordinates.
- If no activity gets coordinates, generation fails.

Risks:

- Only `enrichedCount === 0` fails the trip. A 6-stop day with 1 mapped stop and 5 unresolved stops can persist.
- No duplicate Google Place ID check is enforced after enrichment.
- No generated-activity destination proximity check is applied after resolution.
- Missing photo should not fail the trip, but current inline photo upsert can still throw if the photo route/provider fails unexpectedly.
- Wrong-city places can persist if Text Search returns a high-scoring name match outside the destination.

Recommendations:

- Add post-enrichment validation:
  - fail if fewer than a threshold of stops resolve, e.g. at least 4 of 6 per day or all meal stops
  - fail if resolved coordinates are too far from destination
  - warn or reject duplicate Google Place IDs within a day
  - keep missing photos as non-fatal
- Add structured resolution status per activity: `resolved`, `unmapped_text_only`, `rejected_wrong_city`, `rejected_invalid_type`.

## 12. Itinerary Creation Action Risks

Current model selection:

```ts
const model = process.env.AI_GATEWAY_MODEL ?? "google/gemini-2.5-flash-lite";
```

This is env-driven, which is flexible. If using OpenAI models through Gateway, the AI-facing schemas must remain OpenAI-compatible.

Current error handling:

- raw `error.message` is returned to the user
- failed generation status records `validation_error`
- no detailed `NoObjectGeneratedError` cause/text logging is captured

Recommendations:

- Return a user-safe generic message for schema failures.
- Log sanitized server details for `NoObjectGeneratedError`, including validation path/cause and model, without logging full private prompts by default.
- Record usage only after successful persistence. This is already the current initial generation behavior.
- Keep blank itinerary creation separate from AI usage. This is already true.

Partial write risk:

- The server inserts itinerary first, then days, activities, and photos.
- A failure after itinerary insertion can leave partial data.

Recommendation:

- Use a Supabase RPC transaction for full itinerary creation or cleanup partial rows in the catch block when `itineraryId` has been created.

## 13. Limits and Billing Interactions

Current limits from `lib/billing/plans.ts`:

- Free: 5 trips, 3 days/trip, 1 AI trip/month, 3 AI edits/month
- Trip Pass: 21 days/trip, 5 AI trip generations for the trip, 50 AI edits for the trip
- Pro: 20 premium trips, 21 days/trip, 10 AI trips/month, 100 AI edits/month
- All plans: 12 activities/day

Current behavior:

- Initial AI generation checks `canGenerateAiTrip`.
- Blank itinerary checks trip creation limits but does not record AI usage.
- `classifyAiEditUsage("regenerate_trip")` returns `ai_trip_generation`.
- Other AI edit actions count as `ai_edit`.

This is aligned with the stated plan model.

Potential issue:

- `getItineraryDayCount` defaults to max 7, while product limits allow 21 for premium. Full-trip regeneration passes current/original counts through this helper in AI edit actions. Confirm whether the default max is intentionally overridden where premium 21-day regeneration is expected.

## 14. Destination Rules

Current destination validation:

- user must select a Google Places destination suggestion
- `getGooglePlaceDestination` fetches `id`, `displayName`, and `formattedAddress`
- fallback refresh uses text search if Place ID is stale

Risks:

- The field mask does not request `types`, so the server cannot verify that the selected destination is a city/locality rather than a country, region, hotel, attraction, or other POI.
- Trip Pass destination locking is a billing/product invariant, but schema/action support should ensure destination cannot mutate on an unlocked itinerary. Initial creation is not the mutation point, but full-trip regeneration should preserve destination.

Recommendation:

- Validate destination Place Details with `types` and allow only locality-like types for generation.
- Keep generated itinerary destination server-owned and never AI-owned.
- For Trip Pass trips, prevent destination changes in any future trip-level edit surface.

## Recommended Changes by Priority

### Must Fix Before Launch

1. Split generated, resolved, and persisted schemas.
   - Do not let persisted schemas extend AI-generated schemas.
   - Remove AI-only fields from persisted/domain schemas.

2. Remove coordinates from AI-facing generated place schemas.
   - Keep Google Places as the only source of map coordinates.
   - Do not persist AI coordinates as fallback map coordinates.

3. Add max lengths to initial generation schema.
   - Align with AI edit schema max lengths.
   - Protect mobile card layouts and database quality.

4. Add post-enrichment validation.
   - Minimum resolved stops per day.
   - Destination proximity for generated activities.
   - Duplicate Google Place ID checks.

5. Make persistence atomic or cleanup-safe.
   - Avoid partial itinerary/day/activity records when later inserts or photo upserts fail.

6. Validate destination type.
   - Request `types` for selected destination details.
   - Reject non-city/locality destinations.

### Should Fix Soon

1. Remove `clientId` and `sortOrder` from AI intake or validate them explicitly.
2. Make photo metadata upsert best-effort after core persistence.
3. Improve schema failure logging with sanitized `NoObjectGeneratedError` details.
4. Tune banned logistics patterns to avoid false positives like "Hotel de Ville".
5. Add slot-aware duration validation.

### Nice To Improve Later

1. Allow extra AI candidates and select the best valid 6 server-side.
2. Store place-resolution diagnostics for failed generation/evals.
3. Add offline eval fixtures for major destinations and edge cases.
4. Add admin/debug visibility into generation failure categories.

## Files Likely To Change

- `lib/itinerary/schema.ts`
- `lib/ai/itinerary-prompt.ts`
- `lib/itinerary/actions.ts`
- `lib/places/google.ts`
- `lib/itinerary/ai-edit-schemas.ts`
- `lib/itinerary/ai-edit-actions.ts`
- `lib/ai/edit-prompts.ts`
- `lib/itinerary/mutations.ts`
- `lib/places/photo-metadata.ts`
- `components/itinerary/types.ts`
- `components/itinerary/v0-itinerary-shell.tsx`
- Supabase migration or RPC files if atomic persistence is implemented
- Tests/evals under the project's chosen test structure

## Migration Impact

No database migration is required just to split AI/generated/resolved/persisted TypeScript schemas.

Possible migrations/RPC work:

- Add a Postgres RPC for atomic itinerary creation.
- Add columns for generation/place-resolution diagnostics if desired.
- Add persisted place-resolution status if unresolved mapped state needs first-class UI support.

Removing AI-owned coordinates from intake does not require DB changes because coordinates are already stored in existing `activities.latitude` and `activities.longitude` columns; only the source of those values changes.

## Testing and Eval Plan

### Unit/Schema Tests

- OpenAI-compatible JSON schema generation for initial itinerary output.
- Valid 1-day, 6-stop generated itinerary parses.
- Missing nullable fields fails schema generation/eval if omitted.
- Null address/category/coordinates parse correctly.
- Wrong slot order fails.
- Wrong type order fails.
- Logistics text fails.
- Excessively long titles/descriptions fail after max lengths are added.
- Duration outside slot-specific range fails after duration refinements are added.

### Integration Tests

- Create AI itinerary with no dates -> exactly 1 day.
- Create AI itinerary with 3 dates -> exactly 3 days.
- AI response with extra day is rejected.
- AI response with unresolved majority of places is rejected after post-enrichment validation.
- AI response with missing photos still succeeds.
- Partial insert failure does not leave orphan itinerary rows after transaction/cleanup work.

### Google Places Tests

- Generated activity resolves to same-city POI.
- Wrong-city candidate is rejected.
- Airport/lodging/transit types are rejected.
- Duplicate Google Place IDs in one day are handled.
- Destination selection rejects non-city place types after destination type validation is added.

### Billing Tests

- Free AI trip generation respects monthly limit.
- Blank itinerary does not record AI usage.
- Full-trip regeneration records `ai_trip_generation`.
- Scoped AI edits record `ai_edit`.
- Trip Pass usage is scoped to the unlocked itinerary.

## Open Questions

1. Should initial generated trips require all 6 stops per day to resolve to Google Places, or is a threshold acceptable?
2. Should unresolved stops be visible/editable, or should generation fail and ask the user to retry?
3. Should AI intake include any address hint, or should `placeQuery` plus `place.name` be the only place-search inputs?
4. Should generated coordinates be entirely forbidden, or kept only as non-persisted debugging hints?
5. Should `clientId` remain for frontend preview identity, or should the server generate stable temporary IDs?
6. Should exact 6-stop generation remain strict, or should AI return extra candidates for server selection?
7. What minimum confidence/distance threshold should count as "same destination" for large metro areas?
8. Should photo metadata failures be logged only, or should they create retry jobs?
9. Should the app expose a user-friendly "AI response was invalid, retry" message instead of raw provider/schema errors?
10. Should destination Place Details move from Pro SKU to a lower field mask plus type validation, or is `displayName` worth the current SKU?

