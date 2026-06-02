# AI-Powered Editing Actions Implementation Plan

## Summary

Implement real AI-assisted editing for owner itinerary workspaces across trip-level actions, trip titles, day summaries, selected days, and activity cards. AI output must be generated server-side, typed with Zod, validated before persistence, and applied only after the user explicitly previews and confirms destructive or large changes.

The implementation should reuse the existing itinerary generation stack where it is reliable: Vercel AI SDK through AI Gateway, Supabase-backed owner mutations, Google Places validation/enrichment, Google Places photo metadata, transfer estimate recomputation, and `router.refresh()`/path revalidation. It should add a preview/apply layer so the browser never becomes the source of truth for AI-generated itinerary data.

## Current Codebase Findings

- Existing full itinerary generation lives in `lib/itinerary/actions.ts`.
  - `createItineraryForUser` validates a selected Google destination with `getGooglePlaceDestination`, calls `generateObject` with `generatedItinerarySchema`, enriches activities with Google Places, inserts itinerary/day/activity rows, upserts activity photo metadata, recomputes transfer estimates per day, and logs status in `ai_generations`.
  - The AI model is read from `AI_GATEWAY_MODEL`, defaulting to `google/gemini-2.5-flash-lite`.
  - `AI_GATEWAY_API_KEY` is checked server-side through `getRequiredEnv`.
- Existing prompt construction is isolated in `lib/ai/itinerary-prompt.ts`.
  - Current prompt version is `travelplanio-itinerary-v1`.
  - It only supports full-trip generation, not scoped edits.
- Current itinerary schemas live in `lib/itinerary/schema.ts`.
  - `generatedItinerarySchema` validates full itineraries.
  - `generatedDaySchema` requires exactly 6 activities and enforces the morning, morning, lunch, afternoon, afternoon, dinner slot pattern.
  - There are no schemas for title suggestions, day edit proposals, activity replacement candidates, or partial activity detail adjustments.
- Persistence is already close to what AI edits need.
  - `itineraries` stores title, destination, dates, owner, share state, favorite state, model, and prompt version.
  - `itinerary_days` stores day number, date, title, summary, and sort order.
  - `activities` stores day ownership, type, slot, title, description, notes, category, place snapshot fields, Google Place ID, provider payload, duration, and sort order.
  - `activity_place_images` stores durable Google Places photo metadata.
  - `activity_transfer_estimates` stores cached Google Routes estimates between consecutive activities.
- Existing owner mutations live in `lib/itinerary/mutations.ts`.
  - `requireOwnedItinerary` checks Supabase auth and filters `itineraries` by `owner_id`.
  - Existing mutations cover share, favorite, delete itinerary, update title, update day metadata, add/delete day, add/delete activity, add POI to trip, reorder activities, refresh places, and backfill photos.
  - Activity add and POI add already validate Google Place details server-side, enforce max 8 activities/day, validate rough destination proximity, persist provider payload/photo metadata, recompute transfer estimates, and revalidate owner/public/dashboard paths.
  - `requireOwnedItinerary`, `assertPlaceNearDestination`, and activity defaults are private to `mutations.ts`; AI edit implementation should extract shared helpers instead of duplicating them.
- Existing itinerary queries live in `lib/itinerary/queries.ts`.
  - `getItineraryViewModel` loads itinerary, days, activities with provider payload/image metadata, and transfer estimates.
  - It does not select `owner_id`, so owner route UI cannot currently distinguish owner from a signed-in non-owner who can read a public itinerary through RLS.
- Existing Google Places helpers live in `lib/places/google.ts`.
  - Available helpers include destination autocomplete/details, activity place text search, place details, POI search/details, photo metadata, legacy photo URLs, and AI itinerary enrichment.
  - `enrichItineraryPlaces` searches generated activities by place/address/destination and requires at least one coordinate match across the itinerary.
  - There is no reusable "resolve AI candidate to validated activity patch" helper yet.
