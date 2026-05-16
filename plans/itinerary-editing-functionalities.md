# Itinerary Editing Functionalities Implementation Plan

## Summary

Build real owner-only itinerary editing in the existing Travelplanio itinerary workspace without changing the core data model. The implementation should turn the current read-first workspace into a reliable view/edit experience where users can reorder activities, edit trip/day/activity information, add activities up to 8 per day, add days up to 7 total, delete days down to a minimum of 1, and keep the map, day tabs, walking estimates, and public read-only views consistent with persisted Supabase data.

Key decisions:

- Keep one itinerary detail route with view mode and edit mode.
- Keep public shared itineraries read-only with no mutating controls.
- Treat activity drag-and-drop as within the selected day only for the first implementation, preserving current day membership.
- Enforce max/min limits in server actions, not only in UI.
- Reuse the existing `itineraries`, `itinerary_days`, and `activities` tables.
- Prefer no new production dependency unless drag-and-drop needs one; if a library is needed, request approval before adding it.

## Phase 1: Contracts, Permissions, and Specs

- [x] Update `specs/itinerary-planning.md` to mark activity add/edit/delete/reorder, trip title edit, day add/delete/edit as real persisted owner actions.
- [x] Update `specs/accounts-data-sharing.md` with owner-only editing rules, max 8 activities per day, max 7 days per itinerary, and minimum 1 day.
- [x] Update `specs/application-architecture.md` with the new edit-mode components and server action boundaries.
- [x] Confirm edit controls are only rendered for `/app/itineraries/[id]` owner views, never `/itineraries/[id]` public read-only views.
- [x] Define shared Zod validation schemas for itinerary title, day fields, activity fields, reorder payloads, and count limits.
- [x] Decide whether drag-and-drop can be implemented cleanly without a new dependency; if not, request approval before adding a lightweight DnD library.

## Phase 2: Server Actions and Persistence Safety

- [x] Harden existing `updateActivityAction`, `deleteActivityAction`, `addActivityAction`, and `reorderActivitiesAction` to require an authenticated user and verify ownership through itinerary ownership, not just supplied IDs.
- [x] Add `updateItineraryTitleAction` to edit the trip name on owned itineraries.
- [x] Add `updateDayAction` to edit day title, summary, and date where appropriate.
- [x] Add `addDayAction` that counts existing days, rejects requests when the itinerary already has 7 days, inserts the new day with correct `day_number` and `sort_order`, and sets `date` from the itinerary start date when available.
- [x] Add `deleteDayAction` that rejects deletion when only 1 day remains, deletes the selected day, renumbers remaining `day_number` and `sort_order`, and leaves activities deleted by cascade.
- [x] Update `addActivityAction` to count activities in the target day and reject requests when the day already has 8 activities.
- [x] Update `deleteActivityAction` to renumber remaining activity `sort_order` values in that day after deletion.
- [x] Update `reorderActivitiesAction` to verify all activity IDs belong to the same owner, same itinerary, and same day before writing sort order.
- [x] Revalidate `/app`, `/app/itineraries/[id]`, and `/itineraries/[id]` after every successful edit.
- [ ] Return structured action errors for UI display instead of throwing generic errors where the user can recover, such as hitting max day/activity limits.

## Phase 3: Edit Mode UI

- [x] Replace the disabled edit icon with a real edit-mode toggle in owner views.
- [x] Keep view mode clean: no drag handles, add buttons, delete buttons, or inline form controls.
- [x] Add an edit-mode banner or compact state indicator so it is obvious when editing is active.
- [x] Add inline trip title editing in the header with save/cancel behavior.
- [x] Add day editing from the day summary area for title, summary, and date/flexible date.
- [x] Show Add Day only in owner edit mode; disable it with clear max-limit copy when the itinerary has 7 days.
- [x] Show Delete Day only in owner edit mode; disable it with clear min-limit copy when the itinerary has 1 day.
- [x] Add activity edit controls only in owner edit mode, using a modal, popover, or sheet that fits the current dark UI.
- [x] Add activity creation from the selected day in owner edit mode; disable it when the day has 8 activities.
- [x] Include activity fields for title, description, activity type, time slot, category, duration, place name, address, and notes.
- [ ] Preserve current selected activity behavior; editing an activity should not unexpectedly clear focus unless the edited activity is deleted.
- [ ] Add compact error states for rejected limits or validation errors.

## Phase 4: Drag-and-Drop Reordering

- [x] Add drag handles only in owner edit mode.
- [x] Support keyboard-accessible reordering or provide accessible move-up/move-down controls if pointer drag is not accessible enough.
- [x] Reorder activities within the selected day only.
- [x] Use optimistic ordering in the UI while `reorderActivitiesAction` persists the new order.
- [ ] Revert to the previous order and show an error if persistence fails.
- [ ] Update stop numbers, map pin labels, route line, walking-time separators, and selected activity state immediately after reorder.
- [ ] Do not allow drag-and-drop in public read-only views.

## Phase 5: Map, Derived UI, and Edge Cases

- [x] After activity edits, rebuild selected-day map points from persisted activity data.
- [x] If an edited or newly added activity lacks coordinates, keep it visible in the timeline but omit it from map pins and route.
- [x] Keep walking-time estimates derived from current activity order and coordinates.
- [ ] After adding a day, switch to the new day or keep the current day based on the least surprising UX; document the chosen behavior.
- [ ] After deleting the selected day, select the nearest remaining day.
- [x] After deleting a selected activity, clear selected activity and close any map popup.
- [x] Keep day tabs, day summary, trip metrics, dashboard counts, and public shared page data consistent after edits.

## Phase 6: Verification

- [x] `pnpm lint` passes, or the local `.\\node_modules\\.bin\\eslint.CMD .` fallback passes if Corepack blocks pnpm.
- [x] `pnpm build` passes, or the local `.\\node_modules\\.bin\\next.CMD build` fallback passes if Corepack blocks pnpm.
- [ ] Owner can edit trip title and the change persists after reload.
- [ ] Owner can edit day title/summary/date and the change persists after reload.
- [ ] Owner can add days until 7 and cannot add an 8th day.
- [ ] Owner cannot delete the final remaining day.
- [ ] Owner can delete a day and remaining days renumber correctly.
- [ ] Owner can add activities until 8 in a day and cannot add a 9th activity.
- [ ] Owner can edit activity fields and the timeline/map update correctly.
- [ ] Owner can reorder activities and stop numbers/map pins/route/walking estimates update.
- [ ] Public shared itinerary view shows no mutating controls.
- [ ] Non-owner/public users cannot mutate data through server actions.
- [ ] Mobile edit mode remains usable without controls overlapping the map or timeline.
- [ ] Browser-check one-day, multi-day, flexible-date, missing-coordinate, and max-limit itineraries.
