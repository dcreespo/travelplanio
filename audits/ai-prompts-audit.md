# AI Prompts Audit

Date: 2026-06-01

## Scope

This audit covers the current Travelplanio AI prompt and schema surface:

- Initial itinerary generation prompt and schema.
- AI edit prompts for trip regeneration, title suggestions, day title/description suggestions, day regeneration, pace changes, activity replacement, nearby alternatives, and activity detail adjustments.
- The fields returned by AI, how they are validated, what is persisted, and what the itinerary UI displays.

This is a static code audit. No live AI generations were executed, so "expected results" below means the results implied by prompts, Zod schemas, server normalization, Google Places enrichment, and UI usage.

## Sources Reviewed

- `lib/ai/itinerary-prompt.ts`
- `lib/ai/edit-prompts.ts`
- `lib/itinerary/schema.ts`
- `lib/itinerary/ai-edit-schemas.ts`
- `lib/itinerary/actions.ts`
- `lib/itinerary/ai-edit-actions.ts`
- `lib/places/google.ts`
- `lib/places/photo-metadata.ts`
- `components/itinerary/v0-itinerary-shell.tsx`
- `components/itinerary/types.ts`
- `specs/itinerary-planning.md`
- `specs/application-architecture.md`
- `specs/accounts-data-sharing.md`

## Executive Assessment

The prompts are directionally correct for the current product: they ask for structured JSON, single-destination itineraries, real places, English output, route-aware ordering, and the expected morning/lunch/afternoon/dinner shape.

The biggest issue is not that prompts are wildly wrong. The issue is drift between prompts, schemas, and post-processing:

- The AI is asked to return several fields that the server overwrites immediately.
- Initial generation can still accept AI-supplied `googlePlaceId`, while edit prompts explicitly forbid guessed IDs.
- Duration fields are optional even though the current UI uses durations to calculate trip/day totals.
- The initial/trip-regeneration schema requires exactly 6 activities per day, but edit schemas allow 1-12 activities. That is aligned with the MVP in broad strokes, but the regeneration prompt says "usually" 6 while the schema enforces exactly 6.
- Several preview flows use variable counts such as 3-6 suggestions, 2-4 candidates, or 1-12 activities. This makes the UI less predictable and makes Google Places resolution cost harder to estimate.
- Rationale text is useful for explainability, but it is currently rendered like normal card body copy. In title/day suggestion and activity replacement previews, this can look like accidental extra itinerary content rather than a labeled reason.
- There are no prompt fixtures, eval snapshots, or automated contract tests for generated outputs. The repo currently has `lint` and `build` scripts, but no test script.

## Current Prompt Inventory

| Flow | Prompt | Schema | Output persistence/use |
|---|---|---|---|
| Initial itinerary generation | `buildItineraryPrompt` | `generatedItinerarySchema` | Saves itinerary, days, activities after server normalization and Google Places enrichment. |
| Full trip regeneration | `buildTripRegenerationPrompt` | `generatedItinerarySchema`, then converted to `tripReplacementPreviewSchema` | Preview replaces all days/activities when applied. |
| Trip title suggestions | `buildTitleSuggestionsPrompt` | local `titleAiOutputSchema`, then `titleSuggestionsPreviewSchema` | Preview lets user choose one title. |
| Day title/description suggestions | `buildDayTitleDescriptionSuggestionsPrompt` | local `dayTitleDescriptionAiOutputSchema`, then `dayTitleDescriptionSuggestionsPreviewSchema` | Preview updates selected day title/summary only. |
| Day regeneration / relax / pack / reduce walking | `buildDayRegenerationPrompt` | local `dayAiOutputSchema` using `aiEditableDaySchema`, then `dayReplacementPreviewSchema` | Preview replaces selected day activities. |
| Activity replacement / nearby alternative | `buildActivityReplacementPrompt` | local `activityReplacementAiOutputSchema`, then `activityReplacementPreviewSchema` | Preview candidates are resolved through Google Places before apply. |
| Activity detail adjustment | `buildActivityDetailPrompt` | local `activityDetailAiOutputSchema`, then `activityDetailAdjustmentPreviewSchema` | Preview updates description, notes, category, and/or duration only. |

