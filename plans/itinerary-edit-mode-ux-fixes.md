# Itinerary Edit Mode UX Fixes Implementation Plan

## Summary

Improve the current Travelplanio itinerary edit-mode experience without changing the core data model. This follow-up focuses on the issues visible after the first editing implementation: mobile bottom sheets are not pinned to the viewport bottom, day tabs waste vertical space and do not align with Add Day, day/activity deletion needs confirmation, day/activity save flows appear not to persist, add-activity and empty-day UI feel broken, and edit mode is not visually distinct enough from view mode.

Key decisions:

- Keep edits as immediate persistence. Use `Done editing`, not staged `Save changes`.
- Keep cyan/blue for selected day, selected activity, and map states.
- Use amber/orange only for edit-mode state and editable controls.
- Use red only for destructive actions.
- Keep public shared itinerary views read-only with no edit controls.
- Do not introduce fake save behavior or placeholder mutations.

## Phase 1: Mobile Sheet Placement and Behavior

- [x] Audit the current share/delete bottom sheet implementation and identify why the sheet appears mid-screen instead of pinned to the visible viewport bottom.
- [x] Move mobile sheets to a reliable viewport-level rendering pattern using `fixed inset-0` and `bottom-0`, independent from the sticky itinerary panel and scroll containers.
- [x] Ensure share and delete sheets use the same bottom-sheet primitive as the calendar mobile picker where possible.
- [x] Add a dimmed backdrop that covers the current viewport and closes the sheet on backdrop click.
- [x] Ensure sheet content is not clipped by the itinerary panel, map container, or mobile browser viewport.
- [x] Ensure body/page scroll does not create confusing background movement while a mobile sheet is open.
- [x] Preserve desktop popover behavior for share/delete.
- [ ] Verify share and delete sheets are pinned to the bottom on mobile Plan mode and mobile Map mode.

## Phase 2: Compact Day Tabs and Add Day Alignment

- [x] Redesign day tabs as a single-row control: `Day 1` as the primary label, with weekday/date metadata inline on the right only when a date exists.
- [x] For flexible-date days, show only `Day 1` unless a compact secondary signal is truly needed.
- [x] Match the Add Day button height, radius, padding, border, and typography to the day tab layout.
- [x] Keep selected day cyan/blue and non-selected days dark/neutral.
- [x] Keep Add Day visible only where appropriate for owner edit mode, or visually disabled outside edit mode with clear affordance if kept visible.
- [x] Ensure the day tab row consumes less vertical space and leaves more room for the activity list.
- [ ] Verify day switching still clears selected activity, updates cards, map pins, route line, and map bounds.

## Phase 3: Delete Confirmations for Days and Activities

- [x] Add a small confirmation popover/modal for Delete Day, matching the Delete Trip confirmation pattern.
- [x] Add a small confirmation popover/modal for Delete Activity, matching the Delete Trip confirmation pattern.
- [x] On mobile, use bottom sheets for Delete Day and Delete Activity confirmations.
- [ ] Include clear copy for each destructive action:
  - Delete day: explain that all activities in the day will be removed.
  - Delete activity: explain that the stop will be removed from the day.
- [x] Keep destructive confirmation buttons red.
- [x] Ensure Cancel closes the confirmation without mutating.
- [x] Ensure deletion only runs after explicit confirmation.
- [x] Preserve min 1 day and owner-only server enforcement.
- [ ] After confirmed deletion, clear selected activity if needed and select the nearest remaining day if the active day was deleted.

## Phase 4: Fix Day and Activity Save Persistence

- [ ] Reproduce why saving day info and activity info appears to change nothing.
- [x] Inspect current form field names and server action payload names for mismatches, especially:
  - `placeName` versus `place_name`
  - `estimatedDurationMinutes` versus `estimated_duration_minutes`
  - `activityType` and `timeSlot`
  - day `title`, `summary`, and `date`
- [x] Confirm server actions are receiving FormData and are not being blocked by nested interactive elements or invalid form placement.
- [x] Confirm server actions check owner permissions and return/revalidate the correct paths.
- [x] Ensure day edit and activity edit forms close only after successful submit behavior is triggered, not before a failed validation path can be surfaced.
- [ ] Add user-visible inline error or limit copy for recoverable failures where feasible.
- [ ] Verify updates persist after reload for trip title, day info, and activity info.

## Phase 5: Add Activity and Empty Day UI Cleanup

- [x] Redesign the Add Activity UI so the form stays within the itinerary panel width and aligns with the timeline/card system.
- [x] Use a compact modal, inline panel, or bottom sheet for Add Activity instead of a form that visually spills beyond the current UI.
- [x] Keep the same dark premium style and edit-mode amber accent.
- [x] Improve the empty-day state so it feels intentional:
  - one concise empty message
  - one primary Add Activity action in edit mode
  - no duplicated dashed containers stacked awkwardly
- [x] Hide Add Activity completely in view mode.
- [x] Disable Add Activity with clear max-limit copy when the day already has 8 activities.
- [ ] Ensure newly added activities appear in the selected day, do not break map rendering if coordinates are missing, and preserve walking estimate behavior.

## Phase 6: Stronger Edit Mode Visual System

- [x] Add a persistent edit-mode banner/action bar inside the itinerary panel when edit mode is active.
- [x] Use amber/orange edit-mode accent for the banner, edit button active state, drag handles, and editable-card treatment.
- [x] Make the banner copy explicit, for example: `Editing itinerary` and `Changes save immediately`.
- [x] Include a clear `Done editing` action because edits persist immediately.
- [x] Do not add `Cancel` or `Save changes` unless staging is actually implemented.
- [x] Make the active edit icon/button visually obvious with amber background/border treatment.
- [x] Add subtle editable-card treatment in edit mode, such as amber left rail, amber border tint, or grouped edit controls.
- [x] Increase drag handle visibility in edit mode while keeping it hidden in view mode.
- [x] Group edit actions together so activity cards do not feel cluttered.
- [x] Keep selected activity/map state visually cyan/blue even in edit mode.
- [x] Keep public read-only pages free of edit controls.
- [x] Ensure the banner does not overlap the mobile map toggle, day tabs, cards, or map.

## Phase 7: Verification

- [x] `pnpm lint` passes, or the local `.\\node_modules\\.bin\\eslint.CMD .` fallback passes if Corepack blocks pnpm.
- [x] `pnpm build` passes, or the local `.\\node_modules\\.bin\\next.CMD build` fallback passes if Corepack blocks pnpm.
- [ ] Mobile share sheet opens pinned to the bottom of the visible viewport.
- [ ] Mobile delete trip sheet opens pinned to the bottom of the visible viewport.
- [ ] Mobile delete day and delete activity confirmations open pinned to the bottom of the visible viewport.
- [ ] Desktop share/delete confirmations still use compact popovers.
- [ ] Day tab layout is one row and aligns visually with Add Day.
- [ ] Flexible-date days no longer duplicate `Day 1` beneath the tab.
- [ ] Day info edits persist after reload.
- [ ] Activity info edits persist after reload.
- [ ] Add Activity UI stays within the itinerary panel and does not overflow.
- [ ] Empty-day state looks intentional and has one clear Add Activity action in edit mode.
- [ ] Delete Day requires confirmation and respects min 1 day.
- [ ] Delete Activity requires confirmation and updates list/map state after deletion.
- [ ] Edit mode is immediately obvious and uses amber/orange accents.
- [ ] View mode remains clean and presentation-ready.
- [ ] Public shared itinerary views never show edit controls.
- [ ] Day switching, map pins, route line, bounds fitting, and activity selection still work.
