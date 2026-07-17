# Application Architecture

Travelplanio is a production-oriented Next.js App Router application with server-side AI, Supabase-backed persistence, English-only routes, and responsive itinerary/map layouts.

## Recommended Architecture

- Use Next.js App Router with TypeScript.
- Use pnpm for package management.
- Use Supabase Auth and Postgres for identity and data.
- Use Supabase RLS as the primary database authorization layer.
- Use Tailwind CSS and shadcn/ui for a modern minimalist interface.
- Use English-only, non-locale-prefixed routes for the first version.
- Do not keep legacy locale redirects; the application should behave like a fresh English-only product.
- Use the v0 visual design as a fixed theme with no visible language or theme switching.
- Use Vercel AI SDK with Vercel AI Gateway for AI calls.
- Use Gemini 3.1 Flash Lite as the configured Gateway model.
- Use server-side route handlers or server actions for AI generation and database writes.
- Use shared server-side itinerary access helpers for owner and editor collaborator access checks.
- Use server actions for AI editing previews and apply operations; prompts, AI credentials, and Google Places validation remain server-side.
- Use Stripe-hosted Checkout Sessions for Trip Pass and Pro purchases.
- Use Stripe-hosted Customer Portal for payment methods, invoices, cancellation, and subscription management.
- Use webhook-backed local billing state for entitlements.
- Use Vercel Web Analytics from the root layout to collect privacy-friendly page-view analytics on deployed Vercel environments.
- Use PostHog EU analytics with `NEXT_PUBLIC_POSTHOG_KEY` and `NEXT_PUBLIC_POSTHOG_HOST`, a local `/ingest` rewrite, wrapper-based event capture, production-only client capture that excludes localhost and Vercel preview hosts, anonymous pre-login tracking, authenticated identification by user ID only, and structured post-generation usefulness feedback.
- Use Places API New from server-side code for destination autocomplete, selected-place validation, manual activity place validation, place search, POI discovery, photo metadata, and enrichment.
- Classify Google destination predictions as city, region, or country, persist provider-backed scope metadata, and validate ordered city bases inside broad scopes before generation.
- Use Google Maps JavaScript API client-side for interactive itinerary map rendering.
- Route server-side Google Places and Place Photos calls through a single Google gateway that owns field masks, SKU labels, structured logging, request dedupe, rate limits, and kill-switch checks.
- Use a single dark Google Maps style that fits the v0 UI.

## Security Requirements

- Supabase service role keys are never exposed to client code.
- AI provider credentials and Gateway credentials are never exposed to client code.
- Google Places API keys are restricted and used server-side for privileged requests where possible.
- Places API New requests use explicit `X-Goog-FieldMask` values and do not use wildcard field masks in production code.
- Google gateway logs include endpoint, source flow, field mask, estimated SKU tier, status, latency, result count, and safe user/trip context without raw search text.
- Google integrations expose environment kill switches for Places, Place Photos, rich place details, POI discovery, and browser maps.
- Google Maps JavaScript API uses a browser-safe, referrer-restricted public key such as `NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY`.
- AI output is validated with Zod before saving.
- AI edit output is validated with Zod before being stored as a preview or applied to itinerary tables.
- Authenticated routes require a valid Supabase session.
- Mutating actions verify ownership through Supabase and RLS.
- Content mutating actions verify owner or editor collaborator access through Supabase and RLS.
- Premium actions verify plan entitlement and usage limits server-side.
- Stripe secret keys and webhook secrets are never exposed to client code.
- Analytics events do not include sensitive destination text, prompts, provider payloads, full addresses, payment details, raw AI output, free-text feedback, localhost traffic, or Vercel preview traffic.
- Owner-only actions such as trip deletion, collaborator management, and billing/entitlement management require itinerary ownership.

## Main Routes and Pages