## Expected Results Versus Current Contracts

### Initial itinerary generation

Expected product result:

- One destination.
- One day if no complete date range is provided.
- One day per date in the selected range.
- Exactly 6 generated stops per day: 2 morning activities, lunch, 2 afternoon activities, dinner.
- Real, specific places that can be enriched into Google Place-backed stops.
- Short card-ready descriptions, categories, coordinates when available, and usable durations.

Current contract:

- Good: schema enforces English locale, non-empty title/destination/day titles/summaries/descriptions/categories, at least one day, and exactly 6 activities per day.
- Good: schema enforces time slot order by index.
- Good: server validates destination with Google Places before prompting and uses the verified destination label in the prompt.
- Good: server normalizes day numbers, dates, and sort orders after AI output.
- Good: server enriches every generated activity via Google Places Text Search before persistence.
- Weak: schema does not enforce that lunch/dinner stops have `type: "meal"` and other stops have `type: "activity"`.
- Weak: `estimatedDurationMinutes` is optional, but trip/day totals depend on it. Missing durations make total time undercounted and show "Flexible duration".
- Weak: initial prompt asks for address/coordinates but does not explicitly forbid guessed Google Place IDs.
- Weak: AI returns top-level `destination`, `startDate`, `endDate`, and `locale`, but persistence uses the verified destination and submitted dates instead.

### AI edit flows

Expected product result:

- AI edit previews are structured, bounded, and applied only after explicit user confirmation.
- Place-changing edits produce candidates that are resolved through Google Places before persistence.
- Non-place edits do not mutate mapped place fields.
- Day and trip regeneration preserve destination and date constraints.

Current contract:

- Good: edit prompts are more mature than the initial generation prompt around place IDs. They explicitly say not to guess Google Place IDs.
- Good: candidate resolution ignores AI-supplied Place IDs unless they already exist in the current itinerary context, then falls back to text search.
- Good: resolved candidates include `placeStatus` and `placeResolutionMessage`, and the preview UI displays resolution warnings.
- Good: detail adjustments require `placeChange: false` and server rejects any response that sets `placeChange` true.
- Weak: full-trip regeneration uses the strict initial generation schema but the prompt says each day should "usually" contain 6 stops. The schema allows no exception.
- Weak: day regeneration allows 1-12 activities, but the prompt does not define an expected meal/time-slot pattern for shorter or longer days. A packed day could return many afternoon activities and no dinner while still passing schema.
- Weak: `needs_place_selection` exists in `placeResolutionStatusSchema` but the resolver currently only emits `resolved` or `unmapped_text_only`.
- Weak: replacement prompts allow changing meal/activity type and time slot "unless clearly required", but the apply path forces replacement into the original `sort_order` only. It does not preserve original time slot if the model changes it.

## Field Usefulness Review

### Initial generation schema

