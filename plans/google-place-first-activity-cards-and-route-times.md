# Google Place First Activity Cards and Route Times Implementation Plan

## Summary

Rework the itinerary workspace so activities are treated as Google Place-backed stops rather than manually edited content blocks. Owners will be able to add a place, delete a stop, reorder stops, edit trip/day-level metadata, and add/delete days, but activity details such as name, address, category, rating, opening hours, phone, website, photo, and map link will come from Google Places wherever available. The global "Editing mode" will be removed in favor of contextual owner controls: hover-only on desktop and always visible on mobile. The same visual and behavioral changes must apply to owner itinerary pages, public read-only shared pages, and the static demo itinerary, with mutating controls hidden outside owner views.

For travel time between stops, replace coordinate-only walking estimates with server-side Google route estimates. Prefer Google Routes API Compute Routes over Distance Matrix because Distance Matrix is currently documented as Legacy while Routes API supports walking, transit, and driving route calculations.

References used for API planning:
- Google Routes API Compute Routes: https://developers.google.com/maps/documentation/routes/overview
- Google Distance Matrix API Legacy status: https://developers.google.com/maps/documentation/distance-matrix/distance-matrix
- Google Places place fields: https://developers.google.com/maps/documentation/places/web-service/reference/rest/v1/places

## Phase 1: Data Contract, Specs, and Provider Field Audit

- [ ] Audit the current persisted activity shape in `activities`, `activity_place_images`, `lib/itinerary/schema.ts`, `lib/itinerary/queries.ts`, and `components/itinerary/types.ts`.
- [ ] Define a shared `PlaceSnapshot` / `ActivityPlaceDetails` contract used by generated activities, manually added activities, map POIs, public shared views, and demo data.
- [ ] Keep `activities` as the primary stop table; do not introduce a separate user-facing "places" table unless a concrete duplication/performance problem appears.
- [ ] Use the existing `activities.provider_payload` jsonb field as the durable Google Place details snapshot for card rendering. This avoids duplicating many provider-specific columns while keeping the current model flexible.
- [ ] Extend read queries to select `provider_payload` for itinerary activities, because the current view model query only selects display fields plus image metadata.
- [ ] Confirm which requested fields are directly available from Google Places:
  - place name/title
  - formatted address/location
  - coordinates
  - primary/display type and full place types
  - rating and review count
  - regular opening hours and open-now state
  - phone number
  - website URL
  - Google Maps URL
  - photo resource and attribution
  - editorial summary if available
- [ ] Explicitly handle fields Google Places does not reliably expose, especially "people typically spend time here"; display it only if a provider field exists, otherwise keep the existing itinerary suggested duration or omit the row.
- [ ] Decide the minimal database change needed:
  - Keep richer Google place data in `activities.provider_payload`.
  - Keep activity photos in `activity_place_images`.
  - Add explicit columns only if a field is queried independently from the card payload.
  - Add a normalized transfer estimate table for Google route durations, because transfer times are pair/order-specific and should not be embedded into either activity row.
- [ ] Add a migration for a new route-time cache table, tentatively `activity_transfer_estimates`, with fields such as:
  - `id uuid primary key`
  - `itinerary_id uuid not null references itineraries(id) on delete cascade`
  - `day_id uuid not null references itinerary_days(id) on delete cascade`
  - `from_activity_id uuid not null references activities(id) on delete cascade`
  - `to_activity_id uuid not null references activities(id) on delete cascade`
  - `travel_mode text not null check (travel_mode in ('walking', 'transit', 'driving'))`
  - `duration_seconds integer not null check (duration_seconds > 0)`
  - `distance_meters integer`
  - `provider text not null default 'google_routes'`
  - `provider_payload jsonb`
  - `calculated_at timestamptz not null default now()`
  - `unique (itinerary_id, day_id, from_activity_id, to_activity_id)`
- [ ] Add indexes for `activity_transfer_estimates(day_id)`, `activity_transfer_estimates(itinerary_id)`, and the unique consecutive-pair lookup.
- [ ] Add RLS and grants for `activity_transfer_estimates` matching activities:
  - owners can select/insert/update/delete transfer estimates through the parent itinerary
  - anyone can select transfer estimates only for public itineraries
  - no public insert/update/delete permissions
