# Google API Cost Control Implementation Plan

## Summary

Implement the app/code changes recommended by [Google API Usage and SKU Audit](../audits/google-api-usage-sku-audit.md) to make Google API usage centralized, observable, rate-limited, and cheaper by default. The plan keeps Travelplanio's current product behavior from the specs: Google Places remains the source for destination suggestions, activity place validation, place enrichment, POI details, photos, routes, and map rendering, but costly calls move behind narrower masks, explicit user actions, feature flags, and request controls.

This plan intentionally does not include code changes yet.

## Phase 1: Google API Gateway and Call Inventory

- [ ] Create a single internal Google gateway module as the only place allowed to call `places.googleapis.com`, `routes.googleapis.com`, and Google photo media URLs.
- [ ] Move the current field masks from `lib/places/google.ts` into a typed field-mask catalog with names such as `destinationAutocomplete`, `destinationDetailsMinimal`, `activitySearchSuggestion`, `placeDetailsMinimal`, `placeDetailsRich`, `poiSearch`, and `photoMetadata`.
- [ ] Add an explicit SKU metadata table beside every field mask so logs can record the expected tier: Autocomplete, Text Search Pro, Text Search Enterprise, Place Details Pro, Place Details Enterprise, Place Details Essentials IDs Only, Place Photos, Routes Compute Routes, and Maps JavaScript.
- [ ] Give every gateway call a required source label, for example `create.destinationAutocomplete`, `create.destinationValidation`, `aiGeneration.placeEnrichment`, `manualActivity.validation`, `selectedPoi.details`, `photoMetadata.persist`, `photoMedia.render`, and `routes.transferEstimate`.
- [ ] Require optional context fields for `userId`, `itineraryId`, `dayId`, `activityId`, `placeId`, `queryHash`, and `requestId`, so costs can be traced back to UX flows without logging raw sensitive prompt text.
- [ ] Update all existing app callsites to use the gateway, including route handlers, server actions, AI edit actions, photo metadata helpers, photo routes, and transfer-estimate helpers.
- [ ] Add a lint/search verification rule or documented CI check that fails if direct `fetch("https://places.googleapis.com`, `fetch("https://routes.googleapis.com`, or `fetch("https://maps.googleapis.com` appears outside approved gateway/browser-map files.
- [ ] Update `specs/application-architecture.md`, `specs/itinerary-planning.md`, and `specs/index.md` after implementation to describe the gateway, logging, kill switches, and cost controls.

## Phase 2: Lower-Cost Places Behavior

- [ ] Add destination autocomplete session tokens in `DestinationAutocomplete`, pass them through `/api/places/autocomplete`, and pass the selected token into destination details validation on itinerary creation.
- [ ] Decide whether activity search should use Places Autocomplete New instead of Text Search New. If feasible, replace `kind=place` activity typeahead with Autocomplete New scoped by destination/location bias, then fetch details only after selection.
- [ ] If activity typeahead must keep Text Search, make the route name honest, document it as Text Search, and add stricter rate limits and shorter result payloads for typed suggestions.
- [ ] Split rich Place Details usage into separate methods:
  - `getPlaceDetailsMinimal`: `id`, `displayName`, `formattedAddress`, `location`, `types`
  - `getPlacePhotoMetadata`: `id`, `photos`
  - `getPlaceDetailsRich`: rich fields only for explicit detail-card interactions
- [ ] Change manual activity submit validation to use minimal details first. Fetch Enterprise fields only if the resulting activity detail card is opened or if the UI truly needs those fields immediately.
- [ ] Change selected activity details to avoid refetching rich details when `provider_payload` already contains enough persisted data for the visible card state.
- [ ] Cache the itinerary destination coordinates/provider payload at creation time and reuse them for proximity checks instead of repeatedly calling `findGooglePlace(destination)`.
- [ ] Deduplicate AI-generated place resolution by normalized query/place ID within a single generation or AI edit run before calling Google.
- [ ] Add a configurable cap for AI candidate resolution, for example max candidates per AI edit run and max concurrent Google resolution requests.
- [ ] Defer photo metadata lookup behind a feature flag or post-save background job, and skip it entirely when `GOOGLE_PLACE_PHOTOS_ENABLED=false`.
- [ ] Keep photo media lazy. Ensure dashboard and itinerary images load only when the image is visible or intentionally prioritized, and consider using local fallback images in dense lists until a card enters view.
- [ ] Remove `routes.travelAdvisory` from the Routes field mask unless a code search proves it is persisted or displayed.
- [ ] Reduce Routes recomputation to affected neighboring pairs where possible instead of recomputing the whole day after every add/delete/reorder.
- [ ] Add a mode policy for Routes so each pair does not always attempt walking, transit, then driving when one mode is enough for the UX.
- [ ] Keep Nearby POI discovery behind explicit user action. Do not wire lat/lng POI discovery to map render, map pan, zoom, bounds change, or route fitting.
- [ ] Add a server-side guard to POI discovery so one request cannot fan out into Nearby Search plus three Text Search fallbacks unless the caller is authenticated and within quota.