- Transfer estimates live in `lib/itinerary/transfers.ts`.
  - `recomputeTransferEstimatesForDay` deletes stale estimates and recomputes consecutive pairs from current coordinates.
  - Missing route estimates are non-blocking.
  - `recomputeTransferEstimatesForItinerary` can refresh every day.
- Current UI surface is `components/itinerary/v0-itinerary-shell.tsx`.
  - Owner, public shared, and demo routes all render `V0ItineraryShell`.
  - Public shared and demo pages pass `readonly`; owner pages do not.
  - Sparkle buttons already exist for trip tools, title tools, day tools, and activity card menu AI, but they are currently inert.
  - The shell already has custom portal/bottom-sheet patterns, optimistic local state, activity selection, selected POI/activity detail cards, drag-and-drop reorder, and `router.refresh()` after mutations.
  - Public/demo readonly views hide current owner controls, but `/app/itineraries/[id]` should still be hardened to avoid showing mutation controls for non-owner public itineraries.
- Map and route behavior lives in `components/itinerary/itinerary-map.tsx`.
  - The map receives selected-day `points`, selected activity ID, and a route key from the shell.
  - Route lines and marker labels are derived from current selected-day activities and coordinates.
  - Route redraw and bounds fitting are triggered when points/route key change.
  - Applying AI edits can rely on refreshed itinerary data, recomputed transfer estimates, and selected-day points changing, but the shell must clear stale selected activity state after replacement.
- Existing modal infrastructure is local, not a shared dialog system.
  - There is no `Dialog` component or Radix dialog dependency in the repo.
  - Because production dependency additions require approval, the first implementation should use a custom accessible modal/bottom sheet based on the existing `createPortal` pattern unless the team explicitly chooses to add a dialog dependency.
- Existing specs classify these AI editing actions as Phase 2-like behavior.
  - Relevant specs must be updated when implementation begins, especially `specs/itinerary-planning.md`, `specs/accounts-data-sharing.md`, `specs/application-architecture.md`, and `specs/index.md`.
- Notable prerequisite inconsistency.
  - Specs and edit mutations enforce max 7 days, while `lib/itinerary/dates.ts` caps generated date ranges at 10. Resolve this before or during full-trip regeneration planning so regenerated trips cannot exceed current product limits.

## Proposed Architecture

- Add a dedicated AI editing module instead of expanding the original generation action directly:
  - `lib/ai/edit-prompts.ts` for server-side prompt builders and prompt versions.
  - `lib/itinerary/ai-edit-schemas.ts` for Zod schemas and TypeScript types for previews/apply payloads.
  - `lib/itinerary/ai-edit-actions.ts` for server actions required by the UI.
  - `lib/itinerary/ai-edit-persistence.ts` for preview storage, apply helpers, and transaction-oriented replacement code.
  - `lib/itinerary/place-resolution.ts` for shared Google Places candidate resolution used by generation, manual add, POI add, and AI edits.
- Keep prompts and provider credentials server-side only.
  - The client sends only action scope IDs and user selections.
  - The server loads the authoritative current itinerary/day/activity context from Supabase after ownership checks.
- Use a two-step preview/apply lifecycle for destructive or large changes.
  - Preview action: validates ownership, loads current context, calls AI, validates AI output, resolves Google Places candidates, stores a short-lived preview, and returns a normalized preview view model.
  - Apply action: validates ownership, reloads the stored preview by ID, verifies it is still applicable, applies the stored server-generated result, recomputes transfer estimates, revalidates paths, and marks the preview as applied.
- Title suggestions may use the same preview lifecycle even though they are non-destructive.
  - This prevents the apply action from trusting arbitrary client-provided title text as "AI generated".
  - Manual title editing can continue to use the existing `updateItineraryTitleAction`.
- Use current Supabase RLS and owner checks as the authorization baseline.
  - Extract and reuse `requireOwnedItinerary`-style helpers across existing mutations and new AI edit actions.
  - Add owner UI detection so non-owner readable public itineraries in authenticated routes render read-only controls.
