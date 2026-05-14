# Specs Index

Quick reference to all system specs. Search-optimized with keywords.

---

## [Travelplanio Product Scope](./travelplanio-product-scope.md)

Travelplanio MVP, product goals, landing page, SEO, conversion copy, English Spanish i18n, dark mode, light mode, MapTiler map theme styles, no map style selector, MVP versus Phase 2 boundaries.

**Source**: planned `app/[locale]/`, `messages/`, `app/sitemap.ts`, `app/robots.ts`

---

## [Itinerary Planning](./itinerary-planning.md)

AI itinerary generation, structured JSON, destination planning, dates, one-day default, activity cards, drag and drop ordering, day views, editing, deleting, adding activities, maps, Google Places, MapLibre pins, MapTiler styles, basic-v2, dataviz-dark, numbered markers, route line, map popups.

**Source**: `components/itinerary/`, `lib/maps/`, planned `app/[locale]/itineraries/`, `app/api/itineraries/`, `lib/ai/`, `lib/places/`

---

## [Accounts, Data, and Sharing](./accounts-data-sharing.md)

Supabase Auth, email password login, profiles, profile page, usernames, display names, itineraries, itinerary days, activities, RLS policies, public share toggle, read-only shared itineraries, owner-only editing.

**Source**: planned `lib/supabase/`, `supabase/migrations/`, `app/[locale]/login/`, `app/[locale]/signup/`, `app/[locale]/app/profile/`

---

## [Application Architecture](./application-architecture.md)

Next.js App Router TypeScript, pnpm, Tailwind, shadcn/ui, server actions, route handlers, Vercel AI SDK, Vercel AI Gateway, Gemini 3.1 Flash Lite, environment variables, routes, shared navigation, app header, public header, mobile hamburger menu, landing footer, favicon, landing route preview, profile route, components, security constraints, MapLibre, MapTiler, NEXT_PUBLIC_MAPTILER_KEY, NEXT_PUBLIC_MAP_STYLE_URL, next-themes.

**Source**: `app/`, `components/`, `lib/`, `proxy.ts`, `supabase/`

---