| Field | Current status | Assessment |
|---|---|---|
| `title` | Persisted to `itineraries.title`. | Needed. |
| `destination` | Required from AI but ignored; server persists verified Google destination. | Wasted and can be removed from AI output schema. |
| `startDate`, `endDate` | Required/optional from AI but overwritten from form input. | Wasted in AI output; keep in server-side persisted shape only. |
| `locale` | Required as literal `en`, but server persists `"en"` directly. | Wasted in AI output; creates one more validation failure point. |
| `days[].dayNumber` | Required but normalized by server. | Mostly wasted in initial generation and trip regeneration. |
| `days[].date` | Optional but normalized by server from submitted start date. | Mostly wasted. |
| `days[].title`, `days[].summary` | Persisted and displayed. | Needed. |
| `activities[].clientId` | Required but not persisted in initial generation. Used later only when the same schema powers trip regeneration previews. | Wasted for initial generation; useful only for preview candidate IDs. Split schemas would clarify this. |
| `activities[].type` | Persisted as `activity_type`. | Needed, but schema should enforce meal/activity relationship to slot. |
| `activities[].timeSlot` | Persisted and used for map point metadata; schema enforces ordered slots. | Needed. |
| `activities[].title` | Persisted and displayed. | Needed. |
| `activities[].description` | Persisted and displayed. | Needed. |
| `activities[].category` | For initial AI generation, AI supplies it and the app persists it. For manual/POI-added stops, server code derives it from Google place types. The UI can also render Google provider-type chips from `provider_payload`. | Ownership is mixed. Decide whether category is editorial AI copy or provider-derived Google metadata; avoid displaying both as equivalent chips. |
| `activities[].estimatedDurationMinutes` | Persisted and used in trip/day totals and cards. | Should be required for AI-generated stops. |
| `activities[].place.name` | Used to build Google Places resolution query and persisted/enriched. | Needed. |
| `activities[].place.address` | Used in Google Places resolution query and displayed if enrichment does not improve it. | Useful. |
| `activities[].place.latitude`, `longitude` | May be overwritten by Google enrichment; used as fallback if enrichment misses. | Useful but prompt should frame as approximate fallback, not authoritative. |
| `activities[].place.googlePlaceId` | Persisted if enrichment fails to overwrite it. | Risky for initial generation; should be disallowed or stripped unless validated. |

### AI edit schemas

| Field | Current status | Assessment |
|---|---|---|
| `placeQuery` | Used for Google Places resolution. | Needed and more reliable than trusting AI Place IDs. |
| `category` | Required from AI candidates. Resolver has a Google-type fallback, but it rarely matters because AI category is required and therefore normally present. | Mixed ownership. If Google should supply categories, make this optional or remove it from AI-facing schemas. |
| `place.googlePlaceId` | Accepted but only trusted if already known in current itinerary. | Correct for edit flows. |
| `providerPayload` | Present in schema but model should not provide meaningful data. Server replaces it after Google resolution. | Should be removed from AI-facing schemas and kept only in resolved/persisted schemas. |
| `rationale` | Displayed in preview UI for suggestions/candidates. | Useful, but currently under-integrated visually. It should be labeled/collapsed or removed from user-facing suggestion cards. |
| `warning` | Displayed for replacement previews. | Useful. |
| `placeStatus`, `placeResolutionMessage` | Added by server and displayed in previews. | Needed server-side, not AI-facing. |
| `needs_place_selection` | Enum value defined but not emitted by current resolver. | Remove or implement a user selection workflow for it. |

## Prompt and Schema Risks

### P1: Initial generation can persist AI-guessed Google Place IDs

The initial itinerary schema allows `place.googlePlaceId`, but the prompt does not say never to invent it. Google enrichment usually overwrites place data, but if a generated stop cannot be enriched, the original AI-supplied `googlePlaceId` can survive into persistence and photo lookup.

Recommended change:

- Add the same rule used in edit prompts to initial generation: "Leave googlePlaceId omitted/null. Never guess or invent Google Place IDs."
- Strip AI-supplied `googlePlaceId` before enrichment or persistence unless it has been validated by Google Place Details.

### P1: Durations should be required for AI-generated activities

The UI uses `estimated_duration_minutes` for day totals, trip totals, card metadata, and selected stop details. Because the field is optional in the initial schema and nullable in edit schemas, AI-generated trips can undercount total time.

Recommended change:

- Make durations required for initial generation and AI place-changing edits.
- Add prompt ranges:
  - Attractions: 45-150 minutes.
  - Museums/large attractions: 90-180 minutes.
  - Lunch: 60-90 minutes.
  - Dinner: 75-120 minutes.
  - Short scenic/photo stops: 20-45 minutes.
