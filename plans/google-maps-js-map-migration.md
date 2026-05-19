# Google Maps JavaScript Map Migration Implementation Plan

## Summary

Replace the current MapLibre/MapTiler/OpenStreetMap/Leaflet map stack with Google Maps JavaScript API for itinerary maps. The new map should preserve the current Travelplanio trip workspace behavior while making native Google POIs visible and clickable in a dark Google map. The implementation should keep server-side Google Places validation/details where privileged data is needed, avoid exposing the server Places key, and remove the unused MapTiler, OpenStreetMap, and Leaflet code because the app is not yet in production.

Key decisions:
- Use Google Maps JavaScript API as the only itinerary map renderer.
- Use a restricted browser key such as `NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY` for map rendering only.
- Keep privileged Place Details, photo metadata, and add-to-trip validation server-side.
- Use Google native POI labels/icons from the base map instead of polling our server for nearby POIs on every viewport move.
- Preserve custom Travelplanio numbered stop markers, selected states, route line, selected activity sync, POI detail card, and add-to-trip behavior.
- Fix center-route behavior as part of the migration by making route fitting deterministic on first load, day change, mobile map tab open, and explicit button click.

## Phase 1: Audit and Provider Setup

- [ ] Audit all current map-related files and imports: `components/itinerary/itinerary-map.tsx`, `components/itinerary/leaflet-itinerary-map.tsx`, `components/itinerary/map-types.ts`, `lib/maps/maptiler-styles.ts`, `app/layout.tsx`, `lib/i18n/dictionaries.ts`, specs, and `package.json`.
- [ ] Confirm whether the existing Google API key can safely be used in the browser; if not, introduce a separate referrer-restricted browser key variable for Google Maps JavaScript API.
- [ ] Document required Google APIs for the browser key: Maps JavaScript API and any marker/map-id requirements; keep server Places APIs on the existing server-only key.
- [ ] Prefer a small internal Google Maps script loader to avoid a new production dependency; ask before adding `@googlemaps/js-api-loader` or any other package.
- [ ] Decide the dark map strategy: use a Google Cloud Map ID with dark styling if available, otherwise apply a local dark `styles` array and lock the map to dark mode.
- [ ] Decide which default Google controls stay visible; keep zoom controls and add the custom Center route control at the top-right near the zoom controls.

## Phase 2: Build the Google Maps Itinerary Renderer

- [ ] Replace the MapLibre implementation inside `ItineraryMap` with a Google Maps implementation that uses the same public component props where possible.
- [ ] Load Google Maps JavaScript API client-side only and avoid SSR crashes.
- [ ] Initialize the map with dark mode only, disabled map type switching, no street-view pegman unless intentionally retained, and `clickableIcons: true` so native Google POIs can be clicked.
- [ ] Render itinerary stops with custom numbered Travelplanio markers using `AdvancedMarkerElement` or an equivalent custom marker approach.
- [ ] Preserve normal and selected marker states: readable white numbers, selected cyan ring/glow, stable marker positioning while panning/zooming.
- [ ] Replace MapLibre route layers with Google Maps `Polyline` rendering using two stacked polylines: a route casing/halo and a bright cyan inner line.
- [ ] Preserve selected-day-only rendering: inactive days must not show pins or route lines.
- [ ] Ensure route data updates cleanly when day changes and old markers/polylines/listeners are removed.
- [ ] Preserve map click behavior that clears selected activity/POI without breaking marker or POI clicks.

## Phase 3: Native Google POIs and Detail Cards

- [ ] Remove viewport-based POI polling from the client map if native Google POIs satisfy discovery; this should stop repeated `/api/places/pois` calls while panning.
- [ ] Handle Google map POI clicks through the Maps click event with `placeId` and `latLng`.
- [ ] Prevent the default Google POI InfoWindow from taking over when a POI is clicked.
- [ ] Fetch selected POI details through a safe server route using `itineraryId` and `placeId` for owner/shared itinerary views.
- [ ] Reuse the existing Travelplanio POI detail card styling for selected POIs: name, address, category, rating, open status/hours, website, phone, Google Maps link, and photo when available.
- [ ] Preserve Add to trip behavior from POI details: one-day trips show direct add, multi-day trips show a scrollable day picker, full days are disabled, and added POIs append to the target day.
- [ ] Preserve owner-only mutation rules: public read-only shared views and demo views must not show active add-to-trip controls.
- [ ] Define demo behavior for POI clicks: either use a safe public/demo detail path with no private data, or show Google POI selection without add-to-trip if opening arbitrary server detail lookup would create an open proxy risk.
- [ ] Keep existing server-side Google Places validation for adding POIs so client-provided place IDs are never trusted for privileged writes.

