# Travelplanio Product Scope

Travelplanio is an AI-powered itinerary planner for city, regional, and country travel scopes. It helps travelers quickly generate, save, edit, map, and collaborate on simple day-by-day travel plans.

## Product Goals

- Visitors can understand Travelplanio from an SEO-focused landing page and convert to sign up.
- Visitors can open the itinerary creation form and enter destination/dates before creating an account.
- Users can sign up, log in, and manage their own saved itineraries.
- Users can generate a structured single-base or multi-base itinerary for a selected city, region, or country using optional start and end dates.
- Users can save, revise, reorder, and collaborate on generated itineraries.
- Users can privately invite existing Travelplanio users to collaborate on an itinerary.
- Users can upgrade through Stripe-hosted Checkout and manage billing through the Stripe-hosted Customer Portal.
- The first version is English-only, simple, robust, production-oriented, and avoids unnecessary abstractions.

## MVP Scope

- Next.js App Router web app with TypeScript and pnpm.
- Supabase Auth using email and password.
- User profile data includes username and display name.
- Itinerary generation supports one selected city, region, or country scope at a time.
- City trips use one base. Regional and country trips let Travelplanio choose an ordered route or let users choose city bases within the selected scope.
- Multi-base trips assign every day to one city base and show approximate inter-base transitions separately from visitable stops.
- The generation form asks for destination plus optional start and end dates, and reveals compact route controls only for broad scopes.
- Signed-out visitors can fill the generation form, but actual itinerary generation requires sign-up or sign-in.
- When a signed-out visitor submits the generation form, the auth modal appears and successful auth resumes itinerary generation with the pending destination and dates.
- If dates are omitted, the generated itinerary defaults to one day.
- Each itinerary day contains two morning activities, one lunch place, two afternoon activities, and one dinner place.
- AI output is structured JSON and must pass validation before persistence.
- Users can save generated itineraries.
- Users can add Google Place-backed activities, delete activities, and reorder activities within days. Activity details are provider-backed and not manually edited in the first version.
- Free supports up to 5 basic trips, 3 days/trip, 1 AI trip/month, 3 AI edits/month, private saved trip workspaces, and no collaboration.
- Trip Pass costs $4.99 one-time and unlocks one existing owned itinerary for up to 21 days, 5 AI trip generations for that itinerary, 50 AI edits for that itinerary, and collaboration on that itinerary.
- Trip Pass is never a prepaid credit and cannot be bought before a trip exists. It is attached to one `itinerary_id` after successful Stripe checkout and webhook processing.
- Users can unlock an existing owned itinerary with Trip Pass from dashboard trip actions or premium limit prompts.
- Pro costs $39.99/year or $4.99/month and unlocks up to 20 premium trips, 21 days/trip, 10 AI trip generations/month, 100 AI edits/month, and collaboration account-wide.
- All tiers support up to 12 activities/stops per day.
- If AI trip generation is unavailable because of usage limits, users can create a blank itinerary canvas and add days/stops manually within their plan limits.
- Owners can invite existing Travelplanio users as editor collaborators on a saved itinerary.
- Editor collaborators can view shared trips from their own account and edit itinerary content where editing features already exist.
- Collaborators cannot delete the trip, remove the owner, manage collaborators, or manage billing/entitlements.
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

- Multi-country trips and post-creation editing of a trip's selected geographic scope or ordered base sequence.
- Dedicated road-trip planning, live transport schedules, ticket booking, and lodging booking.
- Public itinerary discovery.
- Anonymous collaboration.
- Anyone-with-link editing.
- Public read-only user itinerary sharing.
- Pending email invites for users who do not exist.
- Real-time multiplayer presence.
- Comments.
- Ownership transfer.
- Offline mode.
- Custom payment forms, embedded checkout, Payment Element, and in-app card collection.
- Duplicate-trip behavior, account settings, notification preferences, subscription management, and public trip exploration.
- Native mobile apps.
- User-selectable map styles such as satellite, outdoor, or watercolor.
- User-selectable theme modes.
- Spanish localization.
- Phase 2 AI editing actions.
- Manual place search before an initial itinerary exists.

## Constraints

- Users can edit itineraries they own or itineraries where they are authenticated editor collaborators.
- Collaboration requires Pro or an active Trip Pass for the itinerary.
- Paid access is granted from verified Stripe webhook events, not from success URLs.
- Trip Pass access is not granted by visiting a checkout success URL. Webhooks create active Trip Pass rows only for existing owned itineraries.
- Trip Pass itineraries cannot change destination because the unlock is tied to the saved trip and destination, not to a transferable trip slot.
- Stripe Customers are created lazily when checkout or billing management starts, not on signup.
- Public read-only user itinerary sharing is out of scope for MVP; collaboration is private and authenticated.
- Collaboration invites only target existing Travelplanio users.
- Supabase service role keys and AI API keys are never exposed to the browser.
- AI responses are validated before saving.
- Phase 2 needs should influence data shape, not add MVP UI or behavior.
- Placeholder UI copied from the v0 design may be visible before backing functionality exists, but it must not imply durable database changes unless the behavior is actually implemented.

## Related Specs

- [Itinerary Planning](./itinerary-planning.md) - itinerary generation, editing, map behavior, and place data.
- [Accounts, Data, and Sharing](./accounts-data-sharing.md) - auth, ownership, collaboration, database, and RLS.
- [Application Architecture](./application-architecture.md) - framework, routes, components, and integration choices.

## Source

- Planned: `app/`
- Planned: `app/sitemap.ts`
- Planned: `app/robots.ts`