- [ ] Keep existing activity columns such as `title`, `description`, `category`, `activity_type`, `time_slot`, and `estimated_duration_minutes` for now because AI generation and existing saved rows still use them as fallback/context, but stop exposing manual activity editing for those fields.
- [ ] Decide whether to add lightweight freshness metadata such as `provider_payload_updated_at` to `activities`; if not added, include `fetchedAt` inside the JSON snapshot and treat stale-refresh as a helper concern.
- [ ] Update `specs/itinerary-planning.md` to reflect the new owner interaction model: no global edit mode, no activity detail editing, Google-place-only activity add, contextual delete/reorder, and Google route travel times.
- [ ] Update `specs/accounts-data-sharing.md` to clarify that public/shared users see the same cards and map detail surfaces but never mutating owner controls.
- [ ] Update `specs/application-architecture.md` for any new Google Routes helper, route-time cache, or simplified activity-add component.
- [ ] Update `specs/index.md` keywords if new route-time, place snapshot, or contextual editing terms are added.

## Phase 2: Google Place Enrichment and Activity Creation Flow

- [ ] Refactor Google Places helpers in `lib/places/google.ts` so one server-side details helper returns the full place snapshot needed by cards and POI detail sheets.
- [ ] Reuse that helper for:
  - itinerary AI generation enrichment
  - manual place-only activity addition
  - map POI detail cards
  - add-POI-to-trip persistence
  - selected activity detail display
- [ ] Replace the current add-activity form with a place-only control:
  - visible Google Places search input
  - hidden selected `googlePlaceId`
  - no title, description, category, duration, time slot, or address fields
  - save blocked until a valid place is selected
  - suggestions scoped to the trip destination/city
- [ ] Remove activity edit UI and server-facing form paths for editing title, description, category, duration, time slot, place name, and address.
- [ ] Keep activity deletion and same-day drag-and-drop reorder as the only activity mutation controls besides adding a new place.
- [ ] Update `addActivityAction` to accept only itinerary/day/place inputs, re-fetch Google Place Details server-side, validate ownership and city proximity, enforce max 8 activities/day, and persist the enriched place-backed activity.
- [ ] Update `addPoiToTripAction` to use the same insertion/enrichment path as manual add, so POIs and manually added places create identical persisted activities.
- [ ] Update AI generation saving so generated activities also flow through the same enrichment path where practical; generated JSON can still provide intent, meal/activity type, and suggested duration, but Google details become the card source of truth.
- [ ] Ensure stale image metadata is never reused when a new activity place is created; upsert Google photo metadata for the selected place immediately after insert.
- [ ] After activity add/delete/reorder, invalidate or recompute the affected day's `activity_transfer_estimates` rows so the UI never shows transfer times for stale activity pairs.
- [ ] Keep all Google Places API keys server-side except the browser-safe Maps JavaScript key.

## Phase 3: Activity Cards, Day Controls, and Interaction Model

- [ ] Redesign activity cards around provider-backed place details rather than editable text:
  - prominent photo with attribution
  - place name
  - type/category chips from Google place types
  - address/location
  - rating and review count when available
  - opening status and first useful opening-hours line
  - phone and website links when available
  - Google Maps link
  - suggested visit duration only when available from provider data or existing itinerary generation data
- [ ] Remove the global edit-mode banner, edit-mode toggle state, and edit-only visual treatment from `V0ItineraryShell`.
- [ ] Make owner controls contextual:
  - desktop activity drag handle visible on hover/focus
  - desktop activity delete visible on hover/focus with two-click confirmation
  - mobile activity drag/delete controls always visible
  - no up/down move buttons
  - no activity edit button
