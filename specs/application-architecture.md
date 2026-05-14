# Application Architecture

Travelplanio is a production-oriented Next.js App Router application with server-side AI, Supabase-backed persistence, internationalized routes, and responsive itinerary/map layouts.

## Recommended Architecture

- Use Next.js App Router with TypeScript.
- Use pnpm for package management.
- Use Supabase Auth and Postgres for identity and data.
- Use Supabase RLS as the primary database authorization layer.
- Use Tailwind CSS and shadcn/ui for a modern minimalist interface.
- Use locale-prefixed routes for English and Spanish content.
- Use dark mode by default with a visible theme switcher.
- Use Vercel AI SDK with Vercel AI Gateway for AI calls.
- Use Gemini 3.1 Flash Lite as the configured Gateway model.
- Use server-side route handlers or server actions for AI generation and database writes.
- Use Google Places from server-side code for place search and enrichment.
- Use MapLibre GL JS client-side for interactive map rendering.
- Use MapTiler styles for the MapLibre base map: `basic-v2` for light mode and `dataviz-dark` for dark mode.

## Security Requirements

- Supabase service role keys are never exposed to client code.
- AI provider credentials and Gateway credentials are never exposed to client code.
- Google Places API keys are restricted and used server-side for privileged requests where possible.
- MapTiler public keys can be exposed only through `NEXT_PUBLIC_MAPTILER_KEY`; private service keys are not used in browser code.
- AI output is validated with Zod before saving.
- Authenticated routes require a valid Supabase session.
- Mutating actions verify ownership through Supabase and RLS.

## Main Routes and Pages

- `/[locale]`: SEO landing page with conversion copy and sign-up calls to action.
- `/[locale]/login`: login page.
- `/[locale]/signup`: sign-up page with username and display name collection.
- `/[locale]/app`: authenticated dashboard with saved itineraries and new generation entry point.
- `/[locale]/app/profile`: authenticated profile page for viewing and updating username and display name.
- `/[locale]/app/new`: itinerary generation form.
- `/[locale]/app/itineraries/[id]`: editable owner itinerary view.
- `/[locale]/itineraries/[id]`: public read-only itinerary view when sharing is enabled.
- `/favicon.svg`: static favicon asset used by root metadata and excluded from the locale proxy.
- `/sitemap.xml`: sitemap output.
- `/robots.txt`: robots policy output.

## Main Components

- `LandingHero`: product positioning, value proposition, and primary CTA.
- `LandingRoutePreview`: concrete itinerary preview with ordered stops and a visual map panel.
- `PublicHeader`: shared public navigation with landing anchors, signed-out auth links, signed-in app entry, locale switching, and theme switching.
- `AppHeader`: shared authenticated navigation for dashboard, new itinerary, theme, locale, and logout.
- `MobileMenu`: full-screen hamburger navigation for public and authenticated mobile headers.
- `SiteFooter`: landing footer with centered brand copy and copyright.
- `LocaleSwitcher`: visible language switcher for English and Spanish.
- `ThemeSwitcher`: dark/light mode control with dark default.
- Root layout loads Geist Sans and Geist Mono through `next/font/google`.
- `AuthForm`: shared sign-up and login form patterns.
- `ItineraryGenerationForm`: destination and optional date input.
- `ItineraryLayout`: responsive desktop split view and mobile tab switcher.
- `DayPanel`: day grouping and summary display.
- `ActivityCard`: editable card for activity or meal stop details.
- `ActivityList`: ordered draggable list scoped to one day.
- `ItineraryMap`: MapLibre map with theme-aware MapTiler styles, ordered activity pins, and a straight-line route.
- `ShareToggle`: owner-only public sharing control.
- `ReadonlyBanner`: public view indicator for non-owner visitors.

## AI Generation Flow

- Authenticated user submits destination and optional date range.
- Server validates request and determines itinerary day count.
- Server calls Vercel AI SDK through Vercel AI Gateway using the configured Gemini model.
- AI is instructed to return only JSON matching the itinerary schema.
- Server validates the response with Zod.
- Server enriches or verifies place data through Google Places when needed.
- Server stores itinerary, days, activities, and generation metadata in Supabase.
- Client renders the saved itinerary from database data, not raw AI output.

## Map and Place Search Strategy

- MVP generation can use AI-provided place candidates, then enrich matches with Google Places.
- Persist Google Place IDs, display names, addresses, coordinates, and minimal provider metadata.
- Render persisted coordinates in MapLibre GL JS with MapTiler base styles.
- Resolve map styles from `NEXT_PUBLIC_MAPTILER_KEY`, `NEXT_PUBLIC_MAPTILER_LIGHT_STYLE`, and `NEXT_PUBLIC_MAPTILER_DARK_STYLE`, with `NEXT_PUBLIC_MAP_STYLE_URL` retained as a legacy fallback.
- The MapLibre instance should not be recreated for theme changes; style changes update the existing map and restore route overlays after style load.
- MapLibre initialization waits until the map container has non-zero dimensions and resizes with layout changes.
- If a generated place cannot be confidently matched, save the textual place data and allow later user correction.
- Phase 2 manual search should reuse the same Google Places server-side integration after an itinerary exists.

## Related Specs

- [Travelplanio Product Scope](./travelplanio-product-scope.md) - product and UX boundaries.
- [Itinerary Planning](./itinerary-planning.md) - itinerary behavior and map requirements.
- [Accounts, Data, and Sharing](./accounts-data-sharing.md) - database and access control requirements.

## Source

- Planned: `app/`
- Planned: `components/`
- Planned: `lib/`
- Planned: `proxy.ts`
- Planned: `supabase/`
