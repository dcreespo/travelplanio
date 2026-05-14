# Travelplanio MVP Implementation Plan

## Summary

Build Travelplanio as a production-oriented Next.js App Router app for AI-generated single-destination itineraries. The MVP uses Supabase Auth/Postgres with RLS, structured AI output from Gemini 3.1 Flash Lite through Vercel AI Gateway, Google Places enrichment, MapLibre map display, English/Spanish locale routes, dark-first theming, and read-only public sharing through an itinerary visibility toggle.

## Phase 1: Project Foundation

- [x] Scaffold the Next.js App Router project with TypeScript and pnpm, then add Tailwind, shadcn/ui, linting, formatting, and baseline environment variable examples. ([spec: Recommended Architecture](../specs/application-architecture.md#recommended-architecture))
- [x] Create the locale-prefixed route structure for `/en` and `/es`, including typed translation dictionaries and a visible language switcher. ([spec: MVP Scope](../specs/travelplanio-product-scope.md#mvp-scope))
- [x] Add dark-first theme support with a visible light/dark toggle and persisted user preference. ([spec: MVP Scope](../specs/travelplanio-product-scope.md#mvp-scope))
- [x] Implement the SEO landing page shell with conversion-focused sections, metadata, clean URLs, `sitemap.xml`, and `robots.txt`. ([spec: Product Goals](../specs/travelplanio-product-scope.md#product-goals))
- [x] Define shared TypeScript types and Zod schemas for itinerary generation, days, activities, place data, and AI validation. ([spec: AI Generation Requirements](../specs/itinerary-planning.md#ai-generation-requirements))

## Phase 2: Auth, Database, and Access Control

- [x] Set up Supabase clients for browser, server components, route handlers, and middleware without exposing service role or AI credentials to the client. ([spec: Security Requirements](../specs/application-architecture.md#security-requirements))
- [x] Create Supabase migrations for `profiles`, `itineraries`, `itinerary_days`, `activities`, and `ai_generations`, including indexes, foreign keys, timestamps, and durable `sort_order` fields. ([spec: Recommended Tables](../specs/accounts-data-sharing.md#recommended-tables))
- [x] Add RLS policies so owners can manage their own data, public users can select only shared itineraries and related rows, and no public write access exists. ([spec: RLS Policy Plan](../specs/accounts-data-sharing.md#rls-policy-plan))
- [x] Implement email/password signup, login, logout, profile creation, username validation, and display name capture. ([spec: User Capabilities](../specs/accounts-data-sharing.md#user-capabilities))
- [x] Add authenticated dashboard and route protection for itinerary creation and owner editing pages. ([spec: Main Routes and Pages](../specs/application-architecture.md#main-routes-and-pages))

## Phase 3: AI Generation and Persistence

- [x] Build the itinerary generation form for destination plus optional start and end dates, defaulting to one day when dates are omitted. ([spec: User Capabilities](../specs/itinerary-planning.md#user-capabilities))
- [x] Implement the server-side AI generation route/action using Vercel AI SDK, Vercel AI Gateway, and the configured Gemini 3.1 Flash Lite model. ([spec: AI Generation Flow](../specs/application-architecture.md#ai-generation-flow))
- [x] Prompt the model to return only schema-compatible JSON with two morning activities, lunch, two afternoon activities, and dinner for each day. ([spec: AI Generation Requirements](../specs/itinerary-planning.md#ai-generation-requirements))
- [x] Validate every AI response with Zod before persistence and record failed validation in `ai_generations`. ([spec: Constraints](../specs/travelplanio-product-scope.md#constraints))
- [x] Enrich or verify generated place candidates with Google Places server-side, storing place IDs, addresses, coordinates, and minimal provider metadata. ([spec: Map and Place Search Strategy](../specs/application-architecture.md#map-and-place-search-strategy))
- [x] Save generated itineraries, days, activities, and generation metadata in one controlled server-side flow. ([spec: Database Schema](../specs/accounts-data-sharing.md#database-schema))

## Phase 4: Itinerary UI, Maps, Sharing, and Polish

- [x] Build the desktop itinerary layout with a left day/activity panel and right MapLibre map panel. ([spec: MVP Scope](../specs/travelplanio-product-scope.md#mvp-scope))
- [x] Build the mobile itinerary layout with switchable itinerary and map views. ([spec: User Capabilities](../specs/itinerary-planning.md#user-capabilities))
- [x] Implement day panels, activity cards, inline editing, add activity, delete activity, and owner-only save behavior. ([spec: Editing Constraints](../specs/itinerary-planning.md#editing-constraints))
- [x] Add drag-and-drop ordering scoped to each day and persist durable sort order updates. ([spec: Editing Constraints](../specs/itinerary-planning.md#editing-constraints))
- [x] Render MapLibre pins for activity coordinates with visible itinerary order and graceful handling for missing coordinates. ([spec: Place and Map Requirements](../specs/itinerary-planning.md#place-and-map-requirements))
- [x] Add the owner-only public sharing toggle and read-only public itinerary page behavior on the canonical itinerary URL. ([spec: Constraints](../specs/accounts-data-sharing.md#constraints))
- [x] Preserve Phase 2 readiness through stable day/activity IDs, categories, meal types, prompt versioning, and reusable place enrichment code without implementing Phase 2 UI. ([spec: Phase 2 Readiness](../specs/itinerary-planning.md#phase-2-readiness))

## Verification

- [x] `pnpm lint` passes.
- [ ] `pnpm test` or the chosen test command passes once tests are added.
- [x] `pnpm build` passes locally.
- [x] Supabase migrations apply cleanly and RLS is enabled on all public tables. ([spec: RLS Policy Plan](../specs/accounts-data-sharing.md#rls-policy-plan))
- [x] Authenticated users can create, edit, delete, reorder, and share only their own itineraries. ([spec: User Capabilities](../specs/accounts-data-sharing.md#user-capabilities))
- [x] Public viewers can open shared itineraries read-only and cannot access private itineraries. ([spec: Constraints](../specs/accounts-data-sharing.md#constraints))
- [x] AI generation rejects malformed responses and never saves invalid itinerary data. ([spec: AI Generation Requirements](../specs/itinerary-planning.md#ai-generation-requirements))
- [ ] English and Spanish routes render localized UI and metadata. ([spec: MVP Scope](../specs/travelplanio-product-scope.md#mvp-scope))
- [ ] Desktop and mobile itinerary/map layouts are manually verified. ([spec: Main Components](../specs/application-architecture.md#main-components))