- Use existing map refresh behavior.
  - Server actions revalidate itinerary paths.
  - Client closes the modal, clears stale selection, optionally keeps the active day by day number, and calls `router.refresh()`.
  - Refreshed `mapPoints`, route lines, transfer chips, selected-day stats, and card content come from the updated view model.

## Data Model and Schema Changes

- Add a new short-lived preview/audit table, tentatively `ai_edit_runs`.
  - `id uuid primary key default gen_random_uuid()`
  - `user_id uuid not null references profiles(id) on delete cascade`
  - `itinerary_id uuid not null references itineraries(id) on delete cascade`
  - `scope text not null check (scope in ('trip', 'title', 'day', 'activity'))`
  - `scope_id uuid`
  - `action text not null`
  - `status text not null check (status in ('preview_started', 'preview_ready', 'preview_failed', 'applied', 'cancelled', 'expired'))`
  - `model text not null`
  - `prompt_version text not null`
  - `context_hash text`
  - `input_summary jsonb`
  - `preview_payload jsonb`
  - `validation_error text`
  - `expires_at timestamptz not null`
  - `applied_at timestamptz`
  - `created_at timestamptz not null default now()`
  - `updated_at timestamptz not null default now()`
- Add RLS for `ai_edit_runs`.
  - Owners can select/insert/update their own runs.
  - No anonymous access.
  - No public insert/update/delete.
  - Apply actions must still verify itinerary ownership and not rely only on the run row.
- Keep applied itinerary data in existing tables.
  - Trip title actions update only `itineraries.title`.
  - Full trip regeneration replaces `itinerary_days`, `activities`, `activity_place_images`, and `activity_transfer_estimates` for the same itinerary while preserving `itineraries.id`, `owner_id`, `destination`, `start_date`, `end_date`, `is_public`, and `is_favorite`.
  - Day regeneration/pace/walking actions update one `itinerary_days` row and its `activities`/images/transfers only.
  - Activity replacement updates one `activities` row, related photo metadata, and the affected day's transfers.
  - Activity detail adjustment updates only allowed non-place fields unless the selected action is replacement/nearby alternative.
- Add Zod schemas for AI edit output:
  - `titleSuggestionsSchema`: 3 to 6 concise title suggestions, each with optional rationale.
  - `aiActivityCandidateSchema`: typed activity candidate with type, time slot, title, description, category, duration, place query/name/address, optional coordinates, optional Google Place ID if known, and reason.
  - `resolvedActivityPreviewSchema`: server-normalized candidate with `placeStatus` of `resolved`, `needs_place_selection`, or `unmapped_text_only`.
  - `dayReplacementPreviewSchema`: day title, summary, date, ordered activity previews, and replacement rationale.
  - `tripReplacementPreviewSchema`: title, destination echo, dates echo, days, and replacement warning/rationale.
  - `activityReplacementPreviewSchema`: one or more candidate replacements plus comparison notes.
  - `activityDetailAdjustmentSchema`: title unchanged unless specifically allowed, description/notes/duration/category/visit-style fields, and explicit `placeChange: false`.
- Add input schemas for server actions.
  - `itineraryId`, `dayId`, `activityId`, `runId`, and action variants must be UUID/action enum validated.
  - Pace action should be an enum such as `relaxed`, `packed`, or `reduce_walking`.
  - Activity detail action should be an enum such as `shorter` or `more_immersive`.

## API Routes and Server Actions Needed

- Add server actions in `lib/itinerary/ai-edit-actions.ts`.
  - `regenerateTrip(formData | input)`: creates a full-trip replacement preview.
  - `generateTripTitleSuggestions(formData | input)`: creates title suggestions.
  - `regenerateDay(formData | input)`: creates a selected-day replacement preview.
  - `adjustDayPace(formData | input)`: creates a selected-day edit preview for relaxed, packed, or reduced-walking variants.
  - `proposeActivityReplacement(formData | input)`: creates replacement or nearby-alternative candidates for one activity.
  - `adjustActivityDetails(formData | input)`: creates a non-place activity detail adjustment preview.
  - `applyAiEditRun(formData | input)`: applies a stored preview after explicit user confirmation.
  - `cancelAiEditRun(formData | input)`: marks an unapplied preview cancelled.
