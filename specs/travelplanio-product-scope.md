# Travelplanio Product Scope

Travelplanio is an AI-powered itinerary planner for one destination at a time. It helps travelers quickly generate, save, edit, map, and share simple day-by-day travel plans.

## Product Goals

- Visitors can understand Travelplanio from an SEO-focused landing page and convert to sign up.
- Visitors can open the itinerary creation form and enter destination/dates before creating an account.
- Users can sign up, log in, and manage their own saved itineraries.
- Users can generate a structured itinerary for one destination using optional start and end dates.
- Users can save, revise, reorder, and share generated itineraries.
- Shared itineraries can be viewed by anyone only when the owner enables public sharing.
- The first version is English-only, simple, robust, production-oriented, and avoids unnecessary abstractions.

## MVP Scope

- Next.js App Router web app with TypeScript and pnpm.
- Supabase Auth using email and password.
- User profile data includes username and display name.
- Itinerary generation supports one destination at a time.
- The generation form asks for destination plus optional start and end dates.
- Signed-out visitors can fill the generation form, but actual itinerary generation requires sign-up or sign-in.
- When a signed-out visitor submits the generation form, the auth modal appears and successful auth resumes itinerary generation with the pending destination and dates.
- If dates are omitted, the generated itinerary defaults to one day.
- Each itinerary day contains two morning activities, one lunch place, two afternoon activities, and one dinner place.
- AI output is structured JSON and must pass validation before persistence.
- Users can save generated itineraries.
- Users can add Google Place-backed activities, delete activities, and reorder activities within days. Activity details are provider-backed and not manually edited in the first version.
- Desktop view shows itinerary/activity panels on the left and an interactive map on the right.
- Mobile view lets users switch between itinerary and map views.
- Landing secondary demo CTAs open a public read-only example itinerary instead of fake video behavior.
- The map uses the existing interactive map implementation with one polished fixed style for the v0 visual design.
- English is the only supported language in the first version.
- Primary routes are not locale-prefixed.
- Locale-prefixed `/en/*` and `/es/*` routes are not supported in the first version.
- The v0 visual design is the fixed theme for the first version; users do not switch between dark and light modes.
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
- Payments or subscriptions backend implementation.
- Landing pricing display shows the intended Free, Trip Pass, and Pro model before checkout is implemented.
- Duplicate-trip behavior, account settings, notification preferences, subscription management, and public trip exploration.
- Native mobile apps.
- User-selectable map styles such as satellite, outdoor, or watercolor.
- User-selectable theme modes.
- Spanish localization.
- Phase 2 AI editing actions.
- Manual place search before an initial itinerary exists.

## Constraints

- Users can only edit their own itineraries.
- Shared itineraries are read-only for non-owners.
- Supabase service role keys and AI API keys are never exposed to the browser.
- AI responses are validated before saving.
- Phase 2 needs should influence data shape, not add MVP UI or behavior.
- Placeholder UI copied from the v0 design may be visible before backing functionality exists, but it must not imply durable database changes unless the behavior is actually implemented.

## Related Specs

- [Itinerary Planning](./itinerary-planning.md) - itinerary generation, editing, map behavior, and place data.
- [Accounts, Data, and Sharing](./accounts-data-sharing.md) - auth, ownership, sharing, database, and RLS.
- [Application Architecture](./application-architecture.md) - framework, routes, components, and integration choices.

## Source

- Planned: `app/`
- Planned: `app/sitemap.ts`
- Planned: `app/robots.ts`