- `/`: SEO landing page with v0 conversion copy and sign-up calls to action.
- `/new`: public itinerary creation form for signed-out visitors; signed-in users redirect to `/app?tab=create`.
- `/demo/rome`: public static example itinerary using the real itinerary workspace, static demo data, and optimized local WebP images in `public/demo/rome/`, with no authentication or Supabase writes required.
- `/login`: plain fallback login dialog for protected redirects and direct visits, including a forgot-password link.
- `/forgot-password`: password reset request page backed by Supabase Auth reset email.
- `/auth/callback`: Supabase auth code exchange route used by password recovery and other auth redirects.
- `/reset-password`: password update page opened from a valid Supabase recovery link.
- `/signup`: plain fallback sign-up dialog with username and display name collection for protected redirects and direct visits.
- `/app`: authenticated dashboard with saved itineraries and new generation entry point. It does not expose an Explore tab until public trip exploration has a real implementation.
- `/app`: authenticated dashboard includes owned trips and private trips shared with the user as editor collaborator, with shared trips visually labeled.
- `/app/settings`: authenticated account settings page with Profile, Security, Subscription, and Usage sections. The Profile section preserves username and display-name editing, Security sends password reset email, Subscription shows the local billing overview, and Usage shows current plan/quota consumption.
- `/app?tab=create`: authenticated itinerary generation form inside the dashboard shell for redirects that must open Create directly.
- `/trip-pass`: public SEO/acquisition explanation page for the existing-itinerary-only Trip Pass model. It sends users to create a trip or choose an owned trip to unlock; it never starts checkout without an itinerary.
- `/app/itineraries/[id]`: editable owner itinerary view using the v0 trip layout and existing map implementation.
- `/api/places/autocomplete`: server-side Places API New autocomplete proxy for destination and activity suggestions, including session-token forwarding.
- `/api/places/pois`: server-side Places API New nearby/text/details proxy for itinerary map POI discovery and selected POI detail cards.
- `/api/places/photo`: server-side Places API New photo redirect helper for transient POI detail photos.
- `/api/stripe/webhook`: Stripe webhook endpoint that verifies signatures and updates local billing entitlements.
- `/itineraries/[id]`: not an indexable MVP acquisition surface; if present for compatibility, it must be `noindex,nofollow` and excluded from the sitemap.
- `/icon.svg`: static favicon asset used by root metadata and excluded from the locale proxy.
- `/sitemap.xml`: sitemap output.
- `/robots.txt`: robots policy output.

## SEO and Indexing

- `/` is the primary SEO page and is indexable.
- `/demo/rome` can be indexable while it remains a polished public example with a CTA back to `/new`.
- `/trip-pass` is an indexable public acquisition page with canonical, Open Graph, and Twitter metadata.
- `/new`, `/login`, `/forgot-password`, `/reset-password`, `/signup`, `/app/*`, and `/itineraries/[id]` are `noindex,nofollow`.
- `robots.txt` disallows `/api/` and `/app/`.
- `/new` and `/itineraries/[id]` are not blocked in `robots.txt` so crawlers can see route-level `noindex` if those URLs are discovered.
- `sitemap.xml` includes only public indexable pages such as `/`, `/demo/rome`, and `/trip-pass`.
- Public read-only user itinerary sharing and public itinerary discovery are out of scope for MVP.

## Main Components

