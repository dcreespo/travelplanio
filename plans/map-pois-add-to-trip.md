# Map POIs and Add to Trip Implementation Plan

## Summary

Add an owner-focused POI exploration layer to the existing Travelplanio itinerary map without replacing MapLibre/MapTiler. The map will show nearby Google Places POIs for the current trip area, allow users to inspect a selected POI in a dark Travelplanio detail card, and add the POI as a persisted activity at the end of a selected day. Google Places calls stay server-side, existing day/activity limits are enforced, and public/demo/read-only views stay non-mutating.

## Phase 1: Data Contract and Server APIs

- [ ] Define a typed `MapPoi` model with `placeId`, name, category/type labels, formatted address, coordinates, rating/user rating count, opening-hours summary, phone, website/url, Google Maps URI, photo metadata, and optional duration hint.
- [ ] Extend `lib/places/google.ts` with server-side helpers for POI discovery near the current selected-day map area or destination center, using minimal Google Places field masks and avoiding unnecessary expensive fields.
- [ ] Add a server route such as `app/api/places/pois/route.ts` that accepts validated map context (`itineraryId`, selected day, center/bounds/radius, optional category/search query) and returns safe POI summaries.
- [ ] Add a server route or helper for POI details by `placeId`, requesting richer fields only when a user clicks a POI, including opening hours, website, phone, photos, and Google Maps URI.
- [ ] Ensure all Google Places keys remain server-only and no route can be used as an open proxy for arbitrary external requests.
- [ ] Add rate/error handling for empty results, quota failures, invalid places, and network failures; the map should degrade with a quiet empty state rather than breaking the itinerary.
- [ ] Decide whether POI photo metadata is only used transiently in the detail card or also persisted immediately when the POI is added to the trip.

## Phase 2: Map POI Layer

- [ ] Extend `ItineraryMap` props with optional POI support: `pois`, `selectedPoiId`, `onSelectPoi`, `onClearPoi`, and loading/error states while preserving existing selected-day route pins.
- [ ] Add a separate MapLibre marker/source layer for POIs so itinerary stop markers and route lines remain visually primary.
- [ ] Style POI markers in the Travelplanio dark premium theme with a smaller/supportive visual treatment distinct from numbered itinerary pins.
- [ ] Add marker cleanup/update logic so POI markers do not duplicate on map pan, day switch, or component rerender.
- [ ] Add map move/zoom handling with debounce so POIs can refresh based on visible bounds without excessive server calls.
- [ ] Avoid rendering too many POIs at once; cap results and consider simple clustering or “search this area” behavior if the first result set feels noisy.
- [ ] Preserve map click-to-unfocus behavior for selected activities and ensure clicking a POI selects the POI rather than clearing everything immediately.
- [ ] Keep the Leaflet fallback either POI-free with a graceful message or implement an equivalent minimal marker layer if it is straightforward.

## Phase 3: POI Detail Card UI

- [ ] Add a `PoiDetailsCard` component rendered over the map or in the existing selected-stop overlay area with dark Travelplanio styling, not a white Google-style panel.
- [ ] Show core POI information: name, category chips, rating/review count if available, address, current/opening hours summary, phone, website, Google Maps link, and photo/attribution when available.
- [ ] Keep the card compact but scrollable if details overflow, especially on desktop map panels and mobile map mode.
- [ ] Add loading skeleton state while details are fetched after clicking a POI.
- [ ] Add an explicit close/unfocus control and support clearing the selected POI by clicking elsewhere on the map.
- [ ] Ensure selected itinerary activity state and selected POI state are mutually understandable; selecting a POI should not imply it is already part of the trip.
- [ ] Use accessible buttons/links, visible focus states, and readable contrast for the detail card.

## Phase 4: Add to Trip Persistence

- [ ] Add a dedicated owner-only server action such as `addPoiToTripAction` that accepts `itineraryId`, `dayId`, and `googlePlaceId`, then re-fetches Google Place details server-side before saving.
- [ ] Reuse existing ownership checks, destination proximity validation, max 8 activities/day enforcement, and end-of-day `sort_order` insertion logic.
- [ ] Persist the POI as a normal activity with title, description/category defaults, place name, address, coordinates, Google Place ID, provider payload, and photo metadata via `upsertGooglePlacePhotoForActivity`.
- [ ] Choose sensible defaults for new POI activities: `activity_type` derived from place type when possible, `time_slot` defaulting to afternoon unless the selected day context gives a better choice, and duration blank or a conservative default only if provider data supports it.
- [ ] Make the add action optimistic where possible: append a lightweight activity placeholder to the selected day immediately, then refresh to pick up persisted details/photos.
- [ ] Prevent duplicate accidental submissions with pending state and disable add controls while the action is in flight.
- [ ] Confirm public/shared/demo/read-only itinerary views can inspect POIs if desired but never see active add-to-trip controls unless the user owns the itinerary.

## Phase 5: Day Picker UX for Add to Trip

- [ ] Build an `AddPoiToTripButton` with a primary action plus dropdown arrow only when more than one day exists.
- [ ] If there is exactly one day, render a single `Add to trip` button with no dropdown arrow.
- [ ] If multiple days exist, the primary button adds to the current selected day when it has capacity; the arrow opens a scrollable day menu.
- [ ] In the day menu, show day labels and compact metadata such as weekday/flexible and current stop count.
- [ ] Disable days with 8 activities and label them as full; do not let disabled days submit.
- [ ] Keep the menu scrollable for many days and visually aligned with the existing day-tab/dropdown design.
- [ ] If every day is full, disable the add action and show a clear message such as “All days are full.”
- [ ] After adding, close the POI card/dropdown, update the selected day if the user added to a different day, and scroll/select the newly added activity after refresh if practical.

## Phase 6: Specs, Security, and Performance

- [ ] Update `specs/itinerary-planning.md` to document map POI discovery, POI details, owner-only add-to-trip behavior, day capacity handling, and read-only restrictions.
- [ ] Update `specs/application-architecture.md` with the new POI API route/helper responsibilities and MapLibre POI layer contract.
- [ ] Update `specs/index.md` keywords for POIs, Google Places details, and add-to-trip.
- [ ] Review Google Places field masks and caching strategy so the map does not repeatedly fetch expensive POI details for the same selected place.
- [ ] Ensure no privileged Google Places key or raw unrestricted URL proxy behavior reaches client code.
- [ ] Confirm RLS/server actions still enforce itinerary ownership for all mutating add-to-trip operations.

## Verification

- [ ] Run `pnpm lint`.
- [ ] Run `pnpm build`.
- [ ] Open an owner itinerary with valid mapped activities and confirm POIs appear on the map without replacing itinerary pins or route.
- [ ] Click a POI and confirm the detail card shows name, location, opening hours when available, links, photo/attribution when available, and clear loading/error states.
- [ ] Add a POI to the current selected day and confirm it appears as the last activity, persists after refresh, has coordinates, and receives photo metadata when available.
- [ ] Add a POI to a different day through the dropdown and confirm it is appended to that day and map/day switching still works.
- [ ] Confirm the dropdown arrow is hidden for one-day trips.
- [ ] Confirm days with 8 activities are disabled in the dropdown and cannot be selected.
- [ ] Confirm the day dropdown remains usable and scrollable with many days.
- [ ] Confirm public shared/read-only views do not expose active add-to-trip controls.
- [ ] Confirm mobile map mode keeps the POI card, dropdown, map controls, and plan/map toggle usable without overlap.
- [ ] Confirm repeated map pans/clicks do not leak markers, duplicate POIs, or spam server requests.