- Keep manual Google Place additions nullable because Google does not provide itinerary duration.

### P1: Split AI output schemas from persisted/domain schemas

`generatedItinerarySchema` is used both as an AI response contract and as part of persisted normalization. That causes the model to return fields that the app owns.

Recommended change:

- Create an AI-only schema for initial generation:
  - Keep: title, days, day titles/summaries, activities, place query fields, descriptions, categories, durations.
  - Remove from AI output: top-level destination/startDate/endDate/locale, day date, maybe dayNumber.
  - Add server-owned metadata after parsing.
- Keep a separate persisted/domain schema for the normalized object that is inserted into Supabase.

### P1: Use deterministic counts for preview outputs

The edit prompts currently ask for ranges: title/day copy returns 3-6 suggestions, activity replacement returns 2-4 candidates, and day edits return 1-12 activities. Ranges make the UX inconsistent and make AI-edit Google API costs harder to estimate because every place-changing candidate can trigger Google Places resolution and proximity checks.

Recommended change:

- Use exact counts for suggestion/candidate flows:
  - Trip title suggestions: exactly 3.
  - Day title/description suggestions: exactly 3.
  - Activity replacements and nearby alternatives: exactly 3 candidates.
- Change schemas from `.min(...).max(...)` to `.length(3)` for those flows.
- For day-level place-changing edits, compute an exact `targetStopCount` server-side and include it in the prompt:
  - `regenerate_day`: preserve the selected day's current stop count, fallback to 6 for empty days.
  - `reduce_walking`: preserve current stop count, because the goal is route improvement rather than density change.
  - `relax_day`: choose a specific lower target such as `max(3, currentStops - 2)`.
  - `pack_day`: choose a specific higher target such as `min(12, currentStops + 2)`.
- Keep plan enforcement as a hard server-side guard, but avoid asking the model for a broad range unless the UI is designed to handle variable cost and variable layout.

Benefit:

- Activity replacement cost becomes predictable: one AI response plus exactly 3 Google candidate-resolution attempts before apply.
- Preview modals can be designed for a known card count.
- Prompt evals can assert exact cardinality instead of accepting broad ranges.

### P2: Enforce meal/type relationship in schema

The initial generation prompt says lunch/dinner are meals, but the schema only validates time-slot order. A response can pass with a lunch stop typed as `activity`.

Recommended change:

- Add `superRefine` checks:
  - indexes 0, 1, 3, 4 must be `type: "activity"`;
  - indexes 2 and 5 must be `type: "meal"`;
  - lunch index must use `timeSlot: "lunch"`;
  - dinner index must use `timeSlot: "dinner"`.

### P2: Full-trip regeneration prompt wording should match strict schema

The full-trip regeneration prompt says each day should "usually" contain 6 stops, but the schema requires exactly 6.

Recommended change:

- Change prompt text to "Each day must contain exactly 6 stops..." for full-trip regeneration.
- If product wants regeneration to preserve denser user-edited days, stop using `generatedItinerarySchema` for full-trip regeneration and use the 1-12 activity edit schema instead.

### P2: Day edit prompts need clearer structure for 1-12 activities

Day edit schemas allow 1-12 activities, but the prompt does not define the expected structure when not exactly 6. This matters for `relax_day`, `pack_day`, and `reduce_walking`.

Recommended change:

- For `relax_day`: require at least one morning/afternoon anchor and one meal when reasonable; explain if a meal is omitted.
- For `pack_day`: preserve lunch and dinner, then add extra stops around the original route; do not stack all extra stops in one time slot.
- For `reduce_walking`: prefer reordering existing stops before replacing them; include route rationale with distance/coordinate limitations.
- Prefer exact action-specific target counts over "Return between 1 and 12 activities."
- Add schema-level validation for at most one lunch and one dinner unless a future product decision supports multiple meals.

### P2: Rationale text needs better product treatment

