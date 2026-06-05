# Itinerary Notes, Limits, and Hours Fixes Implementation Plan

## Summary

Implement four itinerary workflow fixes together: editable stop notes, entitlement-aware limit messaging, hard date-range selection caps, and full-week opening-hours display for selected stops and map POIs.

Key assumptions:

- Stop notes are shared itinerary content stored on `activities.notes`, editable by owners and editor collaborators, and visible anywhere the stop details are visible. They are separate from provider-backed place fields, so this does not reopen manual editing for names, addresses, categories, phone, website, hours, or map data.
- The create-trip date picker should prevent selecting a range longer than the current user's `maxDaysPerTrip`, while server-side limit checks remain the authority.
- Creation-time premium prompts should never offer Trip Pass because no existing itinerary exists yet. Saved-itinerary prompts can offer Trip Pass only when the current user is Free and the current itinerary is not already unlocked. Pro users should not see Pro or Trip Pass purchase cards when Pro limits are exhausted.
- Opening-hours UI should show all available weekday lines using compact weekday labels where space is tight, while preserving the existing "Open now" row.

## Phase 1: Specs and Current Contracts

- [ ] Update `specs/itinerary-planning.md` to state that owners and editor collaborators can add, edit, and clear shared notes on stops without manually editing provider-backed place details.
- [ ] Update `specs/itinerary-planning.md` to state that date pickers prevent selecting more than the tier's max trip days before submit, with server actions still enforcing limits.
- [ ] Update `specs/itinerary-planning.md` and `specs/application-architecture.md` to clarify entitlement-aware premium prompt behavior for Free, Trip Pass, and Pro states.
- [ ] Update `specs/itinerary-planning.md` to require full-week opening-hours display for selected stop cards and map POI detail cards when provider data is available.
- [ ] Update `specs/index.md` keywords for stop notes, date hard limits, tier-aware premium prompts, Pro AI limit reset messaging, and full-week opening hours.

## Phase 2: Editable Stop Notes

- [ ] Add an `updateActivityNotesAction` server action in `lib/itinerary/mutations.ts` that accepts `itineraryId`, `activityId`, and `notes`, trims text, converts empty notes to `null`, caps length with a Zod schema, requires `requireItineraryEditorAccess`, updates only the matching activity row, and revalidates itinerary routes.
- [ ] Import the new action into `components/itinerary/v0-itinerary-shell.tsx`.
- [ ] Add optimistic note state to `V0ItineraryShell` by extending the existing `optimisticActivities` patch path, so note edits reflect immediately and survive until `router.refresh()`.
- [ ] Add a compact note editor to selected activity cards for editable saved workspaces, with clear affordances to add, save, cancel, and clear notes.
- [ ] Reuse the same note editor surface in the selected map detail card or route all note editing through the selected timeline card, making sure owner, collaborator, read-only public, and demo views display notes consistently but only editable views can mutate them.
- [ ] Keep event handling isolated so typing, save, cancel, and clear actions do not trigger card selection, map selection clearing, drag handling, or delete confirmation.
- [ ] Ensure AI-generated or AI-adjusted `notes` continue to render and can later be overwritten or cleared manually by permitted editors.

## Phase 3: Limit Messaging and Date Selection

- [ ] Audit all creation and itinerary premium prompts: `components/app/v0-app-shell.tsx`, `components/app/guest-create-shell.tsx`, `components/itinerary/v0-itinerary-shell.tsx`, `lib/billing/entitlements.ts`, and `app/app/page.tsx`.
- [ ] Replace creation-time paywall copy in `PremiumPaywallModal` so Free users see Pro for account upgrades and a manual/blank continuation path, but never Trip Pass.
- [ ] Make creation-time AI-limit copy depend on `isPro` or entitlement data: Free explains the Free monthly AI limit and Pro upgrade; Pro explains the monthly Pro allowance/reset and offers no irrelevant upgrade card.
- [ ] Pass enough billing context into `V0AppShell` to render creation-limit modals accurately, including entitlement kind and monthly reset/current period date when available.
- [ ] Preserve or complete saved-itinerary premium modal logic from `plans/tailored-paid-quota-modals.md`: Free/basic saved trips can show Trip Pass and Pro; Trip Pass AI exhaustion shows Pro only; Pro AI exhaustion explains reset timing and shows no purchase cards.
- [ ] Add a shared date-range helper for inclusive day counts and capped end dates, or centralize equivalent local helpers without duplicating error-prone date math.
- [ ] Update authenticated create flow in `components/app/v0-app-shell.tsx` so selecting a start date computes `maxEndDate = startDate + maxDaysPerTrip - 1`, passes it to the end `DatePickerField`, and clamps or clears an existing end date if it becomes invalid.
- [ ] Keep the existing guest create flow cap, but align its helper logic and copy with the authenticated flow.
- [ ] Consider whether `DatePickerField` needs a `disabledReason` or max-hint copy for inaccessible dates; if not, keep the current disabled-day styling and add surrounding text that states the maximum.
- [ ] Keep server checks in `lib/itinerary/actions.ts` and `lib/billing/entitlements.ts` unchanged or stricter so tampered form submissions still fail.

## Phase 4: Full-Week Opening Hours

- [ ] Add a small formatting helper near `getActivityProviderDetails` in `components/itinerary/v0-itinerary-shell.tsx` that normalizes provider weekday strings into all available days and optionally abbreviates labels such as `Monday` to `Mon` or `M`.
- [ ] Replace all `weekdayText[0]` usages in selected activity detail cards, timeline selected cards, and POI detail cards with a full-week list render.
- [ ] Design the hours block for dense surfaces: one icon for the group, compact rows, stable spacing, no truncation of key times, and responsive wrapping that works inside both the left itinerary panel and map modal.
- [ ] Keep "Open now" or "Closed now" as a separate current-status row above the weekly schedule.
- [ ] Verify persisted Google provider payloads from both legacy `opening_hours.weekday_text` and Places API New `regularOpeningHours.weekdayDescriptions` render correctly.
- [ ] Confirm POI detail cards loaded from `/api/places/pois` use the same full-week rendering path as trip stops.

## Verification

- [ ] Owner can add, edit, save, and clear a stop note from an itinerary detail page, and the note persists after refresh.
- [ ] Editor collaborator can edit stop notes where editor controls are available; read-only public/demo views can only read existing notes.
- [ ] Note editing does not modify provider-backed stop fields such as title, address, Google Place ID, hours, phone, website, rating, category, or coordinates.
- [ ] Free authenticated create flow prevents selecting more than 3 days and still allows blank creation within Free limits.
- [ ] Pro authenticated create flow prevents selecting more than 21 days and does not show "upgrade to Pro" or Trip Pass when a Pro AI limit is exhausted.
- [ ] Public `/new` guest create flow still caps the range before auth and carries the capped dates through the auth modal.
- [ ] Saved Free itinerary premium prompts show Trip Pass only when the current itinerary can be unlocked.
- [ ] Saved Trip Pass AI exhaustion prompts show Pro only, not another Trip Pass for the same itinerary.
- [ ] Saved Pro AI exhaustion prompts explain the reset timing and show no irrelevant purchase cards.
- [ ] Selected stop cards and map POI detail cards show all available weekday opening-hour rows, not only Monday.
- [ ] Weekly hours fit on desktop and mobile without overlapping other selected-stop or POI detail content.
- [ ] `pnpm lint` passes.
- [ ] `pnpm build` passes.