## Phase 3: App-Level Dedupe, Rate Limits, Kill Switches, and Logging

- [ ] Add request coalescing inside the gateway keyed by endpoint, method, field mask, language, place ID, normalized query, body hash, and source label.
- [ ] Add short TTL cache helpers for high-volume calls that are not already safely covered by Next fetch cache, especially AI candidate resolution and destination proximity checks.
- [ ] Add per-user and per-itinerary rate limits for autocomplete, search, details, POI discovery, photo metadata, photo media, and Routes.
- [ ] Prefer existing Supabase-backed counters for durable rate limits. Avoid new production dependencies unless a later implementation decision explicitly chooses a managed rate-limit provider.
- [ ] Add per-IP limits for public `/new` destination autocomplete to protect unauthenticated traffic.
- [ ] Add environment kill switches:
  - `GOOGLE_PLACES_ENABLED`
  - `GOOGLE_PLACE_PHOTOS_ENABLED`
  - `GOOGLE_ROUTES_ENABLED`
  - `GOOGLE_MAPS_BROWSER_ENABLED`
  - `GOOGLE_RICH_PLACE_DETAILS_ENABLED`
  - `GOOGLE_POI_DISCOVERY_ENABLED`
- [ ] Define graceful fallbacks for each disabled switch: empty suggestions, local fallback photos, coordinate-based transfer fallback, map unavailable state, minimal details only, and no POI discovery.
- [ ] Add structured logs for every gateway call with endpoint, method, source, field mask, SKU tier, request hash, result count, status, latency, cache/dedupe status, user id, itinerary id, and error class.
- [ ] Decide whether logs should go only to app logs first or also to a Supabase `google_api_request_logs` table for dashboarding. If persisted, avoid storing raw search text; store normalized hashes and safe labels.
- [ ] Add budget-aware guardrails in code, such as disabling Enterprise details, photo media, or Routes for the rest of the day when an internal daily call threshold is exceeded.
- [ ] Add admin/debug documentation showing how to answer "which user/trip/source caused this Google API usage spike?"

## Phase 4: UX and Product Guardrails

- [ ] Make high-cost actions visibly explicit where needed, especially POI discovery, AI trip regeneration, AI day regeneration, and activity replacement proposals.
- [ ] Ensure AI preview generation does not silently resolve unlimited candidates before the user confirms the type of edit they want.
- [ ] Add a low-cost mode for development and staging that disables photos, rich details, and Routes by default.
- [ ] Add clear empty/error UI for disabled Google capabilities so kill switches do not look like broken forms.
- [ ] Preserve current MVP requirements: users must still select Google-backed destinations, manual mapped activities still require a selected Google place, and native map POI clicks can still open details when the relevant switch and quota allow it.

## Phase 5: GCP, Vercel, and Operations Setup

- [ ] In Google Cloud Console, open the production Maps Platform project, then go to **APIs & Services -> Credentials**. Create or verify separate keys for browser maps, server Places, and server Routes instead of sharing one broad key.
- [ ] Browser map key:
  - Name it clearly, for example `travelplanio-prod-browser-maps`.
  - Add **Application restrictions -> Websites / HTTP referrers**.
  - Allow only production domains, for example `https://travelplanio.com/*` and `https://www.travelplanio.com/*`, plus the exact staging/preview domains you intentionally support.
  - Add **API restrictions** for Maps JavaScript API only.
  - Store it in Vercel as `NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY` for the matching environment.