The AI returns rationale strings for title suggestions, day title/description suggestions, day replacement, activity replacement, and detail adjustments. The preview UI renders these rationales directly beneath generated content. In screenshots, the rationale reads like another paragraph of the itinerary description instead of supporting explanation.

Recommended change:

- Decide whether rationales are product-facing or internal/debug-only.
- If product-facing, label them clearly as `Why this fits` or `Reason`, visually separate them from the generated title/summary/description, and cap them to one short sentence.
- If not product-facing, remove rationale from title/day suggestion schemas and prompts, or keep it only in server logs/preview payloads while hiding it in the modal.
- For selectable cards, keep the generated content first and the rationale secondary; do not make rationale look like the content the user is applying.

### P2: Clarify category ownership

Category ownership is currently inconsistent:

- Initial AI generation requires `activities[].category` and persists the AI value.
- Full-trip regeneration maps generated activities into AI edit candidates with the generated AI category.
- Day/activity AI edit candidates require `category`; Google provider type fallback exists in the resolver, but the fallback rarely runs because the schema requires a non-empty AI category.
- Manual activity creation and POI add-to-trip flows derive category from Google place types.
- The itinerary UI displays the stored `activity.category` and can also display Google provider type chips from `provider_payload`, so users may see overlapping labels.

Recommended change:

- Choose one primary meaning:
  - Editorial category: keep AI category for generated/AI-edited content, but treat Google types as secondary metadata and avoid showing duplicate chips.
  - Provider category: remove or make AI category optional, then fill the stored category from the resolved Google primary type after enrichment.
- If Google is the desired source of truth, update initial generation and AI edit schemas so AI returns place/title/description/duration, while category is assigned after Google resolution.
- If editorial AI categories stay, prompt for a controlled category vocabulary so labels are consistent across generated, edited, manual, and POI-added stops.

### P2: Initial prompt should optimize for Google Places resolution

The prompt asks for real places and approximate addresses, but the enrichment path relies on text search over place name + address + destination. The model is not explicitly told to make place names searchable as official Google Maps names.

Recommended change:

- Add: "Use the official public place name as it would appear on Google Maps. Do not use translated nicknames, vague neighborhoods, or combined multi-stop titles."
- Add: "Each activity should represent one mappable place, not a route segment or cluster."
- Add a separate `placeQuery` field to initial generation, matching AI edit schemas, and use that for enrichment.

### P2: Prompt versions should be bumped after changes

Prompt versions are stored in `ai_generations` and `ai_edit_runs`. Initial generation is still `travelplanio-itinerary-v1`; edit prompts are mixed `v1`/`v2`.

Recommended change:

- Bump prompt versions whenever schema or instruction behavior changes.
- Consider a compact changelog in comments or an audit appendix so validation failures can be tied to prompt changes.

### P3: Remove or implement `needs_place_selection`

`needs_place_selection` exists as a possible place resolution status, but current server resolution does not emit it. The preview UI can display resolution messages, but there is no selection workflow for that state.

Recommended change:

- Remove the enum value until there is an interactive "choose a place" resolution flow.
- Or implement the flow and make unresolved AI candidates actionable instead of dead-end previews.

### P3: Avoid asking AI for provider payloads

`aiPlaceSchema` includes `providerPayload`, but provider payloads should be created only by server-side Google Places calls.

Recommended change:

- Remove `providerPayload` from AI-facing schemas.
- Keep it only on resolved/persisted place data after Google enrichment.

## Suggested Prompt Revisions

### Initial generation prompt additions

Add these rules:

```text
- Leave googlePlaceId omitted. Never guess or invent Google Place IDs.
- Each stop must be one mappable place with an official public name searchable on Google Maps.
- Do not combine multiple places into one activity title.
- Include estimatedDurationMinutes for every stop.
- Use realistic durations: 45-150 minutes for attractions, 60-90 minutes for lunch, 75-120 minutes for dinner, and 20-45 minutes only for short scenic/photo stops.
- Use type "meal" only for lunch and dinner. Use type "activity" for the other four stops.
```

