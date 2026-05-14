# MapTiler Theme Map Polish Implementation Plan

## Summary

Polish the MVP map experience by using one MapTiler style per app theme, keeping MapLibre as the only primary map implementation, simplifying marker labels to sequential stop numbers, and preserving route/marker rendering across theme changes without recreating the map instance.

## Phase 1: Style Resolution

- [ ] Add `lib/maps/maptiler-styles.ts` to resolve the active style URL from theme and environment variables.
- [ ] Support `NEXT_PUBLIC_MAPTILER_KEY`, `NEXT_PUBLIC_MAPTILER_LIGHT_STYLE`, and `NEXT_PUBLIC_MAPTILER_DARK_STYLE` without hardcoding any key in source.
- [ ] Default light style to `basic-v2` and dark style to `dataviz-dark` when style slug variables are not configured.
- [ ] Fall back to `NEXT_PUBLIC_MAP_STYLE_URL` when `NEXT_PUBLIC_MAPTILER_KEY` is unavailable.
- [ ] Return `null` or a clear unresolved value when no map style can be resolved so the component can show a visible diagnostic.

## Phase 2: Theme-Aware MapLibre Updates

- [ ] Detect the current theme with the existing `next-themes` setup, preferring `resolvedTheme` and defaulting to dark before resolution.
- [ ] Use the style utility to choose the MapTiler style URL for the active theme.
- [ ] Keep the zero-size container initialization guard intact and continue creating the MapLibre instance only once after the container has dimensions.
- [ ] Update the existing map with `map.setStyle(newStyleUrl)` when the theme changes instead of recreating MapLibre.
- [ ] Show a visible diagnostic and console error when no style URL is available or MapLibre reports a style-loading error.

## Phase 3: Marker and Route Polish

- [ ] Derive a visible sequential stop order from the sorted itinerary days and each activity's `sort_order`.
- [ ] Change marker labels from `Day.Stop` format to simple sequential numbers like `1`, `2`, `3`.
- [ ] Include `Day X · Stop Y` plus the activity title in marker popup text without changing database schema.
- [ ] Ensure route coordinates follow the same visible order as the marker numbers.
- [ ] Adjust the route casing and main line colors to remain clean and readable on both `basic-v2` and `dataviz-dark`.

## Phase 4: Cleanup and Verification

- [ ] Remove temporary noisy debug UI or logs while keeping useful visible error handling for unresolved styles and MapLibre failures.
- [ ] Keep the existing Leaflet code only for explicit configured provider fallback, not as a hidden MapLibre error fallback.
- [ ] Update `.env.example` with the new MapTiler environment variables and recommended MVP defaults.
- [ ] Run linting and production build checks.
- [ ] Manually verify map tiles, numbered markers, route line, and style switching in both light and dark modes.

## Verification

- [ ] `pnpm lint` passes.
- [ ] `pnpm build` passes.
- [ ] Light mode uses MapTiler `basic-v2`.
- [ ] Dark mode uses MapTiler `dataviz-dark`.
- [ ] Theme changes call `map.setStyle()` and do not recreate the MapLibre instance.
- [ ] Route source and layers are restored after `style.load`.
- [ ] Numbered markers remain visible after theme changes.
- [ ] Marker popups show day/stop context and activity title.
- [ ] Route line follows marker order and remains readable on both styles.
- [ ] No API key is hardcoded in source code.