- Keep route handlers optional.
  - Server actions fit the current mutation style.
  - Add route handlers only if the UI needs client-side polling, streaming, or preview refresh outside server actions.
- Extract shared helpers from existing mutations.
  - `getAuthenticatedUser`
  - `requireOwnedItinerary`
  - `revalidateItinerary`
  - `activityDefaultsFromGooglePlace`
  - `activityPlacePatch`
  - `assertPlaceNearDestination`
  - `renumberActivities`
  - `renumberDays`
- Add atomic apply strategy for destructive operations.
  - Prefer a Postgres RPC or carefully designed database function for full trip/day replacement so days, activities, image metadata, and transfer estimates cannot be left half-applied.
  - If using sequential Supabase calls initially, apply in safe order with explicit error handling, but treat lack of transactionality as a launch risk.
- Extend or replace `createGenerationRecord`.
  - Current `createGenerationRecord` is private and full-generation-specific.
  - Add a generic AI run logging helper that records prompt version, model, action, status, validation error, and preview ID without storing raw prompts.

## Modal and Component Changes

- Add a contextual AI modal family.
  - `components/itinerary/ai/ai-action-modal.tsx`: shared accessible modal/bottom sheet shell.
  - `trip-ai-panel.tsx`: trip-level actions and full-trip preview.
  - `title-ai-panel.tsx`: title suggestion action and selectable suggestions.
  - `day-ai-panel.tsx`: selected-day actions and day preview diff.
  - `activity-ai-panel.tsx`: activity actions and candidate/detail preview.
  - Keep components inside the itinerary feature boundary unless a broader app modal pattern already emerges.
- Modal trigger wiring in `V0ItineraryShell`.
  - Trip sparkle button opens scope `trip`.
  - Title sparkle button opens scope `title`.
  - Day sparkle button opens scope `day` with the active day ID.
  - Activity card AI menu opens scope `activity` with that activity ID and closes the small menu.
  - Selected map activity detail card may later expose the same activity AI trigger, but initial scope can remain card menu only unless product wants parity.
- Modal content requirements.
  - Show available actions with concise descriptions.
  - Show destructive warnings for full trip regeneration and selected-day replacement.
  - Show loading state while preview is generated.
  - Show validation/Places resolution status in the preview.
  - Require explicit Apply for all previews.
  - Allow Cancel before apply and mark run cancelled when a stored run exists.
  - Keep errors recoverable with Try again, Cancel, and no partial UI changes.
- Preview UI recommendations.
  - Full trip: day-by-day summary with changed day titles, stop counts, warnings that existing days/stops may be replaced, and per-stop place resolution status.
  - Title: suggestion list with Apply buttons per title.
  - Day: side-by-side current vs proposed day summary and ordered stops; emphasize only the selected day changes.
  - Activity replacement: current stop vs candidate cards; show Google Place status, address, category, duration, and rationale.
  - Activity detail adjustment: compact diff of duration/description/notes/visit style; state that mapped place is unchanged.
- Public/read-only behavior.
  - Do not render AI mutation triggers when `readonly` or `demo` is true.
  - Harden owner route rendering so authenticated non-owners viewing a public itinerary do not see mutation or AI controls.
- Billing/entitlements.
  - Do not fake premium gating now.
  - Add one central future hook point, such as `assertCanUseAiEdit(user.id, action)`, that currently no-ops but is called before AI generation. This makes later billing integration explicit without UI claims.

## AI Prompt and Schema Design

- Create separate prompt versions by action family.
  - `travelplanio-trip-regenerate-v1`
  - `travelplanio-title-suggestions-v1`
  - `travelplanio-day-regenerate-v1`
  - `travelplanio-day-pace-v1`
  - `travelplanio-activity-replacement-v1`
  - `travelplanio-activity-details-v1`
