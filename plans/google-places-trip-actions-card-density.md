# Google Places, Trip Actions, and Card Density Implementation Plan

## Summary

Add Google Places-powered destination suggestions to both new-trip entry points, make favorite and delete actions functional from the itinerary detail view, and tighten dashboard trip-card height so saved-trip cards and the create-new-trip card feel less empty. Google Places requests should stay server-side so the browser never receives privileged API keys. Dashboard and trip-detail actions should keep the optimistic interaction pattern already introduced for dashboard cards.

## Phase 1: Destination Autocomplete Foundation

- [x] Add a server-side Google Places autocomplete helper in `lib/places/google.ts` that uses `GOOGLE_PLACES_API_KEY` and returns a narrow app-owned suggestion shape instead of raw provider payloads.
- [x] Add a route handler such as `app/api/places/autocomplete/route.ts` for client-side suggestion fetching while users type.
- [x] Enforce a minimum query length, cap result count, trim user input, and return an empty list instead of throwing for empty or too-short queries.
- [x] Keep API keys server-only and avoid exposing provider internals to client components.
- [x] Add basic request failure handling so the UI can silently fall back to free-text destination entry when Google Places is unavailable.

## Phase 2: Shared Destination Input UI

- [x] Create a shared destination autocomplete component for the v0-style create form, with debounced fetching, loading state, empty state, keyboard navigation, escape-to-close, and click selection.
- [x] Preserve free-text entry so users can still generate an itinerary if they ignore suggestions or Places returns no results.
- [x] Replace the authenticated create-form destination input in `components/app/v0-app-shell.tsx` with the shared autocomplete component while keeping the existing `destination` form field contract.
- [x] Replace the public guest create-form destination input in `components/app/guest-create-shell.tsx` with the same component while preserving pending-auth itinerary data.
- [x] Ensure selecting a suggestion writes the displayed destination string used by itinerary generation and auth-modal pending data.

## Phase 3: Itinerary Detail Favorite and Delete

- [x] Extend `ItineraryViewModel` and `getItineraryViewModel` to include `is_favorite` from `public.itineraries`.
- [x] Replace the local-only favorite state in `components/itinerary/v0-itinerary-shell.tsx` with a persisted owner action using `toggleItineraryFavoriteAction`.
- [x] Use optimistic feedback for the trip-detail favorite button so the heart updates immediately while Supabase persistence completes.
- [x] Keep favorite mutation controls out of read-only public itinerary views unless a future account-level public favorite feature is intentionally added.
- [x] Wire the detail-view delete trip menu item to a real delete action with a confirmation step.
- [x] Redirect owners to `/app` after deleting from the trip view, while keeping dashboard delete behavior on the current page.
- [x] Keep duplicate trip and collaborator/invite controls as placeholders with no mutating server action.

## Phase 4: Dashboard Card Density

- [x] Reduce dashboard trip-card height from the current oversized fixed height to a tighter target, likely around `260px` to `264px`, after checking text fit with long titles.
- [x] Reduce the trip-card image area and vertical padding proportionally so cards feel compact without clipping titles, dates, badges, or action buttons.
- [x] Apply the same height and vertical rhythm to the create-new-trip card so the grid row stays aligned.
- [x] Verify the three-dot menu and favorite button still sit cleanly over the image after the height reduction.
- [x] Check mobile, tablet, and desktop grid layouts for text overlap and consistent card spacing.

## Phase 5: Specs and Design Alignment

- [x] Update `specs/itinerary-planning.md` to describe destination autocomplete, free-text fallback, persisted trip-detail favorite/delete, and compact dashboard cards.
- [x] Update `specs/accounts-data-sharing.md` for owner-only persisted trip-detail favorite/delete behavior and delete redirect expectations.
- [x] Update `specs/application-architecture.md` for the new Places autocomplete route/helper and shared destination input component.
- [x] Update `specs/index.md` with autocomplete, compact cards, and trip-detail action keywords.
- [x] Update `DESIGN.md` to document the tighter dashboard card dimensions and destination suggestion behavior.

## Verification

- [x] `pnpm lint` passes, or the local `.\\node_modules\\.bin\\eslint.CMD .` fallback passes if Corepack blocks pnpm in this environment.
- [x] `pnpm build` passes, or the local `.\\node_modules\\.bin\\next.CMD build` fallback passes if Corepack blocks pnpm in this environment.
- [x] Public `/new` shows destination suggestions while typing and still opens the auth modal with the selected or typed destination.
- [ ] Authenticated `/app` create tab shows the same destination suggestions and still creates itineraries through the existing generation flow.
- [ ] Trip-detail favorite updates immediately and persists after refresh.
- [ ] Trip-detail delete asks for confirmation, deletes the owned itinerary, and redirects to `/app`.
- [ ] Public read-only itinerary pages do not expose mutating favorite or delete controls.
- [ ] Dashboard trip cards and create-new-trip card are visibly shorter, aligned in the same grid row, and do not clip or overlap content at the screenshot-like desktop width and a mobile width.