- [ ] Keep dnd-kit drag-and-drop for same-day reordering and ensure keyboard/focus behavior remains accessible.
- [ ] Add a robust two-click delete reset rule: if the next click is not the matching confirm-delete button, the control returns to its normal delete state.
- [ ] Apply the same hover/focus treatment to trip title and day cards:
  - title edit appears only on hover/focus on desktop, visible on mobile
  - day edit/delete appears only on hover/focus on desktop, visible on mobile
  - day delete uses two-click confirmation and respects min 1 day
- [ ] Keep add day owner-only and visually aligned with the day rail; reveal desktop scroll affordances for the day rail only on hover/focus, while mobile keeps touch scrolling.
- [ ] Ensure public shared and demo itinerary views use the same activity card layout but hide all owner-only add/delete/reorder/edit controls.
- [ ] Update demo data to include enough static provider-like details for the new cards without requiring authentication or Supabase writes.

## Phase 4: POI and Selected Place Detail Cards

- [ ] Unify selected POI and selected itinerary activity map detail UI into one `PlaceDetailsCard` component.
- [ ] When a POI marker is clicked, do not render partial details as if complete. Either:
  - render a full skeleton card until the place details request completes, or
  - render cached complete details immediately if already available.
- [ ] Cache selected place details in client state by `placeId` to avoid flicker when reopening the same POI/activity card.
- [ ] Show the same rich place details for an itinerary activity marker as for a native Google POI.
- [ ] If the selected place is already in the selected day's itinerary, show `Remove from trip` for owners instead of `Add to trip`.
- [ ] If the selected place is in another day, show that state clearly and still allow owner decisions only where safe.
- [ ] Keep add-to-trip day picker behavior:
  - one day: direct add button, no arrow
  - multiple days: split button with day picker
  - days at 8 activities disabled
  - picker scrollable when many days exist
- [ ] Fix split-button height/alignment so the primary add button and dropdown arrow share one consistent height.
- [ ] On mobile, render POI/activity place details as a bottom sheet with:
  - handle
  - safe-area padding
  - max-height and internal scroll
  - sticky close/action area if needed
  - no overlap with map controls or plan/map tabs
- [ ] Preserve read-only behavior: public shared/demo users can inspect place details but cannot add/remove trips unless explicitly owner-authorized.

## Phase 5: Center Route and Map Camera Behavior

- [ ] Audit every camera-moving call in `components/itinerary/itinerary-map.tsx`, especially route fit, selected activity pan, selected POI pan, map idle/load callbacks, and mobile map reveal callbacks.
- [ ] Replace multi-step fit logic that causes zoom-in/zoom-out with a single deterministic route fit per route key:
  - first map load with valid selected-day points
  - selected day change
  - mobile map tab reveal
  - explicit Center route button
- [ ] Ensure marker updates, POI details loading, selected activity details loading, and route polyline redraws do not trigger additional route fits.
- [ ] Clamp overly aggressive zoom after fitting bounds so short routes do not zoom too far in.
- [ ] Respect manual panning after the initial/day-change fit; do not snap back until the user clicks Center route.
- [ ] Keep the Center route button at the top-right, visually grouped near Google zoom controls, and make it call the same single fit helper.
- [ ] On selected activity click, pan gently to the stop without changing zoom unless the stop is outside the visible bounds.
- [ ] Add logging-free internal guards for zero-sized containers so the map waits for layout instead of fitting repeatedly.

## Phase 6: Google Route-Based Transfer Times

- [ ] Add a server-side Google Routes helper for consecutive activity pairs using `computeRoutes`.
- [ ] Use a minimal field mask for transfer estimates, such as duration, static duration, distance meters, travel mode, and optionally polyline only if future routed polylines are needed.
- [ ] Add a cache/persistence strategy so route estimates are not requested on every render:
  - store the selected best mode in `activity_transfer_estimates`
  - key by itinerary ID, day ID, from activity ID, and to activity ID
  - invalidate/recompute when activities are added, deleted, reordered, or place IDs/coordinates change
  - demo route times remain static local data
- [ ] Implement travel-mode selection:
  - request walking first
  - if walking is 30 minutes or less, show walking
  - if walking is over 30 minutes, request transit
  - if transit is available and 90 minutes or less, show transit
  - if transit is unavailable or over 90 minutes, request driving
  - fall back to the best available mode, then to the existing coordinate estimate if Google route data fails