- Common prompt rules.
  - Return structured JSON only.
  - Use English.
  - Preserve the provided destination and date context.
  - Do not claim a place exists unless it is a real, specific place candidate.
  - Keep sort order explicit and zero-based.
  - Keep meal/activity type and time slot explicit.
  - Include concise rationale fields for preview display, not for direct itinerary content.
- Trip regeneration prompt.
  - Inputs: current itinerary title, destination, dates, day count, current day summaries, constraints, and optionally current activity categories/themes.
  - Output: full replacement itinerary with the same destination/date range/day count.
  - Rules: preserve itinerary identity/ownership/share state outside the output; warn in preview that days and activities may be replaced.
- Title suggestions prompt.
  - Inputs: destination, dates, day titles/summaries, activity names/categories.
  - Output: 3 to 6 title suggestions, each 4 to 90 characters with optional rationale.
  - Rules: no itinerary content changes.
- Day regeneration prompt.
  - Inputs: trip destination/dates, selected day number/date/title/summary, current selected-day activities, neighboring day summaries for context only.
  - Output: one replacement day.
  - Rules: preserve day ID/date context at apply time; do not affect other days.
- Day pace prompt.
  - `relaxed`: reduce intensity, preserve key anchors where possible, likely fewer or shorter stops.
  - `packed`: add/replace with more stops up to max 8.
  - `reduce_walking`: use current route/order/coordinate context and prefer closer replacements or reorder suggestions; if impossible, return an explicit `feasibility` explanation.
  - Output can be a replacement day preview rather than low-level patch operations, because applying a coherent route is simpler and safer.
- Activity replacement prompt.
  - Inputs: current activity, selected day context, previous/next stops, destination, coordinates/place metadata when available, time slot, meal/activity type.
  - Output: 2 to 4 replacement candidates with place queries and rationale.
  - Nearby alternative should prefer Google Places context by using the current stop coordinates and previous/next route constraints.
- Activity detail adjustment prompt.
  - Inputs: current activity, day context, time slot, duration, notes, description, provider place details.
  - Output: patch for allowed fields only.
  - Rules: `placeChange` must be false; do not change `google_place_id`, coordinates, place name, address, or provider payload.

## Google Places Validation Flow

- Add one reusable resolver for AI activity candidates.
  - Input: candidate place name/query/address, destination, optional current coordinates, optional action context.
  - Step 1: if AI provides a Google Place ID, fetch details with `getGooglePlaceDetails`.
  - Step 2: otherwise search with `findGooglePlace` or a new details-returning text search helper using candidate name/address/destination.
  - Step 3: validate coordinates and destination proximity with extracted `assertPlaceNearDestination`.
  - Step 4: normalize into an activity patch using extracted defaults plus AI fields where allowed.
  - Step 5: upsert Google photo metadata after apply, not just preview.
- Preview should expose place resolution state.
  - `resolved`: candidate can become a mapped activity on apply.
  - `needs_place_selection`: candidate is useful but no confident Google Place match exists.
  - `unmapped_text_only`: candidate can be displayed only as non-mapped text if product allows it for that scope.
- Recommended first implementation rule.
  - For activity replacement and day/trip destructive applies, require all replacement stops that remain in the plan to be `resolved`, or provide a user flow to select a Google Place before applying.
  - Do not silently persist arbitrary AI free-text as a mapped stop.
  - If unresolved stops are excluded, the preview must show that exclusion and resulting stop count before Apply.
- Nearby alternatives.
  - Use current activity coordinates as search bias when possible.
  - Reuse existing POI/details helpers where practical.
  - If no coordinates exist, fall back to destination-scoped text search and clearly state reduced confidence.

## Map and Route Update Flow

- Before apply.
  - Modal preview shows current/proposed stop order and resolution status.
  - No itinerary/map state is mutated during preview generation.
