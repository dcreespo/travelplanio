# Activity Place Editing Flow Implementation Plan

## Summary

Fix activity add/edit so saved activities are backed by valid Google Places data instead of free-text place fields. The current flow lets users type arbitrary place names and addresses, and the server actions only save those text fields. They do not validate a selected Google Place, persist `google_place_id`, coordinates, provider payload, or photo metadata, so new/edited activities can fail to pin on the map and can miss real place images. The corrected flow should mirror the destination creation pattern: users must select a Google Places suggestion for any new activity or any edit that changes the place, and server actions must validate that place ID before writing map/image fields.

## Phase 1: Current Flow Audit and Data Contract

- [ ] Confirm all owner-only activity mutation entry points: inline edit form, add activity form, any future regenerate/add controls, and server actions in `lib/itinerary/mutations.ts`.
- [ ] Document the current broken behavior: `ActivityFields` uses plain `placeName` and `address` inputs, and `addActivityAction` / `updateActivityAction` do not persist `google_place_id`, `latitude`, `longitude`, `provider_payload`, or photo metadata.
- [ ] Define the activity place form contract:
  - `placeQuery` or visible input value
  - `googlePlaceId` hidden field
  - selected place label
  - selected place address/secondary text
  - optional existing activity place ID for unchanged edits
- [ ] Decide validation rules:
  - Adding an activity must require a selected Google Places suggestion.
  - Editing an activity with no existing `google_place_id` must require a selected suggestion before save.
  - Editing an activity with an existing `google_place_id` may save non-place text changes without reselecting the place.
  - If the user changes the place input text away from the selected/current place, the selection must clear and save must be blocked until a new suggestion is selected.
- [ ] Keep public shared and demo itinerary views read-only; no add/edit controls should appear there.

## Phase 2: Shared Activity Place Picker UI

- [ ] Create a reusable client component for activity place selection, such as `ActivityPlaceAutocomplete`.
- [ ] Reuse the existing `/api/places/autocomplete` endpoint and visual patterns from `DestinationAutocomplete`, but tune copy for places/activities instead of destinations.
- [ ] Make the component support an existing selected place for edit forms:
  - initialize from `activity.google_place_id`, `activity.place_name`, and `activity.address`
  - preserve selected state if the user does not modify the place input
  - clear selected state when the typed value no longer matches the selected place description
- [ ] Render hidden form fields expected by server actions:
  - `googlePlaceId`
  - `placeName`
  - `address`
- [ ] Show validation only after submit attempt or failed save, not while the user is still typing casually.
- [ ] Disable or visually block Add/Save when a place selection is required but missing.
- [ ] Replace the plain `Place name` and `Address` inputs in `ActivityFields` with the new activity place picker.
- [ ] Keep title, description, category, duration, activity type, time slot, and notes editable as they are today.
- [ ] Ensure the add activity UI remains responsive on mobile and does not overflow the itinerary panel.

## Phase 3: Server-Side Place Validation and Persistence

- [ ] Add or extend a Google Places helper that fetches full activity place details by place ID, including at least:
  - place ID
  - display name
  - formatted address
  - coordinates
  - minimal provider payload
- [ ] Avoid relying only on the autocomplete label submitted by the browser; treat the submitted `googlePlaceId` as the durable input and validate it server-side.
- [ ] Update `addActivityAction` to require `googlePlaceId`, fetch Google Place Details server-side, and insert:
  - `google_place_id`
  - `place_name`
  - `address`
  - `latitude`
  - `longitude`
  - `provider_payload`
  - existing non-place activity fields
- [ ] Update `updateActivityAction` to:
  - preserve existing place data when no new place is selected and the current activity already has `google_place_id`
  - require and validate a selected `googlePlaceId` if place text changed or the activity previously had no valid Google place
  - update coordinates and provider payload whenever the selected place changes
- [ ] After successful add/update with a valid Google Place ID, call `upsertGooglePlacePhotoForActivity` so the activity image is available like generated itinerary activities.
- [ ] Make server actions fail clearly on invalid/missing selected places instead of silently saving unpinned activities.
- [ ] Preserve owner checks, max 8 activities per day, existing revalidation paths, and public read-only constraints.

## Phase 4: Optimistic UI and Map Sync

- [ ] Update optimistic add/edit patches to include selected place data from the client where safe:
  - place name
  - address
  - optimistic `google_place_id`
  - coordinates only if returned by a safe client route, otherwise rely on refresh after server save.
- [ ] Prefer a small place details API route if optimistic map pin updates should happen immediately after selection; keep Google API keys server-side.
- [ ] If coordinates are only available after server action, show a clear saving/loading state and refresh the itinerary so pins/images appear once the server write completes.
- [ ] Ensure map pins, selected-day route line, walking time separators, dashboard hero image selection, and activity images update after save.
- [ ] Prevent stale map pins when changing an activity's place by clearing selected activity or refreshing selected map points after the mutation.
- [ ] Keep optimistic behavior for purely textual fields where it is already reliable.

## Phase 5: Specs and Cleanup

- [ ] Update `specs/itinerary-planning.md` to state that manual activity add/edit requires selected Google Places suggestions for place-backed activities.
- [ ] Update `specs/application-architecture.md` if a new activity place details API route or component is added.
- [ ] Update `specs/accounts-data-sharing.md` if mutation validation rules need to mention server-side place validation.
- [ ] Update `specs/index.md` with relevant keywords if new route/component behavior is documented.
- [ ] Remove any obsolete plain place/address edit paths that can still save free-text unpinned activities.
- [ ] Keep demo and public shared versions visually aligned but read-only.

## Verification

- [ ] Run `pnpm lint`.
- [ ] Run `pnpm build`.
- [ ] Add an activity by selecting a Google Places suggestion and confirm it saves.
- [ ] Confirm the newly added activity has `google_place_id`, address, coordinates, and provider payload in Supabase.
- [ ] Confirm the new activity appears as a numbered map pin after save.
- [ ] Confirm the selected-day route line and walking time separators update after adding the activity.
- [ ] Confirm the activity image/photo metadata is fetched when Google has a photo.
- [ ] Try to add an activity with arbitrary text such as `dihfiasd` and confirm save is blocked.
- [ ] Edit an existing activity's non-place fields without changing the place and confirm it saves.
- [ ] Edit an existing activity's place by typing a new place and selecting a suggestion; confirm map pin coordinates update.
- [ ] Edit an existing activity's place text without selecting a suggestion and confirm save is blocked.
- [ ] Confirm owner-only edit behavior still does not appear on public shared itinerary pages.
- [ ] Confirm demo itinerary remains read-only and unaffected by the editing flow.
- [ ] Confirm mobile add/edit activity forms remain usable.