- [ ] Render separators as mode-aware transfer chips, for example:
  - "Approx 12 min walk"
  - "Approx 28 min by transit"
  - "Approx 18 min drive"
- [ ] Update trip and day approximate total time to include the selected transfer estimate durations instead of coordinate-only walking estimates when available.
- [ ] Keep route-time failures non-blocking; missing transfer estimates should not break activity cards, map rendering, or persistence.
- [ ] Review billing/quota impact and avoid computing all possible mode combinations unless thresholds require it.
- [ ] Update `getItineraryViewModel` or an adjacent query helper to fetch transfer estimates for the requested itinerary and attach them to day/card view models without client-side waterfall requests.

## Phase 7: Cleanup, Removal, and Consistency Pass

- [ ] Remove obsolete activity edit components, fields, server action branches, optimistic patches, and copy that imply free-form activity editing.
- [ ] Remove "Editing mode" copy and related visual states from owner itinerary UI.
- [ ] Keep trip title/day metadata editing paths if still wanted, but make them contextual and owner-only.
- [ ] Ensure dashboard, owner itinerary, shared read-only itinerary, and demo itinerary all use the same activity card and place image/display primitives where applicable.
- [ ] Ensure public/shared pages never call owner-only mutations and never expose add/delete/reorder controls.
- [ ] Ensure mobile layouts keep controls visible, tap targets large enough, and bottom sheets above the map.
- [ ] Update any tests or fixtures that assume editable activity title/description fields exist.

## Verification

- [ ] Run `pnpm lint`.
- [ ] Run `pnpm build`.
- [ ] Open an owner itinerary on desktop and confirm there is no global editing banner or edit-mode toggle.
- [ ] Confirm owner activity cards show Google-backed details where available: location, type, rating, hours, phone, website, Google Maps link, photo, and attribution.
- [ ] Confirm unavailable provider fields are omitted or shown as skeleton/loading only while fetching, not as fake data.
- [ ] Add an activity by selecting only a Google Places result and confirm it saves as the last stop with coordinates, image metadata, map pin, and provider payload.
- [ ] Try adding an activity without selecting a place and confirm it is blocked.
- [ ] Reorder activities with drag-and-drop and confirm route order, card order, transfer times, and map pin numbers update.
- [ ] Delete an activity with two-click confirmation and confirm clicking elsewhere resets the confirmation state.
- [ ] Confirm up/down buttons and activity edit buttons are gone.
- [ ] Confirm day title/edit/delete controls appear on hover/focus on desktop and remain visible on mobile.
- [ ] Confirm day delete uses two-click confirmation and min 1 day enforcement.
- [ ] Confirm day rail scroll affordance appears only on hover/focus on desktop and remains usable on mobile.
- [ ] Click a native Google POI and confirm a skeleton appears until full details are available, then the complete detail card renders without progressive flicker.
- [ ] Click an itinerary marker and confirm it opens the same rich place detail card with `Remove from trip` for owner views when already added.
- [ ] Confirm POI/activity detail card uses a bottom sheet on mobile.
- [ ] Confirm the Center route button performs one stable route fit without zoom bounce.
- [ ] Confirm initial load, day change, and mobile map reveal center the route once without preventing manual map movement afterward.
- [ ] Confirm transfer separators use Google route estimates and choose walking/transit/driving according to thresholds.
- [ ] Confirm route estimate failures fall back gracefully.
- [ ] Confirm `activity_transfer_estimates` rows are inserted/recomputed after activity add, delete, and reorder.
- [ ] Confirm public shared itinerary views can read transfer estimates only when the itinerary is public.
- [ ] Confirm non-owners cannot mutate `activity_transfer_estimates` directly or indirectly.
- [ ] Confirm public shared itinerary views use the same cards and detail UI but expose no owner controls.
- [ ] Confirm `/demo/rome` uses the same read-only card/detail UI and static/demo-safe route times.
- [ ] Confirm no server-only Google Places or Routes keys are exposed in browser-visible code.