- During apply.
  - Server applies persisted changes.
  - Server upserts photo metadata for new/replaced Google Place-backed activities.
  - Server recomputes `activity_transfer_estimates` for affected days.
  - Server revalidates `/app/itineraries/[id]`, `/itineraries/[id]`, and `/app`.
- After apply in the client.
  - Close the modal.
  - Clear `selectedActivityId` if the selected activity was replaced or removed.
  - Keep active day by day number for full/day replacements when possible.
  - Call `router.refresh()`.
- Existing map behavior should then update automatically.
  - `mapPoints` are rebuilt from refreshed selected-day activities with valid coordinates.
  - Marker numbers follow refreshed sort order.
  - Route line redraws because `points` and the generated route key change.
  - Transfer chips use refreshed transfer estimate rows.
  - Day/trip total time recalculates from refreshed activity durations and transfer estimates.
- Stale transfer handling.
  - For activity detail adjustments that only change duration/notes/description, recompute transfers only if duration affects total-time presentation and no place/order changed; otherwise no transfer recompute is needed.
  - For replacements, day regeneration, full regeneration, add/delete/reorder, and any coordinate/order change, recompute affected day transfers.
  - If Google Routes fails, keep the existing non-blocking fallback behavior.

## Error, Loading, Preview, and Apply UX

- Loading states.
  - Preview generation: show an in-modal progress state with action-specific copy.
  - Apply: disable Apply/Cancel only as needed, show "Applying..." and prevent double-submit.
  - Long full-trip regeneration may reuse visual language from `GenerationOverlay`, but scoped inside the modal unless it blocks the entire workspace.
- Error handling.
  - Invalid AI output: show a friendly recoverable error, store validation error in the AI run, and allow retry.
  - Google Places unavailable: preview can show unresolved candidates where safe, but Apply should be blocked or require place selection for replacement actions.
  - Ownership failure: return a generic "Itinerary not found or not editable" style error.
  - Apply conflict: if the context hash changed because the user edited the same scope after preview, ask the user to regenerate the preview instead of applying stale changes.
- Preview/apply safeguards.
  - Full trip regeneration requires a warning and explicit Apply.
  - Day regeneration and day pace replacement require explicit Apply.
  - Activity replacement/nearby alternative requires explicit candidate choice and Apply.
  - Activity shorter/more immersive can still require preview/apply for consistency, but the preview is a simple field diff.
  - Title suggestions require choosing one suggestion; applying updates only `itineraries.title`.
- Cancel behavior.
  - Cancel closes modal and marks a persisted preview as cancelled.
  - Cancelling before a preview exists only closes modal.
  - No existing itinerary data changes on cancel.

## Security and Ownership Checks

- Every preview and apply server action must:
  - Get the authenticated Supabase user.
  - Require itinerary ownership.
  - Validate all IDs and action enums with Zod.
  - Reload authoritative itinerary/day/activity context from the database.
  - Never trust owner IDs, destination, dates, day membership, activity place fields, or AI preview payloads supplied by the browser.
- Apply actions must:
  - Load the stored AI edit run by `runId`, `user_id`, `itinerary_id`, status, and expiry.
  - Verify scope ID still belongs to the itinerary.
  - Verify context hash or updated timestamps still match enough to avoid overwriting unrelated newer edits.
  - Revalidate output payload with the matching schema before persistence.
- Browser code must not receive:
  - AI Gateway keys.
  - Google Places server keys.
  - Supabase service role keys.
  - Raw prompts if they include unnecessary user content.
- Logging should be enough for debugging but limited.
  - Store model, prompt version, action, status, validation error, result schema type, and short input summary.
  - Avoid storing raw prompts.
  - Store preview payload only because it is necessary for preview/apply integrity, and expire it.

## Step-by-Step Implementation Sequence

## Phase 1: Specs, Ownership Hardening, and Shared Helpers

