# Travelplanio Product Scope

Travelplanio is an AI-powered itinerary planner for one destination at a time. It helps travelers quickly generate, save, edit, map, and share simple day-by-day travel plans.

## Product Goals

- Visitors can understand Travelplanio from an SEO-focused landing page and convert to sign up.
- Users can sign up, log in, and manage their own saved itineraries.
- Users can generate a structured itinerary for one destination using optional start and end dates.
- Users can save, revise, reorder, and share generated itineraries.
- Shared itineraries can be viewed by anyone only when the owner enables public sharing.
- The first version is simple, robust, production-oriented, and avoids unnecessary abstractions.

## MVP Scope

- Next.js App Router web app with TypeScript and pnpm.
- Supabase Auth using email and password.
- User profile data includes username and display name.
- Itinerary generation supports one destination at a time.
- The generation form asks for destination plus optional start and end dates.
- If dates are omitted, the generated itinerary defaults to one day.
- Each itinerary day contains two morning activities, one lunch place, two afternoon activities, and one dinner place.
- AI output is structured JSON and must pass validation before persistence.
- Users can save generated itineraries.
- Users can edit, delete, add, and reorder activities within days.
- Desktop view shows itinerary/activity panels on the left and an interactive map on the right.
- Mobile view lets users switch between itinerary and map views.
- The map uses a single polished style per theme: clean light map in light mode and low-noise dark map in dark mode.
- English and Spanish are supported with visible language switching.
- Locale-prefixed URLs use `/en` and `/es`.
- Dark mode is the default, and light mode is available.
- UI is modern, minimalist, responsive, and built with Tailwind and shadcn/ui.
- Landing and public pages include clean URLs, metadata, sitemap, robots rules, and conversion-oriented copy.

## Phase 2 Scope

- Users can ask AI to add recommendations to an existing itinerary.
- Users can regenerate one activity.
- Users can regenerate one day.
- Users can make a day more relaxed or more fast-paced.
- Users can make a day cheaper or more expensive.
- Users can add a food stop with AI assistance.
- Users can manually search places or activities only after the first itinerary has been generated.

## Out of Scope for MVP

- Multi-destination trips.
- Collaborative editing.
- Real-time multiplayer presence.
- Offline mode.
- Payments or subscriptions.
- Native mobile apps.
- User-selectable map styles such as satellite, outdoor, or watercolor.
- Phase 2 AI editing actions.
- Manual place search before an initial itinerary exists.

## Constraints

- Users can only edit their own itineraries.
- Shared itineraries are read-only for non-owners.
- Supabase service role keys and AI API keys are never exposed to the browser.
- AI responses are validated before saving.
- Phase 2 needs should influence data shape, not add MVP UI or behavior.

## Related Specs

- [Itinerary Planning](./itinerary-planning.md) - itinerary generation, editing, map behavior, and place data.
- [Accounts, Data, and Sharing](./accounts-data-sharing.md) - auth, ownership, sharing, database, and RLS.
- [Application Architecture](./application-architecture.md) - framework, routes, components, and integration choices.

## Source

- Planned: `app/[locale]/`
- Planned: `messages/`
- Planned: `app/sitemap.ts`
- Planned: `app/robots.ts`
