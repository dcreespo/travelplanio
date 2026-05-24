# Create Flow Place Selection, Date Picker, and Loading Experience Implementation Plan

## Summary

Polish the itinerary creation flow by making Google Places selection explicit and required, fixing the autocomplete dropdown staying open after selection, replacing native date inputs with a Travelplanio-styled calendar picker, and showing a full-screen itinerary-generation animation for authenticated generation flows. The destination requirement must be enforced on both the client and server so arbitrary typed text cannot generate an itinerary.

## Phase 1: Explicit Place Selection Contract

- [x] Refactor `DestinationAutocomplete` so it tracks two separate concepts: the visible input text and the selected Google Places suggestion.
- [x] Change the component API from string-only `onChange` to a selected-place contract such as `{ placeId, label, secondaryText, description }`.
- [x] Close the suggestion dropdown immediately after a recommendation is selected.
- [x] Prevent the selected recommendation from remaining visible as a dropdown option after selection.
- [x] Clear the selected place whenever the user edits the destination text after selection.
- [x] Add a clear or reset affordance only if needed for usability, while keeping the input visually close to the current v0 style.
- [x] Keep keyboard behavior correct: arrow navigation, Enter selection, Escape close, blur/outside click close, and no accidental form submit while a suggestion is active.

## Phase 2: Require Valid Places Before Generation

- [x] Add hidden form fields for the selected place ID and canonical destination label in the authenticated create form.
- [x] Add equivalent pending-auth fields in the public `/new` flow so selected place data survives the signup/signin modal.
- [x] Disable `Generate AI Itinerary` until a Google Places recommendation has been selected.
- [x] Show a concise inline validation message when the user types but has not selected a recommendation.
- [x] Extend itinerary generation validation to require a selected `destinationPlaceId`, not just destination text.
- [x] Add a server-side Google Places validation/details helper so manipulated forms with missing or invalid place IDs are rejected.
- [x] Use the server-validated place label as the canonical destination passed into AI generation and stored in Supabase.
- [x] Decided not to persist `destination_place_id` on `itineraries` or `ai_generations` yet; validation uses the selected place ID during generation and stores the verified destination label.

## Phase 3: Styled Date Picker

- [x] Replace native `type="date"` inputs in `components/app/v0-app-shell.tsx` and `components/app/guest-create-shell.tsx` with a shared Travelplanio date picker component.
- [x] Prefer a small custom calendar built with React, Tailwind, and lucide icons so no new production dependency is required.
- [x] Avoid adding a third-party calendar library.
- [x] Use button/popover fields rather than native date inputs so the browser calendar icon does not appear beside the lucide icon.
- [x] Match the dark v0 visual language: compact popover, rounded corners, subtle borders, cyan accent for selected days, and readable hover/focus states.
- [x] Support start and end date selection with the current rules: dates are optional, start date cannot be before today, end date cannot be before start date, and trips remain capped at 7 days.
- [x] Add range feedback in the calendar UI so selected start/end dates and in-range days are visually clear.
- [x] Keep hidden `startDate` and `endDate` form values in `YYYY-MM-DD` so the existing server action contract stays stable.
- [x] Ensure the picker works on mobile without overflow, clipped popovers, or text overlap.

## Phase 4: Full-Screen Generation Animation

- [x] Create a `GenerationOverlay` component shown while itinerary generation is pending.
- [x] Make the overlay full-screen, fixed, and above the app UI with a dark Travelplanio-styled background.
- [x] Add a lightweight airplane animation, route/path motion, and destination-aware copy such as "Creating your Paris itinerary".
- [x] Add rotating status copy for the generation stages, for example route planning, finding places, organizing days, and preparing the map.
- [x] Show the overlay for authenticated generation from the app create flow whenever `isGenerating` is true.
- [x] For public `/new`, show the overlay only once an authenticated generation is actually in progress; signed-out users still see the auth modal first.
- [x] If signup/signin submits a pending itinerary and generation starts inside the auth action, show a full-screen loading state so users do not see a static auth form during generation.
- [x] Respect `prefers-reduced-motion` by reducing airplane/path movement while keeping a clear loading state.
- [x] Disable duplicate submissions while the overlay is visible.

## Phase 5: Specs and Design Updates

- [x] Update `specs/itinerary-planning.md` to state that itinerary generation requires selecting a Google Places destination recommendation.
- [x] Update `specs/application-architecture.md` for selected-place validation, any new place-details helper, and the shared date picker/loading components.
- [x] Update `specs/accounts-data-sharing.md` if destination place IDs are persisted on itinerary or generation records.
- [x] Update `DESIGN.md` with the required-place autocomplete behavior, styled calendar picker, and full-screen generation overlay.
- [x] Update `specs/index.md` keywords for mandatory place selection, custom date picker, and generation animation.

## Verification

- [x] `pnpm lint` passes, or the local `.\\node_modules\\.bin\\eslint.CMD .` fallback passes if Corepack blocks pnpm.
- [x] `pnpm build` passes, or the local `.\\node_modules\\.bin\\next.CMD build` fallback passes if Corepack blocks pnpm.
- [ ] Selecting a destination recommendation closes the dropdown and does not keep the selected recommendation visible below the input.
- [ ] Editing destination text after selection clears the selected place and disables generation.
- [x] Generate is disabled until a recommendation is selected in both public `/new` and authenticated create forms.
- [ ] A forged form submission without a valid selected place ID is rejected server-side.
- [x] Date fields show only the intended lucide/calendar UI, with no duplicate browser-native calendar icon.
- [x] The styled date picker works for start/end dates, enforces the 7-day max, and renders cleanly on desktop and mobile.
- [x] Mobile date picker opens as a bottom sheet instead of an anchored popover.
- [ ] Authenticated generation shows the full-screen airplane/loading overlay until redirect.
- [ ] Signed-out public `/new` still opens the auth modal first; pending generation after auth shows an appropriate loading state.
- [ ] Browser screenshots confirm the create form, date picker, autocomplete dropdown, and loading overlay match the v0 visual direction.