- [ ] Update `specs/itinerary-planning.md` to add AI editing behavior, preview/apply requirements, Google Places validation rules, and map/route refresh expectations.
- [ ] Update `specs/accounts-data-sharing.md` to clarify that AI mutation actions are owner-only and hidden on public read-only/demo/non-owner views.
- [ ] Update `specs/application-architecture.md` with the AI edit action modules, preview/apply model, and server-only prompts.
- [ ] Update `specs/index.md` with AI edit keywords.
- [ ] Resolve the 7-day vs 10-day generation cap mismatch before using date range day counts for full-trip regeneration.
- [ ] Extend itinerary view loading or owner page logic so `/app/itineraries/[id]` renders controls only when the authenticated user owns the itinerary.
- [ ] Extract reusable owner, revalidation, Google Place validation, activity defaults, activity patching, and renumbering helpers from `lib/itinerary/mutations.ts`.

## Phase 2: AI Edit Data Contract and Preview Storage

- [ ] Add `ai_edit_runs` migration with RLS, indexes, update timestamp trigger, and grants.
- [ ] Add typed AI edit schemas in `lib/itinerary/ai-edit-schemas.ts`.
- [ ] Add generic AI run logging helpers for preview started, preview ready, preview failed, applied, cancelled, and expired statuses.
- [ ] Add context hash helpers for itinerary, day, and activity scopes to detect stale previews.
- [ ] Add shared place candidate resolution helpers that return normalized resolved/unresolved preview items.

## Phase 3: Server-Side AI Actions

- [ ] Add prompt builders and prompt versions in `lib/ai/edit-prompts.ts`.
- [ ] Implement `regenerateTrip` preview generation using existing AI Gateway/client patterns and full-trip output validation.
- [ ] Implement `generateTripTitleSuggestions` preview generation and suggestion validation.
- [ ] Implement `regenerateDay` preview generation scoped to one selected day.
- [ ] Implement `adjustDayPace` preview generation for relaxed, packed, and reduce-walking actions.
- [ ] Implement `proposeActivityReplacement` preview generation for replacement and nearby alternatives.
- [ ] Implement `adjustActivityDetails` preview generation for shorter and more immersive actions without place changes.
- [ ] Implement `applyAiEditRun` for title, activity detail adjustment, activity replacement, day replacement, and full-trip replacement.
- [ ] Recompute or invalidate transfer estimates after every apply that affects activity order, coordinates, places, or durations as required.

## Phase 4: Modal UI and Workspace Integration

- [ ] Add the shared AI action modal shell using existing portal/bottom-sheet patterns.
- [ ] Wire the trip-level sparkle button to the trip AI modal.
- [ ] Wire the title sparkle button to the title AI modal.
- [ ] Wire the day sparkle button to the selected-day AI modal.
- [ ] Wire the activity card menu AI item to the activity AI modal.
- [ ] Add action lists, descriptions, warnings, loading states, errors, preview panels, Apply buttons, and Cancel flows for each scope.
- [ ] Add client-side post-apply state reset: close modal, clear stale selected activity, keep day selection where possible, refresh router.
- [ ] Ensure public shared, demo, and non-owner views do not render AI triggers.

## Phase 5: Apply Safety, Map Consistency, and Cleanup

- [ ] Add transactional or transaction-like apply path for full trip and day replacements.
- [ ] Ensure full-trip apply preserves destination, dates, owner, share state, favorite state, and itinerary ID.
- [ ] Ensure day apply preserves day ID/date unless the preview explicitly updates date within existing trip bounds.
- [ ] Ensure activity replacement preserves day membership and sort order unless the preview explicitly changes only fields allowed for that action.
- [ ] Upsert photo metadata for every newly resolved Google Place-backed activity.
- [ ] Delete stale image metadata when an activity place changes.
- [ ] Verify route estimates and map route/pin state update after apply.
- [ ] Remove or refactor any duplicated AI/place validation code introduced during implementation.

## Risks and Open Questions

