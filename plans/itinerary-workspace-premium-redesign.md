# Itinerary Workspace Premium Redesign Implementation Plan

## Summary

Rebuild the itinerary detail page into a premium Travelplanio workspace with a planning-first itinerary panel and a supporting MapLibre/MapTiler map. The implementation must preserve real Supabase-backed itinerary data, owner/public sharing behavior, existing server actions, MapTiler/MapLibre setup, Leaflet fallback, and local default imagery. The current shell already filters visible cards by selected day, but the current map builds points across all days; the central technical change is to make selected-day state drive both the itinerary panel and the map data contract.

## Phase 1: State, Data, and Interaction Model

- [x] Audit `components/itinerary/v0-itinerary-shell.tsx`, `components/itinerary/itinerary-map.tsx`, `components/itinerary/leaflet-itinerary-map.tsx`, and `components/itinerary/types.ts` before implementation.
- [x] Define one shared selected-day state in the itinerary shell using a stable day ID or sorted day index.
- [x] Define one shared selected-activity state using the real activity ID.
- [x] Derive `sortedDays`, `currentDay`, `currentActivities`, day metadata, and selected-day map points from the real `ItineraryViewModel`.
- [x] Reset selected activity when the selected day changes unless the same activity still exists in the selected day.
- [x] Keep all data derivation typed and local to the itinerary workspace, without replacing Supabase data with static arrays.
- [x] Identify which controls are real today: favorite, share, delete itinerary, activity update/delete/add/reorder, refresh places.
- [x] Classify all unsupported controls as placeholder-only and ensure the implementation never wires them to mutating actions.

## Phase 2: Day-Scoped Map Contract

- [x] Refactor `ItineraryMap` so it accepts explicit selected-day map data instead of deriving points from every itinerary day internally.
- [x] Extend `MapPoint` to include enough metadata for synchronization, such as `activityId`, `dayId`, `stopIndex`, `timeSlot`, and optional category/type.
- [x] Build map points only from the selected day's activities with valid coordinates.
- [x] Number pins by selected-day stop order, starting at `1` for each selected day.
- [x] Ensure the route line connects only selected-day points in visible card order.
- [x] Fit map bounds to selected-day points whenever the selected day changes.
- [x] If the selected day has one valid point, center/fly to that point with a useful zoom.
- [x] If the selected day has no valid coordinates, keep the map mounted when possible and show a graceful empty/fallback state.
- [x] Preserve `NEXT_PUBLIC_MAP_PROVIDER=leaflet` fallback behavior with the same selected-day points contract.
- [x] Preserve MapTiler style resolution via `resolveMapTilerStyleUrl`.
- [x] Do not add new map providers or expose privileged keys.

## Phase 3: Map Layer and Listener Cleanup

- [x] Update MapLibre marker rendering so old selected-day markers are removed before new markers are added.
- [x] Update route source/layer data on day change instead of accumulating duplicate sources or layers.
- [x] Ensure route casing and route layers are added once per map style load and updated afterward.
- [x] Clean up marker click listeners, popup references, and map event listeners on dependency changes and unmount.
- [x] Handle style reloads by rebuilding selected-day route and markers after `style.load`.
- [x] Keep map resize handling and zero-size diagnostics from the current implementation.
- [x] Ensure map containers have stable desktop and mobile dimensions before initialization.

## Phase 4: Card-to-Map and Map-to-Card Synchronization

- [x] When an activity card is clicked, set `selectedActivityId`.
- [x] Pass `selectedActivityId` to the map so the matching pin is visually highlighted.
- [x] On card selection, pan or fly the map to the matching activity when it has coordinates.
- [x] Open the matching popup if the current MapLibre/Leaflet implementation can support it cleanly.
- [x] When a map pin is clicked, call back to the shell with the activity ID.
- [x] Highlight the matching activity card from map selection.
- [x] Scroll the matching card into view in the itinerary panel using refs keyed by real activity IDs.
- [x] Keep selected state accessible with text, border, and icon/state changes, not color alone.
- [x] Add hover synchronization only if it stays simple and does not create noisy map/card behavior.

## Phase 5: Premium Workspace Layout

- [x] Rework `V0ItineraryShell` into a two-panel desktop workspace with a primary itinerary panel and supportive map panel.
- [x] Make the left panel wide enough for readable planning content, avoiding a cramped dashboard feel.
- [x] Keep the map full-height or sticky on desktop where it works cleanly.
- [x] Improve the trip header hierarchy with back link, title, destination, date/flexible-date text, and high-level metadata.
- [x] Keep owner controls in the header: favorite, share, delete/more, and an edit-mode entry point.
- [x] Hide owner-only controls in `readonly` public views.
- [x] Add a clear read-only indicator for public shared itineraries.
- [x] Keep share behavior and public URL behavior unchanged.
- [x] Keep default local travel imagery in cards where real images are unavailable.
- [x] Avoid remote placeholder image dependencies.

## Phase 6: Day Selector and Day Summary

- [x] Build day selector tabs from real sorted days.
- [x] Make day tabs keyboard-accessible with clear selected state.
- [x] Keep Add Day as placeholder UI if day creation is not implemented, and ensure it does not mutate data.
- [x] Add day summary area with day title, date/flexible day label, stop count, and available day summary text.
- [x] Show approximate duration only from available persisted data or simple clear calculation; do not invent unsupported travel-time data.
- [x] If walking/transit gaps are placeholders, label them visually as estimates or omit them until real data exists.

