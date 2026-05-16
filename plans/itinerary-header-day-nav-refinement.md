# Itinerary Header and Day Navigation Refinement Plan

## Summary

Refine the itinerary workspace header so it uses less vertical space, replaces “Pace” with a real trip-level “Approx total time” metric, and makes the day selector more informative and polished. The derived time should sum activity durations plus the same coordinate-based walking durations currently used by the “Approx X min walk” separators. Top stats should remain trip-level because existing Days and Stops already represent the whole itinerary, including empty days as valid planned days.

## Phase 1: Centralize Duration and Stats Logic

- [ ] Add small typed helpers near the itinerary shell logic or in a local utility module, such as `formatDuration`, `getDayStats`, and `getTripStats`.
- [ ] Reuse the existing `getApproxWalkingMinutes(from, to)` coordinate-based walking estimate as the source of truth for transfer time until transfer durations are stored.
- [ ] Compute day-level total minutes as activity `estimated_duration_minutes` plus walking estimates between consecutive activities in sorted order.
- [ ] Compute trip-level total minutes as the sum of each day’s activity durations plus day-scoped walking estimates.
- [ ] Keep empty days counted in the trip-level Days stat because the current data model treats an itinerary day row as a real day even when it has no activities.
- [ ] Ensure empty days contribute 0 stops and 0 minutes.
- [ ] Replace `getDurationLabel` usage where needed with the new duration formatter so wording no longer implies “pace.”

## Phase 2: Compact Top Summary Stats

- [ ] Replace the current oversized `Metric` cards with a compact stat row component or restyled compact stat pills.
- [ ] Show exactly three trip-level stats: Days, Stops, and Approx total time.
- [ ] Remove the “Pace” label entirely.
- [ ] Display Approx total time as `7h 30m`, `2h 15m`, `45m`, or a neutral empty value such as `0m` / `Flexible` if no durations are available.
- [ ] Reduce padding, height, and visual weight so the header takes noticeably less vertical space on desktop and mobile.
- [ ] Preserve the dark premium style with subtle borders, cyan accents, and visible focus states.

## Phase 3: Redesign Day Selector

- [ ] Redesign the day tabs as compact segmented-control style buttons rather than simple pills.
- [ ] Keep each tab selectable and keyboard-focusable.
- [ ] Use a strong active state with filled cyan background and high-contrast text.
- [ ] Keep inactive tabs dark/outlined with a clear hover state.
- [ ] Add secondary metadata per day:
  - show weekday plus stop count when a date and activities exist,
  - show `Flexible · N stops` when no date but activities exist,
  - show `Empty` when a day has no activities,
  - show `Wed · Empty` if a dated day has no activities and that reads best in the final layout.
- [ ] Ensure tabs do not overflow awkwardly on mobile; preserve horizontal scroll if needed.
- [ ] Keep Add Day visible only in edit mode and aligned visually with the redesigned day tabs.
- [ ] Preserve day switching, selected activity clearing, and map/day synchronization.

## Phase 4: Selected Day Summary Cleanup

- [ ] Preserve the selected day summary card but tighten spacing and reduce visual heaviness.
- [ ] Update selected-day metadata to use selected-day stats: stop count, mapped count, and approximate day total time.
- [ ] Ensure the mapped badge continues to reflect the selected day only.
- [ ] For empty selected days, show a clear summary:
  - title falls back to `Day N`,
  - subtitle says `No activities added yet`,
  - helper text says something like `Add places or regenerate this day.`
- [ ] Avoid showing misleading time, stops, or mapped counts for empty days.
- [ ] Keep edit-day and delete-day controls working in edit mode without adding fake behavior.

## Phase 5: Specs and Design Updates

- [ ] Update `DESIGN.md` to document compact trip-level stats, Approx total time, improved day tabs, and empty-day behavior.
- [ ] Update `specs/itinerary-planning.md` to define Approx total time as activity durations plus displayed coordinate-based walking estimates.
- [ ] Update `specs/index.md` keywords if needed to mention compact header stats and Approx total time.

## Verification

- [ ] Run `pnpm lint`.
- [ ] Run `pnpm build`.
- [ ] Open an itinerary with one populated day and one empty day.
- [ ] Confirm top Days counts all itinerary day rows, including empty days.
- [ ] Confirm top Stops counts activities across all days.
- [ ] Confirm top Approx total time sums all activity durations plus displayed walking separators across populated days.
- [ ] Select the populated day and confirm day summary uses selected-day-only stops, mapped count, and approximate total time.
- [ ] Select the empty day and confirm the tab and day summary clearly communicate that it is empty.
- [ ] Confirm day switching still updates cards, pins, route line, map bounds, and selected activity state.
- [ ] Confirm edit mode still supports trip title, day edit/delete/add, activity edit/delete/add/reorder.
- [ ] Confirm mobile header, stats row, day tabs, and selected-day summary do not overflow or consume excessive vertical space.