- Transactionality: Supabase client mutations are currently sequential. Full-trip/day replacement should be atomic or implemented through a Postgres RPC to avoid partial replacement if an insert fails.
- Preview storage: `ai_edit_runs.preview_payload` stores generated itinerary content temporarily. The implementation needs an expiry/cleanup policy to reduce long-term sensitive content retention.
- Stale previews: users can manually edit a day or activity after generating a preview. Context hashes or updated timestamps must block accidental overwrites.
- Unresolved AI places: decide whether full-trip/day AI previews may apply with unresolved non-mapped text-only stops, or whether Apply is blocked until the user selects a Google Place for every stop.
- Day activity counts: current generation schema requires exactly 6 activities, but relaxed/packed editing naturally implies fewer or more stops. Specs should define allowed counts per action before coding.
- Owner route behavior: `/app/itineraries/[id]` currently can show owner controls for signed-in non-owners if RLS permits reading a public itinerary. Fixing this is a prerequisite for AI mutation UI.
- Existing max-day mismatch: code caps date-generated itinerary days at 10 in `lib/itinerary/dates.ts`, while specs/UI/edit rules say 7.
- AI cost and latency: full-trip and day regeneration plus Places resolution can be slow. The modal should handle long-running states, and future entitlement/rate-limit hooks should live server-side.
- Map route line remains straight-line between ordered pins. Reduced-walking AI can use transfer estimates and coordinates for feasibility, but it will not display routed polylines unless a separate map feature is added.
- Activity detail adjustment semantics: "more immersive" likely needs a `notes` or visit-style convention in UI. Current cards show `notes` only when present/selected, so the UX should decide where these suggestions appear.
- Dependency choice: no dialog dependency exists. Use custom modal first, or ask before adding a production dependency such as Radix Dialog.

## Verification Checklist

- [ ] Run `pnpm lint`.
- [ ] Run `pnpm build`.
- [ ] Confirm owner itinerary pages show AI buttons for trip, title, selected day, and activity card scopes.
- [ ] Confirm public shared pages, demo pages, and signed-in non-owner readable pages do not show AI mutation actions.
- [ ] Generate a full-trip preview and confirm no data changes before Apply.
- [ ] Apply a full-trip regeneration and confirm destination, dates, itinerary ID, owner, share state, and favorite state are preserved.
- [ ] Generate title suggestions, apply one, and confirm only `itineraries.title` changes.
- [ ] Regenerate one day and confirm other days remain unchanged.
- [ ] Make one day more relaxed and confirm preview clearly shows removed/replaced/shortened stops before Apply.
- [ ] Make one day more packed and confirm max 8 activities/day is enforced.
- [ ] Try reduce walking with complete coordinate data and confirm route/order/replacement suggestions use current stop context.
- [ ] Try reduce walking with missing coordinate data and confirm the UI reports limited feasibility without breaking.
- [ ] Propose an activity replacement and confirm candidates are Google Places resolved before they can become mapped activities.
- [ ] Apply an activity replacement and confirm day membership and sort order are preserved.
- [ ] Make one stop shorter and confirm place ID, coordinates, address, and provider payload do not change.
- [ ] Make one stop more immersive and confirm only allowed descriptive/duration/notes fields change.
- [ ] Confirm unresolved AI candidates are blocked, marked for place selection, or excluded according to the final product rule.
- [ ] Confirm new/replaced mapped activities receive Google Place details and photo metadata when available.
- [ ] Confirm transfer estimates are recomputed for affected days after full-trip, day, activity replacement, and relevant duration/order/place changes.
- [ ] Confirm map pin numbers, selected-day route line, selected activity state, walking/route chips, day summary, and trip stats refresh after Apply.
- [ ] Confirm stale preview Apply is blocked after the same title/day/activity/trip is edited separately.
- [ ] Confirm invalid AI output is logged as preview failed and shown as a recoverable UI error.
- [ ] Confirm Google Places failure is recoverable and does not persist unvalidated mapped activities.
- [ ] Confirm AI prompts and API keys are never exposed to browser code.
- [ ] Confirm `ai_edit_runs` RLS prevents users from reading or applying previews for itineraries they do not own.
- [ ] Confirm future entitlement hook exists but does not show fake billing or premium gating.
