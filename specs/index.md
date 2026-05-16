# Specs Index

Quick reference to all system specs. Search-optimized with keywords.

---

## [Travelplanio Product Scope](./travelplanio-product-scope.md)

Travelplanio MVP, product goals, landing page, SEO, conversion copy, public itinerary creation form, auth-gated generation, English-only UI, non-locale routes, no legacy locale redirects, fixed v0 visual theme, no theme switcher, no language switcher, Google Places activity photos, default fallback trip images, placeholder v0 actions, no map style selector, MVP versus Phase 2 boundaries.

**Source**: planned `app/`, `app/sitemap.ts`, `app/robots.ts`

---

## [Itinerary Planning](./itinerary-planning.md)

AI itinerary generation, structured JSON, destination planning, mandatory Google Places destination selection, Google Places destination autocomplete, Google Places activity photos, photo attribution, custom date picker, full-screen generation overlay, dates, one-day default, compact trip header stats, approximate total time, informative day tabs, empty day state, timeline activity cards, walking time estimates, selected activity expansion, day views, full-width premium itinerary workspace, supporting map, day-scoped map, card-to-map sync, map-to-card sync, view mode, persisted edit mode, trip title edit, day edit, activity edit, activity add, day add, day delete, activity reorder, compact dashboard trip cards, persisted trip-detail favorite/delete, default travel image placeholders, maps, Google Places, MapLibre pins, stable numbered markers, MapTiler fixed style, Leaflet fallback, selected-day route line, dark map popups.

**Source**: `components/itinerary/`, `lib/maps/`, planned `app/itineraries/`, `app/api/itineraries/`, `lib/ai/`, `lib/places/`

---

## [Accounts, Data, and Sharing](./accounts-data-sharing.md)

Supabase Auth, email password login, auth modal, pending guest itinerary generation, profiles, account settings page, avatar account menu, dashboard button, account settings menu item, subscription placeholder, help center placeholder, no global settings gear, persisted itinerary favorites, dashboard itinerary delete, trip-detail itinerary delete, usernames, display names, itineraries, itinerary days, activities, RLS policies, public share toggle, read-only shared itineraries, owner-only editing.

**Source**: planned `lib/supabase/`, `supabase/migrations/`, `app/login/`, `app/signup/`, `app/app/settings/`, `app/app/profile/`

---

## [Application Architecture](./application-architecture.md)

Next.js App Router TypeScript, pnpm, Tailwind, shadcn/ui, server actions, route handlers, Google Places autocomplete API route, Google Places details validation, Vercel AI SDK, Vercel AI Gateway, Gemini 3.1 Flash Lite, environment variables, English-only routes, public `/new` creation route, no legacy locale redirects, shared navigation, app header, public header, mobile hamburger menu, avatar account menu, account settings route, profile compatibility redirect, landing footer, favicon, landing route preview, itinerary workspace components, selected-day map contract, security constraints, MapLibre, MapTiler, NEXT_PUBLIC_MAPTILER_KEY, NEXT_PUBLIC_MAP_STYLE_URL, fixed theme, v0 design.

**Source**: `app/`, `components/`, `lib/`, `proxy.ts`, `supabase/`

---