- [ ] Server Places key:
  - Name it clearly, for example `travelplanio-prod-server-places`.
  - Add **API restrictions** for Places API only.
  - Add **Application restrictions -> IP addresses** only if your hosting has stable outbound IPs. If using Vercel without static outbound IPs, use API restrictions plus strict server-only storage, or route Google server calls through infrastructure with fixed egress.
  - Store it only as server env `GOOGLE_PLACES_API_KEY`; never expose it through `NEXT_PUBLIC_*`.
- [ ] Server Routes key:
  - Name it clearly, for example `travelplanio-prod-server-routes`.
  - Add **API restrictions** for Routes API only.
  - Use IP application restrictions only when stable outbound IPs are available.
  - Store it only as server env `GOOGLE_ROUTES_API_KEY`.
- [ ] Development and staging:
  - Create separate dev/staging keys or separate GCP projects if budget isolation matters.
  - Use low quotas for dev/staging.
  - Restrict browser keys to `localhost` ports used by the app and known preview domains.
  - Keep server dev keys out of the browser and out of git.
- [ ] In Google Cloud Console, go to **APIs & Services -> Enabled APIs & services** and disable APIs not used by this app. Keep only the APIs that correspond to active features: Places API, Routes API, and Maps JavaScript API.
- [ ] In Google Cloud Console, go to **Google Maps Platform -> Quotas**. Set conservative quota caps for Places, Routes, Maps JavaScript, and photo-related metrics. Start with low staging/dev limits and production limits based on expected users, then increase intentionally.
- [ ] In Google Cloud Console, go to **Billing -> Budgets & alerts**. Create a monthly budget scoped to the Maps Platform project or billing account. Add alert thresholds such as 25%, 50%, 75%, 90%, 100%, and 125%.
- [ ] Optional but recommended: connect Budget alerts to Pub/Sub or Cloud Monitoring notification channels, then wire an operational process that can flip Vercel kill switches quickly if spend spikes.
- [ ] In Google Cloud Console, use **Monitoring -> Alerting** or Maps Platform reporting to alert on request spikes by API/SKU, not just total spend. Billing alerts can lag, so request-volume alerts should fire earlier.
- [ ] In Vercel, configure environment variables separately for Production, Preview, and Development. Set the low-cost defaults for Preview/Development, for example photos/routes/rich details disabled unless explicitly testing them.
- [ ] Rotate any existing unrestricted or shared Google API keys after the new restricted keys are deployed and verified.
- [ ] Document an incident runbook: where to disable each API/key in Google Cloud, which Vercel env var kill switches to flip, and which app logs identify the source flow.

## Verification

- [ ] `rg` confirms no direct Google server calls exist outside the gateway and approved browser map loader.
- [ ] `pnpm lint` passes.
- [ ] `pnpm build` passes.
- [ ] Unit tests or integration tests cover gateway field masks, SKU metadata, kill switches, and error fallbacks.
- [ ] Manual test: `/new` destination autocomplete still works, uses a session token, and selected destination validation succeeds.
- [ ] Manual test: `/app?tab=create` generation still creates an itinerary, with bounded place enrichment and photo behavior matching the configured flags.
- [ ] Manual test: itinerary add-activity flow still requires a selected Google place and does not call Enterprise details until the planned explicit trigger.
- [ ] Manual test: selected activity and native POI detail cards still work when rich details are enabled, and degrade cleanly when disabled.
- [ ] Manual test: dashboard and itinerary photo rendering respects photo feature flags and lazy-loading expectations.
- [ ] Manual test: Routes estimates still render or gracefully fall back when Routes is disabled.
- [ ] Logs show endpoint, source, field mask, SKU tier, user/trip context, status, latency, and cache/dedupe state for each Google call.
- [ ] GCP keys are separated and restricted by API. Browser key has referrer restrictions. Server keys are not present in browser bundles.
- [ ] GCP quotas and billing alerts are configured for production, staging, and development.
- [ ] Specs are updated after implementation to reflect the new gateway, controls, and external configuration requirements.

## External References

- Google API key restrictions: https://cloud.google.com/docs/authentication/api-keys
- Google Maps Platform API security best practices: https://developers.google.com/maps/api-security-best-practices
- Google Cloud budgets and alerts: https://docs.cloud.google.com/billing/docs/how-to/budgets
- Google Maps Platform reporting and quotas: https://developers.google.com/maps/reporting/gmp-reporting
- Places usage and billing: https://developers.google.com/maps/documentation/places/web-service/usage-and-billing
