# v0 UI/UX Migration Implementation Plan

## Summary

Replace the current Travelplanio UI with the v0 design from `travelplanio-landing-page.zip` while preserving real auth, Supabase persistence, AI itinerary generation, editable itineraries, sharing, and the existing interactive map implementation. The migration also removes Spanish/i18n routing and theme switching for the first version without keeping backward-compatible locale redirects, updates `DESIGN.md`, and treats unfinished v0 actions as mock UI until their backing behavior is implemented.

## Phase 1: Route, Theme, and Design Baseline

- [x] Move the primary route model from locale-prefixed pages to English-only routes: `/`, `/login`, `/signup`, `/app`, `/app/profile`, `/app/new`, `/app/itineraries/[id]`, and `/itineraries/[id]` ([spec: MVP Scope](../specs/travelplanio-product-scope.md#mvp-scope), [spec: Main Routes and Pages](../specs/application-architecture.md#main-routes-and-pages)).
- [x] Remove locale-prefixed `/en/*` and `/es/*` route trees instead of keeping backward-compatible redirects ([spec: MVP Scope](../specs/travelplanio-product-scope.md#mvp-scope), [spec: Recommended Architecture](../specs/application-architecture.md#recommended-architecture)).
- [x] Remove visible language switching, Spanish UI paths, and i18n-only code that no longer serves the English-only product ([spec: MVP Scope](../specs/travelplanio-product-scope.md#mvp-scope)).
- [x] Remove visible theme switching and refactor providers/styles toward the fixed v0 theme where practical ([spec: Recommended Architecture](../specs/application-architecture.md#recommended-architecture), [spec: Visual System](../DESIGN.md#visual-system)).
- [x] Audit the v0 archive before copying code, reusing existing dependencies where possible and asking before adding new production dependencies ([spec: Constraints](../specs/travelplanio-product-scope.md#constraints)).

## Phase 2: Landing, Navigation, and Shared Assets

- [x] Port the v0 landing page sections into the real app, keeping landing content static and ensuring signed-out CTAs link to real auth routes ([spec: Page Patterns](../DESIGN.md#page-patterns), [spec: Main Components](../specs/application-architecture.md#main-components)).
- [x] Update public and app headers so signed-in users see settings and user controls instead of login/get-started actions ([spec: User Capabilities](../specs/accounts-data-sharing.md#user-capabilities), [spec: Navigation](../DESIGN.md#navigation)).
- [x] Implement the authenticated user menu with Dashboard first, View Profile second, and no Settings menu item because settings uses the gear icon ([spec: User Capabilities](../specs/accounts-data-sharing.md#user-capabilities), [spec: Main Components](../specs/application-architecture.md#main-components)).
- [x] Add a local default travel image asset and shared usage pattern for v0 trip/activity image slots until dynamic imagery is added ([spec: User Capabilities](../specs/itinerary-planning.md#user-capabilities), [spec: Components](../DESIGN.md#components)).
- [x] Update metadata, sitemap, and robots behavior for English-only public routes ([spec: Main Routes and Pages](../specs/application-architecture.md#main-routes-and-pages)).

## Phase 3: Authenticated App and Itinerary Migration

- [x] Replace the dashboard UI with the v0 trip-card layout backed by real saved itinerary data instead of static v0 arrays ([spec: Page Patterns](../DESIGN.md#page-patterns), [spec: User Capabilities](../specs/accounts-data-sharing.md#user-capabilities)).
- [x] Keep v0 mock interactions for favorites, duplicate trip, settings, subscription, notifications, and explore without persistence or mutating server calls ([spec: Constraints](../specs/travelplanio-product-scope.md#constraints), [spec: Editing Constraints](../specs/itinerary-planning.md#editing-constraints)).
- [x] Restyle login, signup, profile, and new-itinerary pages to match the v0 visual language while preserving current server actions and validation ([spec: Security Requirements](../specs/application-architecture.md#security-requirements), [spec: Page Patterns](../DESIGN.md#page-patterns)).
- [x] Adapt the v0 itinerary detail layout to the existing itinerary view model, sharing controls, public read-only mode, and placeholder edit/add/delete controls ([spec: User Capabilities](../specs/itinerary-planning.md#user-capabilities), [spec: Editing Constraints](../specs/itinerary-planning.md#editing-constraints)).
- [x] Preserve the existing `ItineraryMap` behavior with MapLibre, MapTiler, ordered pins, route line, popups, and current fallback provider behavior rather than using the v0 static map mock ([spec: Place and Map Requirements](../specs/itinerary-planning.md#place-and-map-requirements), [spec: Map and Place Search Strategy](../specs/application-architecture.md#map-and-place-search-strategy)).

## Phase 2.5: Exact v0 Landing Match

- [x] Replace approximate landing styling with the exact v0 color tokens, spacing, hover helpers, and dark visual treatment while keeping the fixed-theme product decision.
- [x] Match the v0 public navbar on desktop and mobile, preserving the user caveat that signed-in users see settings and avatar controls instead of login/get-started.
- [x] Match the v0 hero copy, capitalization, badge, CTA buttons, remote reviewer avatar images, rating row, and Paris Adventure mockup.
- [x] Keep real routes for auth CTAs: signed-out start actions go to `/signup`, login actions go to `/login`, and signed-in dashboard actions go to `/app`.
- [x] Verify the landing route against mobile dimensions so the first viewport visually matches the v0 reference.

## Phase 4: Cleanup and Verification

- [x] Remove unused locale/theme components, dictionaries, imports, and route wrappers after the English-only fixed-theme migration is complete ([spec: Recommended Architecture](../specs/application-architecture.md#recommended-architecture)).
- [x] Confirm no browser bundle exposes Supabase service role keys, AI credentials, or privileged Google Places keys ([spec: Security Requirements](../specs/application-architecture.md#security-requirements)).
- [x] Check that placeholder v0 actions do not write to Supabase, call mutating server actions, or misrepresent persistent state ([spec: Constraints](../specs/accounts-data-sharing.md#constraints)).
- [x] Verify key route rendering for landing, login, signup, dashboard redirects, create redirects, and profile redirects; headless browser screenshot verification was attempted but blocked by the local Edge GPU runtime ([spec: Accessibility and Responsiveness](../DESIGN.md#accessibility-and-responsiveness)).
- [x] Update `DESIGN.md`, specs, and this plan if implementation reveals a route, visual, or behavior decision that changes scope ([spec: Spec Alignment](../DESIGN.md#spec-alignment)).

## Verification

- [x] `pnpm lint` passes.
- [x] `pnpm build` passes.
- [x] English-only routes render and `/en/*` or `/es/*` route trees are not kept as compatibility paths.
- [x] Signed-out users see login/get-started on landing; signed-in users see settings and user controls.
- [x] User menu shows Dashboard first and View Profile second, with no Settings item.
- [x] Dashboard uses real saved itineraries and default travel imagery instead of static v0 arrays.
- [x] Itinerary pages use the new v0 layout while preserving sharing, read-only public views, and the current interactive map.
- [x] Placeholder v0 actions remain mock behavior and do not persist data.