- `LandingHero`: product positioning, value proposition, and primary CTA.
- Landing demo CTAs link to the public `/demo/rome` example itinerary instead of opening a fake video placeholder.
- `LandingRoutePreview`: concrete itinerary preview with ordered stops and a visual map panel.
- `PublicHeader`: shared public navigation with landing anchors, signed-out auth links, and signed-in Dashboard plus avatar account menu.
- `AppHeader`: shared authenticated navigation for dashboard, trip creation, avatar account menu, and logout.
- `MobileMenu`: full-screen hamburger navigation for public and authenticated mobile headers.
- `SiteFooter`: landing footer with centered brand copy and copyright.
- Root layout loads Geist Sans and Geist Mono through `next/font/google`.
- Root layout renders Vercel Web Analytics once for all routes.
- `AuthForm`: shared sign-up and login form patterns, including login password recovery entry.
- `PasswordResetRequestForm`: reusable password reset email request form for signed-out recovery and signed-in Security settings.
- `PasswordUpdateForm`: password update form for active Supabase recovery sessions.
- `ItineraryGenerationForm`: destination, optional dates, and broad-scope route setup.
- `DestinationAutocomplete`: shared destination input with debounced server-side Google Places city/region/country suggestions, provider type labels, and required selected-place state.
- `ItineraryBaseSelector`: ordered city selection for users who choose explicit bases inside a region or country.
- `ActivityPlaceAutocomplete`: itinerary edit-mode place input with debounced server-side Places API New autocomplete suggestions scoped to the trip destination and required selected-place state for new or changed activity places.
- `DatePickerField`: shared custom date picker for optional start and end dates, using hidden ISO date fields for server actions.
- `GenerationOverlay`: full-screen authenticated itinerary-generation loading experience.
- `V0ItineraryShell`: premium itinerary workspace with selected-day state, selected-activity state, contextual owner/read-only controls, day tabs, activity timeline, and responsive plan/map switching.
- `ItineraryMap`: Google Maps JavaScript API map with a fixed dark style, selected-day ordered activity pins, selected-day route line, selected activity highlighting, native Google POI click handling, card/pin/POI callbacks, and deterministic center-route behavior.
- `CollaborationDialog`: owner-only centered private collaboration modal with a blurred backdrop for searching existing users, inviting editor collaborators, listing current collaborators, showing roles, and removing collaborators.
- `ReadonlyBanner`: read-only indicator for demo or compatibility views.
- `DefaultTravelImage`: local placeholder image used anywhere the v0 UI expects dynamic trip or activity imagery before real image enrichment exists.
- `PlaceImage`: shared place photo renderer that uses access-checked server routes for Google Places Photos, reserves image space with a dark skeleton shimmer while loading, fades loaded images in, and falls back to `DefaultTravelImage` if provider media fails.
- `UserMenu` / `AccountControls`: authenticated avatar dropdown with identity, optional Pro badge, Dashboard, Account settings, Subscription, and Sign out. It is the only global account/settings entry point; page-specific trip actions stay near the itinerary header.
- `AccountUsageSummary`: server-side billing helper that summarizes owned trip count, monthly AI usage, structural trip usage, and Trip Pass usage for Account Settings without trusting client-submitted plan data.

## AI Generation Flow