If a `placeQuery` field is added:

```text
- placeQuery must be the best Google Places search query for the stop, usually "<official place name>, <city>".
```

### Full-trip regeneration prompt change

Replace:

```text
- Each day should usually contain 6 stops: 2 morning activities, lunch, 2 afternoon activities, dinner.
```

With:

```text
- Each day must contain exactly 6 stops in this order: 2 morning activities, 1 lunch meal, 2 afternoon activities, 1 dinner meal.
```

### Day edit prompt additions

Add action-specific constraints:

```text
For all day edit actions:
- Return exactly {targetStopCount} stops.

For relax_day:
- Return fewer or shorter stops only when it improves the day. Keep at least one meal stop when the day spans lunch or dinner.

For pack_day:
- Preserve lunch and dinner structure where possible. Add extra stops around the existing route instead of clustering all additions in one time slot.

For reduce_walking:
- Prefer reordering or nearby alternatives before replacing major anchor stops.
- Use existing coordinates to justify route changes when coordinates are available.
```

### Activity replacement prompt additions

Add:

```text
- Return exactly 3 candidates.
- Preserve the selected activity's timeSlot unless the selected activity is a meal and a better meal candidate requires lunch/dinner alignment.
- Replacement candidates must be single Google-searchable places, not neighborhoods, routes, or broad areas.
```

### Title and day-copy prompt changes

Replace `Return 3 to 6 suggestions` with:

```text
- Return exactly 3 suggestions.
- Do not include rationale in the applied title or summary text.
- If rationale is requested by the schema, keep it to one short sentence explaining why the option fits.
```

## Recommended Implementation Plan

1. Split AI response schemas from persisted itinerary schemas.
2. Strip or reject unvalidated AI `googlePlaceId` in initial generation.
3. Require durations for AI-generated and AI-edited place-changing stops.
4. Add schema validation for activity type/time-slot relationships.
5. Add `placeQuery` to initial generation output and use it for Google enrichment.
6. Align full-trip regeneration prompt wording with exact 6-stop schema, or intentionally switch it to the 1-12 edit schema.
7. Replace variable suggestion/candidate ranges with exact counts, especially exactly 3 activity replacement candidates.
8. Add exact `targetStopCount` handling for day-level AI edits instead of asking for 1-12 activities.
9. Redesign or hide rationale text in preview cards so it is not confused with generated itinerary content.
10. Decide category ownership: AI editorial category, Google provider-derived category, or a clearly separated display for both.
11. Remove AI-facing `providerPayload`.
12. Remove or implement `needs_place_selection`.
13. Add prompt fixtures/evals:
   - no dates -> one day, no AI date fields required;
   - 3-day range -> exactly 3 days;
   - lunch/dinner typed as meals;
   - every AI stop has duration;
   - no AI-created Google Place IDs;
   - title/day-copy suggestions return exactly 3 options;
   - activity replacement returns exactly 3 candidates;
   - day relax/pack/reduce-walking outputs stay within 1-12 stops and preserve destination;
   - activity detail adjustments never change mapped place fields.

## Bottom Line

Travelplanio is using the right broad prompt strategy: structured JSON through `generateObject`, server-side validation, Google Places resolution, and preview-before-apply for destructive AI edits.

The next improvements should focus less on making prompts longer and more on tightening ownership of fields:

- AI should produce travel content and searchable place candidates.
- The server should own destination, dates, locale, Google Place IDs, provider payloads, coordinates after validation, and persistence metadata.
- Schemas should require fields the UI needs, especially durations and meal/type structure.
- Preview-producing prompts should use fixed counts wherever possible so UI layout and Google API usage are predictable.
- Category should have one clear source of truth, or the UI should visually separate editorial category from Google provider types.
