# Specs Index

Quick reference to all system specs. Search-optimized with keywords.

---

## [Travelplanio Product Scope](./travelplanio-product-scope.md)

Travelplanio MVP, product goals, landing page, SEO, conversion copy, pricing, Stripe Checkout, Stripe Customer Portal, Free plan, existing-itinerary-only Trip Pass, Pro subscription, public itinerary creation form, blank itinerary fallback, private authenticated collaboration, editor collaborators, public demo itinerary CTA, no public read-only user itinerary sharing, auth-gated generation, English-only UI, non-locale routes, no legacy locale redirects, fixed v0 visual theme, no theme switcher, no language switcher, Google Places activity photos, default fallback trip images, placeholder v0 actions, no map style selector, MVP versus Phase 2 boundaries.

**Source**: planned `app/`, `app/sitemap.ts`, `app/robots.ts`

---

## [Itinerary Planning](./itinerary-planning.md)

AI itinerary generation, blank itinerary creation, structured JSON, AI-facing schemas, server-owned destination dates locale ordering Google Place IDs coordinates provider payloads, all initial generated stops must resolve to Google Places, selected destination viewport validation, tight city-only destination scope, AI edit destination scope validation, no default metro-area expansion, duplicate generated place rejection, banned logistics stops, no airport arrival, no hotel check-in, no transfer-only stops, Google Places resolution confidence, low-confidence generated place rejection, Google-derived category, AI fallback category, exact 3 AI title suggestions, exact 3 AI day title description suggestions, exact 3 AI activity replacement candidates, target stop count day edits, destination planning, mandatory Google Places destination selection, plan limits, date hard limits, max 21 day date picker cap, usage events, AI usage gating, AI trip regeneration usage, premium paywall modal, hard cap usage label, tier-aware premium prompts, Pro AI reset messaging, Trip Pass AI limit messaging, 12 activities per day, Google Places destination autocomplete, Google Places activity autocomplete, manual activity place validation, stop notes, visible activity notes, note character limit, multiline notes, private editor collaboration, shared-with-you dashboard trips, collaborator editing, owner-only controls, Google Places activity photos, expandable full-week opening hours, weekday hours disclosure, Google Maps POIs, POI detail card, map card no notes, desktop duplicate provider detail omission, add POI to trip, photo attribution, custom date picker, full-screen generation overlay, dates, one-day default, compact trip header stats, approximate total time, coordinate-based transfer estimates, informative day tabs, empty day state, Google Place-backed activity cards, compact unselected activity cards, rich selected activity details, selected activity expansion, day views, full-width premium itinerary workspace, supporting map, day-scoped Google Maps map, card-to-map sync, map-to-card sync, contextual owner controls, trip title edit, day edit, AI trip regeneration preview, AI title suggestions, AI day title description suggestions, AI day regeneration, AI day pace edits, AI activity replacement, AI activity detail adjustment, place-only activity add, manual activity insertion, add activity between stops, day add, day delete, activity reorder, compact dashboard trip cards, dashboard Trip Pass badge, dashboard Trip Pass unlock action, dashboard calendar-day created labels, persisted trip-detail favorite/delete, default travel image placeholders, Google Maps JavaScript API, native POI clicks, stable numbered markers, selected-day route line, dark map style.

**Source**: `components/itinerary/`, `lib/maps/`, planned `app/app/itineraries/`, `app/api/itineraries/`, `lib/ai/`, `lib/places/`

---

## [Accounts, Data, and Sharing](./accounts-data-sharing.md)

Supabase Auth, email password login, forgot password, password reset email, password recovery callback, auth modal route cleanup, pending guest itinerary generation, profiles, account settings page, Profile Security Subscription Usage sections, account usage, quota, monthly AI usage, active Trip Pass usage, no Help Center settings, no Notifications settings, billing overview, subscription status, Pro avatar badge, Stripe customer ID, Stripe subscription ID, Trip Pass rows, user billing, usage events, avatar account menu, dashboard button, account settings menu item, no global settings gear, persisted itinerary favorites, dashboard itinerary delete, dashboard Trip Pass unlock, trip-detail itinerary delete, usernames, display names, private collaboration invites, existing-user collaborator search, itinerary collaborators, editor role, shared dashboard trips, itineraries, itinerary days, activities, AI edit previews, AI edit access, RLS policies, private authenticated collaboration, no public read-only user itinerary sharing, owner-only destructive controls.

**Source**: planned `lib/supabase/`, `supabase/migrations/`, `app/login/`, `app/signup/`, `app/app/settings/`

---

## [Application Architecture](./application-architecture.md)

Next.js App Router TypeScript, pnpm, Tailwind, shadcn/ui, server actions, route handlers, Supabase password reset, auth callback route, Stripe webhook route, Stripe Checkout Sessions, existing-itinerary Trip Pass checkout metadata, Stripe Customer Portal, lazy Stripe Customer creation, billing entitlements, entitlement-aware paywall prompts, Pro reset date, account usage summary helper, collaboration server actions, itinerary access helpers, activity notes server action, AI edit server actions, AI preview apply workflow, AI edit Google Places destination scope validation, AI day title description suggestions, Places API New autocomplete API route, Places API New autocomplete session tokens, Places API New POI API route, Places API New photo route, Places API New details validation, Places API New field masks, Google gateway, Google API SKU logging, Google API dedupe, Google API rate limits, Google API kill switches, activity place details validation, Google Maps JavaScript API, no Google Routes API calls, Vercel AI SDK, Vercel AI Gateway, Gemini 3.1 Flash Lite, environment variables, GOOGLE_PLACES_ENABLED, GOOGLE_PLACE_PHOTOS_ENABLED, GOOGLE_RICH_PLACE_DETAILS_ENABLED, GOOGLE_POI_DISCOVERY_ENABLED, NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_ENABLED, English-only routes, public `/new` creation route, authenticated `/app?tab=create` route, date picker cap, public `/trip-pass` explanation route, public `/demo/rome` static example itinerary route, SEO metadata, metadataBase, Open Graph, Twitter cards, JSON-LD, sitemap, robots, noindex private routes, noindex public share compatibility routes, optimized local WebP demo images, no legacy locale redirects, shared navigation, app header, public header, mobile hamburger menu, avatar account menu, account settings route, landing footer, favicon, landing route preview, itinerary workspace components, selected-day map contract, weekly hours UI, security constraints, NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY, fixed theme, v0 design.

**Source**: `app/`, `components/`, `lib/`, `proxy.ts`, `supabase/`

---
