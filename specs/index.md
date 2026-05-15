# Specs Index

Quick reference to all system specs. Search-optimized with keywords.

---

## [Travelplanio Product Scope](./travelplanio-product-scope.md)

Travelplanio MVP, product goals, landing page, SEO, conversion copy, public itinerary creation form, auth-gated generation, English-only UI, non-locale routes, no legacy locale redirects, fixed v0 visual theme, no theme switcher, no language switcher, default trip images, placeholder v0 actions, no map style selector, MVP versus Phase 2 boundaries.

**Source**: planned `app/`, `app/sitemap.ts`, `app/robots.ts`

---

## [Itinerary Planning](./itinerary-planning.md)

AI itinerary generation, structured JSON, destination planning, mandatory Google Places destination selection, Google Places destination autocomplete, custom date picker, full-screen generation overlay, dates, one-day default, activity cards, day views, v0 trip layout, compact dashboard trip cards, persisted trip-detail favorite/delete, placeholder edit/add/delete/reorder controls, default travel image placeholders, maps, Google Places, MapLibre pins, MapTiler fixed style, Leaflet fallback, numbered markers, route line, map popups.

**Source**: `components/itinerary/`, `lib/maps/`, planned `app/itineraries/`, `app/api/itineraries/`, `lib/ai/`, `lib/places/`

---

## [Accounts, Data, and Sharing](./accounts-data-sharing.md)

Supabase Auth, email password login, auth modal, pending guest itinerary generation, profiles, profile page, user menu, dashboard menu item, view profile, settings gear, persisted itinerary favorites, dashboard itinerary delete, trip-detail itinerary delete, placeholder settings, placeholder subscription, usernames, display names, itineraries, itinerary days, activities, RLS policies, public share toggle, read-only shared itineraries, owner-only editing.

**Source**: planned `lib/supabase/`, `supabase/migrations/`, `app/login/`, `app/signup/`, `app/app/profile/`

---

## [Application Architecture](./application-architecture.md)

Next.js App Router TypeScript, pnpm, Tailwind, shadcn/ui, server actions, route handlers, Google Places autocomplete API route, Google Places details validation, Vercel AI SDK, Vercel AI Gateway, Gemini 3.1 Flash Lite, environment variables, English-only routes, public `/new` creation route, no legacy locale redirects, shared navigation, app header, public header, mobile hamburger menu, settings gear, user menu, landing footer, favicon, landing route preview, profile route, components, security constraints, MapLibre, MapTiler, NEXT_PUBLIC_MAPTILER_KEY, NEXT_PUBLIC_MAP_STYLE_URL, fixed theme, v0 design.

**Source**: `app/`, `components/`, `lib/`, `proxy.ts`, `supabase/`

---
