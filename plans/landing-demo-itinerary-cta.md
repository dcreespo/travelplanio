# Landing Demo Itinerary CTA Implementation Plan

## Summary

Replace the landing hero's dead "Watch Demo" placeholder with a real "View example trip" path. The safest implementation is a public static demo route, preferably `/demo/rome`, that renders a read-only Rome itinerary through the existing `V0ItineraryShell` workspace. This avoids mutating Supabase, avoids depending on a logged-in account, preserves the existing public shared itinerary model, and gives visitors a real product experience. The primary hero CTA remains linked to `/new`.

## Phase 1: Route and Data Design

- [ ] Confirm the final demo route path, using `/demo/rome` unless an existing route convention strongly suggests `/demo`.
- [ ] Create typed static demo itinerary data matching `ItineraryViewModel` in a dedicated helper such as `lib/itinerary/demo-data.ts`.
- [ ] Build one polished Rome demo itinerary with destination `Rome, Italy`, two days, and 5-7 realistic activities per populated day.
- [ ] Include realistic activity titles, descriptions, durations, categories, time slots, addresses, coordinates, and stable IDs.
- [ ] Use `image: null` or local/provider-safe demo image metadata only if the current image route can display it without requiring database ownership checks.
- [ ] Keep demo itinerary data separate from user-owned Supabase records and do not write demo rows to the database.

## Phase 2: Public Demo Page

- [ ] Add a public App Router page at `/demo/rome`.
- [ ] Add route metadata with a clear title such as `Example Rome Trip | Travelplanio` and a concise product demo description.
- [ ] Render the demo itinerary with `V0ItineraryShell` using `readonly`.
- [ ] Ensure owner-only actions do not appear: edit, delete, favorite persistence, share visibility controls, regeneration, and private settings.
- [ ] Add a small non-intrusive "Example trip" banner or page-level label with a "Create your own" CTA linking to `/new`.
- [ ] Verify the existing day-scoped map behavior works with static coordinates: day switching, selected-day pins, route line, bounds fitting, and card/map selection.
- [ ] Ensure the demo route does not require authentication and does not expose private user data.

## Phase 3: Landing Hero CTA Update

- [ ] Replace the secondary hero CTA text from `Watch Demo` to `View example trip`.
- [ ] Change the secondary CTA target to `/demo/rome`.
- [ ] Replace the video/play icon with a more product-relevant lucide icon such as `Map`, `Route`, `Compass`, or `Eye`.
- [ ] Keep the visual treatment secondary to `Start Planning Free`.
- [ ] Preserve `Start Planning Free` linking to the existing `/new` creation flow.
- [ ] Remove any remaining fake video/demo behavior from the hero and avoid adding a modal video.

## Phase 4: Specs and Polish

- [ ] Update `specs/travelplanio-product-scope.md` to document that the landing secondary CTA opens a public read-only example itinerary.
- [ ] Update `specs/application-architecture.md` to include `/demo/rome` as a static public demo route if that route is added.
- [ ] Update `specs/itinerary-planning.md` only if demo-specific read-only behavior or static map data needs to be documented.
- [ ] Update `specs/index.md` if spec descriptions need new keywords for demo/example itinerary behavior.
- [ ] Check mobile layout for the demo page, especially the Plan/Map toggle, banner, and "Create your own" CTA.
- [ ] Confirm keyboard focus states remain visible for the hero CTA, demo banner CTA, day tabs, and itinerary controls.

## Verification

- [ ] Run `pnpm lint`.
- [ ] Run `pnpm build`.
- [ ] Visit the landing page signed out and confirm `Start Planning Free` still links to `/new`.
- [ ] Visit the landing page signed out and confirm `View example trip` opens `/demo/rome`.
- [ ] Confirm `/demo/rome` does not require login.
- [ ] Confirm the demo itinerary is read-only and hides owner-only controls.
- [ ] Confirm the "Create your own" CTA links to `/new`.
- [ ] Confirm day switching updates cards, pins, route line, and map bounds.
- [ ] Confirm activity card selection and map pin selection still synchronize.
- [ ] Confirm mobile demo layout is usable without overlapping controls.
- [ ] Visit the landing page signed in and confirm both hero CTAs remain coherent.
