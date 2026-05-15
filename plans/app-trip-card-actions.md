# App Trip Card Actions Plan

## Summary

Polish the authenticated dashboard trip cards and make favorite/delete behavior real. The dashboard should keep the current v0 visual direction, but all grid cards should align consistently, favorite state should persist, the overflow menu should layer above trip metadata, and delete should remove the owned itinerary while edit/share remain placeholder UI for now.

## Phase 1: Data and Server Actions

- [x] Add an owner-scoped favorite field to itinerary persistence, preferably `itineraries.is_favorite boolean not null default false`, plus an index if dashboard filtering/sorting will use it later.
- [x] Update the Supabase migration set and the recommended schema/specs so favorites are no longer documented as placeholder-only behavior.
- [x] Add a `toggleItineraryFavoriteAction` server action that accepts `itineraryId` and desired favorite state, updates only the current user's itinerary, and revalidates `/app`.
- [x] Add a `deleteItineraryAction` server action that deletes only the current user's itinerary, relies on existing cascading deletes for days/activities, and revalidates `/app`.
- [x] Keep edit and share menu actions as non-mutating placeholders in this pass.

## Phase 2: Dashboard Data Wiring

- [x] Update `app/app/page.tsx` to select `is_favorite` from `itineraries` instead of using `index < 2`.
- [x] Map real `is_favorite` into `TripCardView.isFavorite`.
- [x] Decide whether favorite status affects ordering now; default should preserve current `updated_at desc` order unless a stronger UX reason appears during implementation.
- [x] Ensure delete removes the card from the dashboard after revalidation without requiring a manual refresh.

## Phase 3: Card Layout and Layering

- [x] Give the create-new card and trip cards the same fixed/responsive height so one card cannot stretch the entire row.
- [x] Reduce the create-new card's internal spacing/icon size so it visually matches the trip cards instead of dominating the row.
- [x] Keep trip image areas clipped, but avoid clipping the overflow action menu; use a structure like an outer non-clipping card, an inner clipped image region, and a high-z-index menu layer.
- [x] Raise the three-dot dropdown above card metadata using explicit stacking (`z-40`/`z-50`) and `stopPropagation` so menu clicks do not navigate to the itinerary.
- [x] Verify the dropdown remains reachable on desktop and mobile card widths.

## Phase 4: Client Interaction Wiring

- [x] Convert the favorite button into a real form/action trigger or optimistic client action that calls `toggleItineraryFavoriteAction`.
- [x] Keep favorite click behavior from navigating to the itinerary card.
- [x] Wire the Delete menu item to `deleteItineraryAction`; use a minimal confirmation step before deletion.
- [x] Keep Edit and Share visible but clearly non-persistent in code, with no server calls in this pass.
- [x] Close the overflow menu after delete or after clicking a placeholder action.

## Verification

- [x] `eslint` passes.
- [x] `next build` passes.
- [x] Dashboard cards have equal dimensions across one-, two-, and three-column layouts.
- [x] Create-new card no longer stretches cards in the same row.
- [x] Favorite toggles persist after refresh and are loaded from Supabase.
- [x] Three-dot dropdown renders above trip metadata and remains clickable.
- [x] Delete removes the itinerary and cascades associated days/activities through existing database constraints.
- [x] Edit and Share still do not mutate data.