## Phase 7: Activity Timeline Cards

- [x] Redesign selected-day activities as compact but readable timeline cards.
- [x] Preserve ordered rendering by `sort_order`.
- [x] Include time slot, title, description, category/type, duration, notes, and address/location where available.
- [x] Differentiate activities and meal stops with icon/accent treatments.
- [x] Add transit/walking separators only if they are visually clear and not presented as precise persisted data unless available.
- [x] Use selected-card states that match selected map pins.
- [x] Keep buttons semantic and keyboard-focusable.
- [x] Keep card text from overlapping imagery or controls on mobile and desktop.

## Phase 8: View Mode and Edit Mode

- [x] Add a single-page mode state: `view` by default and `edit` for owner editing.
- [x] In view mode, hide heavy editing controls and drag handles so the page feels stable and presentation-quality.
- [x] In edit mode, show a clear editing state in the header and panel.
- [x] Reveal only implemented editing controls: activity update, activity delete, add activity, and reorder if the existing server actions/UI can be safely reconnected.
- [x] Preserve immediate-persist behavior for existing actions unless staged Save/Cancel is intentionally added.
- [x] If edits are immediate, make that clear in the edit-mode UI.
- [x] Keep duplicate, regeneration, premium, export, collaborator, and subscription controls hidden or clearly placeholder-only until real behavior exists.
- [x] Ensure placeholder controls never call mutating server actions.
- [x] Avoid creating a separate edit route unless implementation discovers an existing architecture requirement.

## Phase 9: Responsive Behavior

- [x] Desktop: render side-by-side planning panel and map, with the itinerary content primary.
- [x] Tablet: preserve access to both plan and map without making either unusably narrow.
- [x] Mobile: avoid split-screen; use itinerary-first layout with a map preview, sticky Plan/Map tabs, or a map toggle.
- [x] Ensure mobile day tabs remain horizontally scrollable and keyboard/touch usable.
- [x] Ensure map controls do not overlap headers, tabs, activity cards, or browser safe areas.
- [x] Ensure selected activity and selected day states are visible on mobile.
- [x] Keep public read-only mobile layout usable without owner controls.

## Phase 10: Public Read-Only and Ownership Rules

- [x] Preserve `/app/itineraries/[id]` owner behavior.
- [x] Preserve `/itineraries/[id]` public read-only behavior and `is_public` guard.
- [x] Ensure public/non-owner users cannot see controls that imply mutation.
- [x] Keep share copy/link controls available where appropriate without exposing owner-only visibility toggles to public viewers.
- [x] Keep favorite/delete/edit/add/reorder/regenerate controls owner-only.
- [x] Preserve ownership checks in all server actions.
- [x] Avoid relying on client state for authorization.

## Phase 11: Specs and Design Updates

- [x] Update `specs/itinerary-planning.md` with day-scoped map behavior, selected activity sync, view/edit modes, and responsive workspace behavior.
- [x] Update `specs/application-architecture.md` with the new itinerary workspace component boundaries and selected-day map contract.
- [x] Update `specs/accounts-data-sharing.md` only if ownership or read-only behavior changes; otherwise note that existing behavior is preserved.
- [x] Update `specs/index.md` keywords for day-scoped map, card-pin sync, view/edit mode, and premium itinerary workspace.
- [x] Update `DESIGN.md` with the new itinerary workspace layout architecture and visual direction.

## Phase 12: Verification

- [x] `pnpm lint` passes, or the local `.\\node_modules\\.bin\\eslint.CMD .` fallback passes if Corepack blocks pnpm.
- [x] `pnpm build` passes, or the local `.\\node_modules\\.bin\\next.CMD build` fallback passes if Corepack blocks pnpm.
- [x] Run relevant tests if any exist.
- [ ] Browser-check desktop owner itinerary layout.
- [ ] Browser-check mobile owner itinerary layout.
- [x] Browser-check public read-only itinerary layout.
- [ ] Verify selecting Day 1 shows only Day 1 cards, pins, route line, and bounds.
- [ ] Verify selecting Day 2 removes Day 1 pins/route and shows only Day 2 cards, pins, route line, and bounds.
- [ ] Verify inactive-day pins are not displayed.
- [ ] Verify clicking an activity card selects and highlights the matching map pin.
- [ ] Verify clicking a map pin selects and scrolls to the matching card.
- [ ] Verify selected-day map fallback when no activities have valid coordinates.
- [ ] Verify one-activity selected day centers correctly and does not show a broken route.
- [ ] Verify multi-day, flexible-date, and missing-coordinate itineraries.
- [ ] Verify existing favorite, share, delete itinerary, and public sharing behaviors still work.
- [x] Verify owner-only actions are hidden from public read-only users.
- [x] Verify placeholder controls do not mutate data.
- [ ] Verify no server-only secrets are exposed to client code.

## Completion Report Checklist

- [x] Summarize what changed.
- [x] List touched files.
- [x] Explain how selected-day map behavior is implemented.
- [x] List preserved behaviors.
- [x] List verification commands run.
- [x] List manual checks completed.
- [x] Call out any checks that could not be run.