## Phase 4: Fix Route Centering and Synchronization

- [ ] Implement a single `fitRouteBounds(points, reason)` helper for Google Maps that handles one stop, multiple stops, and no coordinates.
- [ ] Fit the selected-day route automatically after first map initialization, after the map becomes visible, and after Google emits `idle`.
- [ ] Re-fit the selected-day route every time `routeKey` or selected-day points change.
- [ ] Re-fit the route when mobile users switch from Plan to Map, because hidden map containers often initialize with stale dimensions.
- [ ] Make the explicit Center route button call the same helper and verify it works after manual panning.
- [ ] Do not auto-center on every pan or zoom; users must be able to explore freely until day change or explicit Center route.
- [ ] Preserve card-to-map behavior: clicking an activity card selects the marker, highlights the card, and pans/centers appropriately.
- [ ] Preserve map-to-card behavior: clicking a stop marker selects the activity and scrolls the corresponding card into view.
- [ ] Make route fitting robust when the selected day has no valid coordinates or only one mapped stop.

## Phase 5: Remove Old Map Stack

- [ ] Delete `components/itinerary/leaflet-itinerary-map.tsx`.
- [ ] Delete `lib/maps/maptiler-styles.ts`.
- [ ] Remove `maplibre-gl`, `leaflet`, `react-leaflet`, and `@types/leaflet` from `package.json` and lockfile.
- [ ] Remove `maplibre-gl/dist/maplibre-gl.css` and `leaflet/dist/leaflet.css` imports from `app/layout.tsx`.
- [ ] Remove `NEXT_PUBLIC_MAPTILER_KEY`, `NEXT_PUBLIC_MAP_STYLE_URL`, `NEXT_PUBLIC_MAPTILER_DARK_STYLE`, and `NEXT_PUBLIC_MAP_PROVIDER` references from app code and docs.
- [ ] Remove MapLibre, MapTiler, OpenStreetMap, and Leaflet-specific dictionary copy and fallback messages.
- [ ] Remove old MapLibre popup CSS and unused helper functions after the Google map replacement is stable.
- [ ] Keep route handlers that are still needed for Google POI details, Google photo proxying, and POI add-to-trip validation.

## Phase 6: Shared, Demo, and Documentation Updates

- [ ] Verify the Google map renderer is used consistently by owner itinerary pages, public shared itinerary pages, and the `/demo/rome` page where convenient.
- [ ] Ensure public read-only shared itineraries show the improved map, visible Google POIs, route, and stop markers without owner-only actions.
- [ ] Ensure demo itinerary still uses local optimized images and read-only controls while using the Google map for route and POI display if safe.
- [ ] Update `specs/itinerary-planning.md` to describe Google Maps JavaScript API as the map provider, native Google POI behavior, custom route/marker behavior, and center-route behavior.
- [ ] Update `specs/application-architecture.md` and `specs/index.md` to remove MapLibre, MapTiler, OpenStreetMap, and Leaflet as current architecture.
- [ ] Update any README, AGENTS, or environment documentation that references MapTiler or Leaflet.
- [ ] Keep the existing note that convenient trip-view changes should apply to owner, shared, and demo views.

## Verification

- [ ] Run `pnpm lint`.
- [ ] Run `pnpm build`.
- [ ] Verify no MapLibre, MapTiler, OpenStreetMap tile URL, Leaflet, or `NEXT_PUBLIC_MAPTILER_*` references remain in production app code.
- [ ] Verify the map renders in dark Google Maps mode only.
- [ ] Verify native Google POIs are visible on the map near a real itinerary route.
- [ ] Click a native Google POI and confirm the Travelplanio POI card opens instead of a default Google InfoWindow.
- [ ] Add a selected POI to a one-day trip and confirm it appends as the last activity.
- [ ] Add a selected POI to a different day through the day picker and confirm full days are disabled.
- [ ] Verify the selected-day route centers on initial trip load.
- [ ] Verify the selected-day route centers when switching days.
- [ ] Verify manual panning does not snap back until the Center route button is clicked or the day changes.
- [ ] Verify the Center route button works after manual panning.
- [ ] Verify card-to-marker and marker-to-card selection still work.
- [ ] Verify owner itinerary, public shared itinerary, and demo itinerary map behavior.
- [ ] Verify mobile Plan/Map switching does not produce blank maps or stale route bounds.
- [ ] Verify server-only Google Places keys are not exposed to client code or the browser bundle.