- Signed-out visitors can enter destination and optional date range on `/new`.
- Destination entry on public and authenticated create flows fetches debounced Places API New suggestions through the server-side autocomplete route.
- The selected Google Places place ID is submitted with generation requests and validated server-side before AI generation starts.
- Signed-out visitors who submit generation are prompted with the auth modal, and pending destination/date data is submitted with sign-up or sign-in.
- Authenticated user submits destination and optional date range.
- Server validates request and determines itinerary day count.
- Server resolves the selected destination through Places API New details using the destination autocomplete session token when available and uses that verified destination label for the AI prompt and saved itinerary.
- Server calls Vercel AI SDK through Vercel AI Gateway using the configured Gemini model.
- AI is instructed to return only JSON matching the itinerary schema.
- Server validates the response with Zod.
- Server normalizes AI output into generated itinerary data, assigns verified destination/date/locale metadata, derives ordering, and resolves every initial generated stop through Google Places before persistence.
- Server rejects or repairs generated logistics/admin stops and rejects low-confidence, unresolved, duplicate, wrong-city, wrong-destination-scope, missing-coordinate, or invalid generated place matches such as airports, lodging, intersections, routes, street addresses, and generic geocode-like results instead of saving them as successful generated activities.
- Server prefers Google provider-derived place categories when available and uses AI categories only as fallback/editorial labels.
- Server stores itinerary scope, ordered bases, days, inter-base transfers, activities, and generation metadata in Supabase.
- Client renders the saved itinerary from database data, not raw AI output.
- After successful AI generation, the owner itinerary view may ask for one-click structured usefulness feedback and capture only the rating plus safe aggregate trip context in PostHog.
- Image fields in the v0 UI render Google Places Photos when activity photo metadata is available, with local default travel imagery as fallback.
- Owner actions update itinerary title, day metadata, activity ordering, day counts, activity counts, and stop notes through server actions with ownership checks. Activity add actions validate selected Google Places IDs server-side with minimal details and persist place IDs, addresses, coordinates, provider payloads, and photo metadata when available. Rich Google details are fetched only for explicit detail-card interactions when enabled. Activity details are provider-backed and are not manually edited in the first version.
- Owner and editor collaborator actions update itinerary title, day metadata, activity ordering, day counts, activity counts, and stop notes through server actions with role-aware access checks. Owner-only actions keep ownership checks.
- Collaboration invite actions only target existing Travelplanio users, prevent self-invites and duplicate collaborator rows, and do not send email or create pending invites.
- AI actions on collaborative trips pass through a server-side entitlement boundary based on owner/trip entitlement when billing exists; before billing exists, this boundary is explicit and non-mutating.
- Owner AI edit actions generate structured previews for trip regeneration, trip title suggestions, selected-day title and description suggestions, day edits, and activity edits. Place-changing previews resolve candidates server-side through the shared Google Places destination-scope resolver before storing the preview, while title, day title/description, and non-place activity detail suggestions do not call Google Places. Day title and description suggestions update only `itinerary_days.title` and `itinerary_days.summary`. Destructive previews are applied only after explicit confirmation and use the same ownership, Google Places, photo metadata, transfer recalculation, and revalidation patterns as manual edits.
- Owner POI add-to-trip actions validate the selected Google Place server-side, enforce ownership and day activity limits, append the place as a normal activity, and persist Google Places photo metadata when available.
- Billing checkout actions lazily create Stripe Customers, create Stripe-hosted Checkout Sessions, and redirect users to Stripe.
- Billing portal actions create Stripe Customer Portal sessions and redirect users to Stripe.
- Premium prompts are entitlement-aware: creation flows do not offer Trip Pass, Free saved trips offer Trip Pass only when the current itinerary can be unlocked, Trip Pass AI exhaustion offers Pro only, and Pro AI exhaustion explains the reset timing without purchase cards.
- Stripe webhooks update Pro subscription state and Trip Pass unlocks; success URLs only show non-authoritative messages.
- Trip Pass Checkout metadata includes `type=trip_pass`, `source=existing_itinerary`, `user_id`, and `itinerary_id`.
- Trip Pass Checkout cannot start without an authenticated owned itinerary ID, and persistent itinerary-detail upsell cards or buttons are not shown outside premium limit prompts.
- The Stripe webhook creates active itinerary-attached Trip Pass rows only after verifying payment and itinerary ownership.
- Auth modal recovery navigation closes the modal when users move to `/forgot-password`.

## Map and Place Search Strategy

- MVP generation can use AI-provided place candidates and place queries, then enrich matches with Places API New text search and details.
- Place enrichment validates broad-scope city bases first, then uses each day's assigned base viewport or tight fallback radius for activity resolution. Country and region bounds never become one permissive activity search radius.
- Persist Google Place IDs, display names, addresses, coordinates, and minimal provider metadata.
- Persist Google Places photo resource names and attribution metadata separately from temporary render URLs.
- Render persisted coordinates in Google Maps JavaScript API with the fixed dark base style.
- Itinerary map rendering is driven by explicit selected-day map points from the workspace shell, not by all itinerary days internally.
- Native Google POIs are displayed by the Google Maps base map; selecting a POI uses the server-side POI details route by place ID and does not require viewport polling.
- Day switching updates map markers, route polylines, bounds fitting, and selected activity state. Manual map panning does not automatically snap back to the route; the workspace exposes an explicit center-route control. Bounds fitting is single-pass and should not create a visible zoom bounce.
- Consecutive activity travel times are derived from coordinate-based approximate calculations in the itinerary UI. Server recompute hooks clear stale persisted transfer estimate rows after activity add, delete, and reorder operations so the UI uses the current ordered coordinates.
- The Google Maps instance should not depend on application theme changes because the first version has no user-facing theme switching.
- Google Maps initialization waits until the map container has non-zero dimensions and retries route fitting when the map becomes visible.
- If an initial generated place cannot be confidently matched to a Google Place with coordinates, reject the generation or repair/retry internally; do not persist it as a successful generated activity.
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
