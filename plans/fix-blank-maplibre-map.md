# Fix Blank MapLibre Map Implementation Plan

## Summary

Diagnose and fix the blank MapLibre map so itinerary pages render an interactive map with visible base tiles, correct sizing, valid center/zoom behavior, and activity pins when coordinate data exists.

## Tasks

- [x] Reproduce the blank map locally and capture browser console, network, and layout symptoms.
- [x] Identify the MapLibre component and all itinerary pages or layouts that render it.
- [x] Verify MapLibre CSS is loaded globally or imported where the map component runs.
- [x] Check that the map container and parent layout have explicit non-zero height on desktop and mobile.
- [x] Validate the map style URL, tile source configuration, environment variables, and any required attribution or token settings.
- [x] Confirm the map only initializes on the client and is not blocked by server rendering, hydration, or missing `window` APIs.
- [x] Ensure default center and zoom values are valid when itinerary activities have no coordinates.
- [x] Confirm itinerary activity coordinates are converted to `[longitude, latitude]` order before rendering markers or fitting bounds.
- [x] Add defensive handling for empty, invalid, or partial coordinate data so the map still displays a default world or destination view.
- [x] Run formatting, linting, and relevant tests after the fix.

## Verification

- [ ] Map tiles render instead of a blank area on the affected itinerary page.
- [ ] Desktop layout shows the itinerary panel and interactive map side by side.
- [ ] Mobile layout can switch to the map view and displays a usable map.
- [ ] Activity pins appear in itinerary order when coordinates are available.
- [ ] Itineraries without coordinates still show a non-blank fallback map state.
- [ ] Browser console has no MapLibre initialization, style, or container-size errors.
- [x] Project linting and relevant tests pass.
