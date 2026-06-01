# AI Day Title and Description Suggestions

## Summary

Add an AI day tool that generates alternative titles and descriptions for the selected day, similar to the existing trip title suggestion flow. The feature should preview multiple options, let the user choose one, and apply only the selected day `title` and `summary` fields. In product copy this can say "description", but implementation should map it to the existing `itinerary_days.summary` field unless the data model is intentionally changed later.

This should be a lightweight AI edit. It must not regenerate activities, resolve places, call Google Places, fetch photos, recompute routes, or alter other days.

## Phase 1: Schema and Prompt Contract

- [x] Add a new AI edit action name, for example `generate_day_title_description_suggestions`, to `lib/itinerary/ai-edit-schemas.ts`.
- [x] Add a new preview payload kind, for example `day_title_description_suggestions`, with 3 to 6 selectable suggestions.
- [x] Define each suggestion with a stable `id`, `title`, `summary`, and optional short `rationale`.
- [x] Keep the output bounded: day title max should match existing day title constraints, and summary should match existing day summary constraints.
- [x] Add a prompt version entry in `lib/ai/edit-prompts.ts`.
- [x] Add a prompt builder that receives the full itinerary plus the selected day and asks for day-level title and summary suggestions only.
- [x] Include selected-day activities, existing title, existing summary, day number, date, destination, and lightweight neighboring-day context in the prompt.
- [x] Explicitly tell the model not to change itinerary content, activity order, mapped place data, dates, coordinates, Google Place IDs, or other days.

## Phase 2: Server Action and Apply Flow

- [x] Add a server action in `lib/itinerary/ai-edit-actions.ts`, for example `generateDayTitleDescriptionSuggestions({ itineraryId, dayId })`.
- [x] Reuse `requireEditorContext`, `requireDay`, `assertCanUseAiEdit`, `generateWithGateway`, and `createPreviewRun`.
- [x] Store the preview run with `scope: "day"`, `scopeId: dayId`, and the new action name.
- [x] Ensure the action is classified as `ai_edit` in `lib/billing/plans.ts`.
- [x] Extend `applyAiEditRun` to handle the new preview kind by updating only the scoped row in `itinerary_days`.
- [x] Apply `title` and `summary` only from the chosen suggestion; do not update date, activities, itinerary title, photos, provider payload, or transfer estimates.
- [x] Validate that the preview is still scoped to the same day and still passes the existing context hash before applying.
- [x] Mark the preview run as applied or cancelled using the same lifecycle as existing AI previews.
- [x] Preserve current quota semantics unless product decides otherwise: generating a preview consumes the AI edit quota, cancelling after generation does not refund it.

## Phase 3: Itinerary UI Integration

- [x] Import the new server action in `components/itinerary/v0-itinerary-shell.tsx`.
- [x] Add a selected-day AI tool entry labeled "Generate new day title and description".
- [x] Trigger the new action only from the day-scoped AI modal and only when an active day exists.
- [x] Add preview rendering for the new payload kind, using selectable cards that show title, description, and optional rationale.
- [x] Default-select the first suggestion, matching the trip title suggestion behavior.
- [x] Disable "Apply preview" until a suggestion is selected.
- [x] After apply, refresh the itinerary and close the modal consistently with the existing AI preview flow.
- [x] Keep the feature hidden from read-only/public/demo views and available only to owners or editor collaborators through existing edit permissions.
- [x] Avoid adding status pills or badges in the preview; use plain content cards that fit the current AI modal style.

## Phase 4: Specs, Copy, and Verification

- [x] Update `specs/itinerary-planning.md` to document that users can generate day title and description suggestions and apply one previewed option.
- [x] Update `specs/application-architecture.md` to list the new AI edit action and confirm it uses structured AI output with no Google Places calls.
- [x] Update `specs/index.md` keywords so the new AI day title/description capability is discoverable.
- [x] Decide final user-facing terminology: use "description" in the UI if that is preferred, while keeping the persisted field name `summary`.
- [ ] Verify empty-day behavior: suggestions should still work using destination, day number, date, and surrounding trip context.
- [ ] Verify populated-day behavior: suggestions should reflect the actual activity mix without changing activities.
- [ ] Verify collaborator behavior: editor collaborators can generate and apply suggestions, while read-only surfaces cannot.
- [ ] Verify quota behavior: the preview is counted as an AI edit, premium limit modals still appear, and cancel does not apply changes.
- [ ] Verify stale preview behavior: if the day changes after preview generation, applying the old preview is rejected by the context hash.
- [x] Run `pnpm lint`.
- [x] Run `pnpm build`.

## Implementation Notes

- The existing trip-title flow is the closest pattern: `generateTripTitleSuggestions`, `titleSuggestionsPreviewSchema`, `buildTitleSuggestionsPrompt`, `AiPreviewContent`, and the `title_suggestions` branch in `applyAiEditRun`.
- The existing day edit form already persists the target fields through `updateDayAction`, but the AI apply path should update the row directly through `applyAiEditRun` so preview lifecycle and access checks stay centralized.
- This feature should not reuse `dayReplacementPreviewSchema` because that schema requires activities and implies a destructive day replacement. A dedicated payload makes the cost, UX, and persistence behavior clear.
