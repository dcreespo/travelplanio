# Google API Usage and SKU Audit

Date: 2026-05-26

## Scope

This audit covers Google API calls currently present in the Travelplanio codebase after the migration to Places API New:

- Places API New Autocomplete, Text Search, Nearby Search, Details, photo metadata, and photo media.
- Google Maps JavaScript API.
- Google Routes API Compute Routes.

Static local demo images, `next/font/google`, and non-API Google attribution links are out of scope.

Primary Google references used:

- Places Details fields and SKU tiers: https://developers.google.com/maps/documentation/places/web-service/place-details
- Places Text Search fields and SKU tiers: https://developers.google.com/maps/documentation/places/web-service/text-search
- Places Nearby Search fields and SKU tiers: https://developers.google.com/maps/documentation/places/web-service/nearby-search
- Places Autocomplete New: https://developers.google.com/maps/documentation/places/web-service/place-autocomplete
- Places Photos New: https://developers.google.com/maps/documentation/places/web-service/place-photos
- Routes usage and billing: https://developers.google.com/maps/documentation/routes/usage-and-billing
- Maps JavaScript usage and billing: https://developers.google.com/maps/documentation/javascript/usage-and-billing

## Field SKU Reference Used in This Audit

Google bills Places New Details/Search requests according to the fields requested in `X-Goog-FieldMask`; the effective request cost is the highest tier represented by the requested mask.

### Place Details New

| Field | SKU tier |
|---|---|
| `id` | Place Details Essentials IDs Only |
| `photos` | Place Details Essentials IDs Only |
| `formattedAddress` | Place Details Essentials |
| `location` | Place Details Essentials |
| `types` | Place Details Essentials |
| `displayName` | Place Details Pro |
| `googleMapsUri` | Place Details Pro |
| `rating` | Place Details Enterprise |
| `userRatingCount` | Place Details Enterprise |
| `regularOpeningHours` | Place Details Enterprise |
| `nationalPhoneNumber` | Place Details Enterprise |
| `websiteUri` | Place Details Enterprise |

### Text Search New

| Field | SKU tier |
|---|---|
| `places.id` | Text Search Essentials ID Only |
| `places.displayName` | Text Search Pro |
| `places.formattedAddress` | Text Search Pro |
| `places.location` | Text Search Pro |
| `places.types` | Text Search Pro |
| `places.rating` | Text Search Enterprise |
| `places.userRatingCount` | Text Search Enterprise |
| `places.regularOpeningHours` | Text Search Enterprise |

### Nearby Search New

Nearby Search New does not use the same ID-only split as Place Details. The fields used here are mapped to the documented Nearby Search field tiers:

| Field | SKU tier |
|---|---|
| `places.id` | Nearby Search Pro |
| `places.displayName` | Nearby Search Pro |
| `places.formattedAddress` | Nearby Search Pro |
| `places.location` | Nearby Search Pro |
| `places.types` | Nearby Search Pro |
| `places.rating` | Nearby Search Enterprise |
| `places.userRatingCount` | Nearby Search Enterprise |
| `places.regularOpeningHours` | Nearby Search Enterprise |

## API Calls

| # | Google call | Endpoint and transport | User-facing usage | Source path | Field mask / requested fields | Field SKU mapping | Effective SKU / risk notes |
|---:|---|---|---|---|---|---|---|
| 1 | Destination autocomplete | Frontend `fetch('/api/places/autocomplete?q=...')` -> route handler -> backend `fetch('https://places.googleapis.com/v1/places:autocomplete')` | `/new` public create form and `/app?tab=create` authenticated create form while typing the destination. | `components/app/destination-autocomplete.tsx`, `app/api/places/autocomplete/route.ts`, `lib/places/google.ts` (`autocompleteGooglePlaces`) | `suggestions.placePrediction.placeId`, `suggestions.placePrediction.text.text`, `suggestions.placePrediction.structuredFormat.mainText.text`, `suggestions.placePrediction.structuredFormat.secondaryText.text`; body also sets `includedPrimaryTypes: ['(cities)']`, `languageCode: 'en'`. | Autocomplete New is billed as Autocomplete requests/session usage, not as Place Details field tiers. These response fields control payload shape. | Medium. The client debounces at 250 ms and aborts stale requests, and Next fetch uses `revalidate: 60`. No session token is currently passed from client to API route, even though the helper accepts one. |
| 2 | Activity place autocomplete | Frontend `fetch('/api/places/autocomplete?kind=place&q=...&scope=...')` -> route handler -> backend Text Search | Itinerary editor add-activity form. User types a place/activity to add to a day. | `components/itinerary/v0-itinerary-shell.tsx` (`ActivityPlaceAutocomplete`), `app/api/places/autocomplete/route.ts`, `lib/places/google.ts` (`searchGooglePlaces`) | `places.id`, `places.displayName`, `places.formattedAddress`; body uses `textQuery: "<typed input>, <destination>"`, `maxResultCount: 5`, `languageCode: 'en'`. | `places.id`: Text Search Essentials ID Only. `places.displayName`, `places.formattedAddress`: Text Search Pro. | Medium. Effective Text Search Pro. Client debounced at 250 ms and aborts stale requests; server fetch has `revalidate: 60`. This is Text Search masquerading as autocomplete, so it is likely more expensive than Autocomplete New and has no session-token pricing path. |
| 3 | Destination selected-place validation | Server action -> backend `fetch('https://places.googleapis.com/v1/places/{placeId}')` | When creating an AI itinerary or blank itinerary after the user selects a destination and submits the form. Also used when guest pending generation resumes after login. | `lib/itinerary/actions.ts` (`createItineraryForUser`, `createBlankItineraryForUser`), `lib/auth/actions.ts`, `lib/places/google.ts` (`getGooglePlaceDestination`) | `id`, `displayName`, `formattedAddress`; query includes `languageCode=en`. | `id`: Place Details Essentials IDs Only. `formattedAddress`: Place Details Essentials. `displayName`: Place Details Pro. | Medium. Effective Place Details Pro. Server fetch has `revalidate: 86400`. Session token is supported by helper but not passed by caller, so destination autocomplete and validation are not joined into a session. |
| 4 | Basic place resolution / itinerary enrichment | Server action/background enrichment -> backend Text Search | After AI generation, every generated activity is resolved to a Google Place for coordinates and IDs before persistence. Also used by manual/AI proximity checks and the refresh missing-places action. | `lib/places/google.ts` (`enrichItineraryPlaces`, `findGooglePlace`), `lib/itinerary/actions.ts`, `lib/itinerary/mutations.ts`, `lib/itinerary/ai-edit-actions.ts` | `places.id`, `places.displayName`, `places.formattedAddress`, `places.location`; body uses `maxResultCount: 1`. | `places.id`: Text Search Essentials ID Only. `places.displayName`, `places.formattedAddress`, `places.location`: Text Search Pro. | High. Effective Text Search Pro. Initial AI generation calls this once per generated activity. AI edit candidate resolution and destination proximity checks can add more Text Search calls. No explicit app-level rate limit, queue, or request logging exists. |
| 5 | Rich Place Details for manual activity validation | Server action -> backend Place Details | When the user submits the add-activity form with a selected Google place. | `lib/itinerary/mutations.ts` (`addActivityAction`, `requireGooglePlaceDetails`), `lib/places/google.ts` (`getGooglePlaceDetails`) | `id`, `displayName`, `formattedAddress`, `location`, `rating`, `userRatingCount`, `types`, `regularOpeningHours`, `nationalPhoneNumber`, `websiteUri`, `googleMapsUri`, `photos`. | IDs Only: `id`, `photos`. Essentials: `formattedAddress`, `location`, `types`. Pro: `displayName`, `googleMapsUri`. Enterprise: `rating`, `userRatingCount`, `regularOpeningHours`, `nationalPhoneNumber`, `websiteUri`. | High. Effective Place Details Enterprise. This rich mask is used before the activity is inserted, even though many fields are only needed for detail display, not persistence. Server fetch has `revalidate: 86400`. |
| 6 | Rich Place Details for selected activity/POI detail card | Frontend `fetch('/api/places/pois?itineraryId=...&placeId=...')` -> route handler -> backend Place Details | In itinerary views, selecting an activity card/pin with a Google Place ID loads richer details. Clicking a native Google POI on the map also loads this detail card. | `components/itinerary/v0-itinerary-shell.tsx`, `app/api/places/pois/route.ts`, `lib/places/google.ts` (`getGoogleMapPoiDetails`) | Same rich mask as row 5: `id`, `displayName`, `formattedAddress`, `location`, `rating`, `userRatingCount`, `types`, `regularOpeningHours`, `nationalPhoneNumber`, `websiteUri`, `googleMapsUri`, `photos`. | Same as row 5. | High. Effective Place Details Enterprise. Triggered by user selection; not map movement. Activity detail effect depends on `selectedActivity`, so it can re-fetch if the selected activity object identity changes during rerenders. Server fetch has `revalidate: 3600`, which helps if Next cache is shared for identical requests. |
| 7 | Nearby POI discovery | Frontend route is available as `fetch('/api/places/pois?itineraryId=...&lat=...&lng=...&radius=...')` -> backend Nearby Search | The route supports loading POIs around coordinates. In the current scanned UI, no active client call passes `lat`/`lng`; native map POI clicks use row 6 instead. | `app/api/places/pois/route.ts`, `lib/places/google.ts` (`findNearbyGooglePois`) | `places.id`, `places.displayName`, `places.formattedAddress`, `places.location`, `places.types`, `places.rating`, `places.userRatingCount`, `places.regularOpeningHours`; body uses `includedTypes: ['tourist_attraction','museum','park','restaurant','cafe','church']`, `maxResultCount: 20`, `rankPreference: 'POPULARITY'`, circular `locationRestriction`. | Pro: `places.id`, `places.displayName`, `places.formattedAddress`, `places.location`, `places.types`. Enterprise: `places.rating`, `places.userRatingCount`, `places.regularOpeningHours`. | Medium if unused; High if wired to map movement/render. Effective Nearby Search Enterprise. Server fetch has `revalidate: 300`. No throttle/rate limit in the route itself. |
| 8 | POI fallback Text Search | Backend Text Search, called after Nearby Search returns fewer than 8 POIs | Same route as row 7. It can run up to three fallback searches: attractions, food, landmarks. | `lib/places/google.ts` (`findNearbyGooglePois`) | Same POI mask as row 7; fallback text queries: `top tourist attractions`, `best restaurants cafes`, `museums parks landmarks`; `maxResultCount: 20`, `locationBias` set to the same circle. | `places.id`: Text Search Essentials ID Only. `places.displayName`, `places.formattedAddress`, `places.location`, `places.types`: Text Search Pro. `places.rating`, `places.userRatingCount`, `places.regularOpeningHours`: Text Search Enterprise. | High if the lat/lng POI route is used. A single unresolved POI discovery request can become 1 Nearby Search Enterprise + 3 Text Search Enterprise calls. Cached for 300 seconds by Next fetch, but no app-level dedupe/rate limiting. |
| 9 | Photo metadata lookup | Server action/background enrichment -> backend Place Details | After initial itinerary generation, after manual activity add, after POI add, after AI apply, and during explicit backfill, the app stores Google photo resource names/attribution for activities. | `lib/places/photo-metadata.ts`, `lib/places/google.ts` (`getGooglePlacePhotoMetadata`), `lib/itinerary/actions.ts`, `lib/itinerary/mutations.ts`, `lib/itinerary/ai-edit-actions.ts` | `id`, `photos`; query includes `languageCode=en`. | `id`: Place Details Essentials IDs Only. `photos`: Place Details Essentials IDs Only. | Medium to High by volume. Effective Place Details Essentials IDs Only, but it is called once per mapped activity in several flows. `upsertGooglePlacePhotoForActivity` avoids duplicate DB rows by deleting/reinserting per activity, and backfill skips activities already having image rows, but there is no cross-request rate limit. |
| 10 | Place Photo media for persisted activity images | Frontend image render -> `GET /api/place-images/{id}?size=...` -> backend fetch to `https://places.googleapis.com/v1/{photoName}/media` | Dashboard cards, itinerary selected-detail image, and activity card images when a persisted Google place image exists. | `components/travel/place-image.tsx`, `components/app/v0-app-shell.tsx`, `components/itinerary/v0-itinerary-shell.tsx`, `app/api/place-images/[id]/route.ts`, `lib/places/google.ts` (`buildGooglePlacePhotoMediaUrl`) | No field mask. Query params: `maxWidthPx` from size preset (`320`, `900`, or `1200`), `skipHttpRedirect=false`, `key`. | Place Photos New media request; not a Place Details field-tier request. | High if many images render above/below the fold. Next fetch revalidates for 3600 seconds and the route returns `Cache-Control: private, max-age=3600`. Browser/image-component behavior still determines how many visible images actually load. |
| 11 | Place Photo media for transient selected POI/detail photos | Frontend `<img src="/api/places/photo?reference=...&width=640">` -> redirect to `https://places.googleapis.com/v1/{photoName}/media` | Selected POI detail card and selected activity rich details when the details payload includes a transient photo reference. | `components/itinerary/v0-itinerary-shell.tsx`, `app/api/places/photo/route.ts`, `lib/places/google.ts` (`buildGooglePlacePhotoMediaUrl`) | No field mask. Query params: `maxWidthPx` clamped `160..1000`, `skipHttpRedirect=false`, `key`. | Place Photos New media request; not a Place Details field-tier request. | Medium. Triggered only when a selected card with `photoReference` renders. The route redirects and does not cache the media itself. |
| 12 | Routes transfer estimates | Server action -> backend `fetch('https://routes.googleapis.com/directions/v2:computeRoutes')` | Initial itinerary persistence, manual add/delete/reorder activity, POI add, and AI apply flows recompute transfer estimates between adjacent activities. | `lib/itinerary/transfers.ts`, `lib/itinerary/actions.ts`, `lib/itinerary/mutations.ts`, `lib/itinerary/ai-edit-actions.ts` | `X-Goog-FieldMask: routes.duration,routes.staticDuration,routes.distanceMeters,routes.travelAdvisory`; body sends origin/destination lat/lng, `travelMode` as `WALKING`, `TRANSIT`, or `DRIVING`, `routingPreference: TRAFFIC_UNAWARE` for driving, `computeAlternativeRoutes: false`, `units: METRIC`, `languageCode: en`. | Routes API is not billed by Places field tiers. The field mask limits returned route fields. | High by volume. For each adjacent pair, code tries walking, then transit if walking is absent/too long, then driving if transit is absent/too long. A day with N activities can make up to `3 * (N - 1)` Routes calls. Next fetch revalidates for 86400 seconds for identical requests. |
| 13 | Google Maps JavaScript API | Browser script injection: `https://maps.googleapis.com/maps/api/js?...libraries=marker&loading=async&v=weekly`; then `google.maps.importLibrary('core')` and `importLibrary('marker')` | Itinerary map render in owner/editor itinerary view, compatibility itinerary view, and demo route. Native Google POI clicks are enabled by `clickableIcons: true`. | `components/itinerary/itinerary-map.tsx`, itinerary pages using `V0ItineraryShell` | No field mask. Script params: `key`, `callback=initTravelplanioGoogleMaps`, `libraries=marker`, `loading=async`, `v=weekly`; optional `mapId` from `NEXT_PUBLIC_GOOGLE_MAPS_DARK_MAP_ID`. | Maps JavaScript / Dynamic Maps billing, not Places field-tier billing. | Medium. Loads automatically when the itinerary map component mounts and has a browser key. A global promise prevents loading the JS script multiple times in a browser session. Map movement does not call Places routes directly. |

## User Flow Summary

### Trip Creation

1. User opens `/new` or `/app?tab=create`.
2. User types a destination.
3. `DestinationAutocomplete` waits 250 ms and calls `/api/places/autocomplete`.
4. The route calls Places Autocomplete New with the destination autocomplete mask.
5. User submits generation/blank creation.
6. Server validates the selected `destinationPlaceId` with Place Details New mask `id,displayName,formattedAddress`.
7. For AI generation, every generated activity is enriched through Text Search New mask `places.id,places.displayName,places.formattedAddress,places.location`.
8. For each persisted mapped activity, photo metadata is fetched with Place Details New mask `id,photos`.
9. Transfer estimates are computed through Routes API for adjacent mapped activities.

Cost shape: one create flow can create many Text Search Pro, photo metadata, and Routes calls. The largest multiplier is generated activities per trip.

### Manual Activity Add

1. User opens the add-activity form inside the itinerary workspace.
2. User types a place. The component calls `/api/places/autocomplete?kind=place...`, which currently uses Text Search New, not Places Autocomplete New.
3. User selects a suggestion and submits.
4. Server validates the selected place with rich Place Details New Enterprise fields.
5. Server does an additional destination proximity check with Text Search New for the trip destination.
6. Server fetches photo metadata with `id,photos`.
7. Server recomputes Routes transfer estimates for the day.

Cost shape: one manual add can involve Text Search Pro from typing, Place Details Enterprise on submit, Text Search Pro for proximity, Place Details IDs Only for photo metadata, and Routes calls.

### Activity / POI Detail Selection

1. User selects an itinerary activity or clicks a native Google POI on the map.
2. The client calls `/api/places/pois?itineraryId=...&placeId=...`.
3. The route calls Place Details New with the rich Enterprise mask.
4. If a photo reference is returned, the selected card image calls `/api/places/photo`, which redirects to Place Photos media.

Cost shape: explicit selection, not map movement. The rich detail mask includes Enterprise fields even if only a subset is rendered in a given card state.

### AI Edits

1. User triggers regenerate trip/day, pace adjustment, or replacement proposals.
2. The AI returns candidate activities.
3. Each candidate is resolved through either rich Place Details New if it has a place ID, or Text Search New if it does not.
4. Each resolved candidate also triggers a destination proximity Text Search New check.
5. Applying a preview inserts/updates rows, fetches photo metadata for applied rows, and recomputes Routes transfers.

Cost shape: AI preview generation can multiply Places calls by candidate count before the user applies anything.

### Image Rendering

1. Dashboard and itinerary components render `PlaceImage` when an activity has persisted Google photo metadata.
2. `PlaceImage` builds `/api/place-images/{id}?size=...`.
3. The route fetches Places Photo media.

Cost shape: photo media is tied to image rendering. Persisted metadata avoids a Details call during render, but media requests can still happen automatically for visible images.

## Deduping, Caching, Debounce, and Session Tokens

| Area | Current behavior |
|---|---|
| Destination autocomplete debounce | 250 ms client debounce plus `AbortController`. |
| Activity autocomplete debounce | 250 ms client debounce plus `AbortController`. |
| Places API New fetch cache | `next.revalidate` is set in most low-level server fetches: autocomplete/text suggestions 60 seconds, POI searches 300 seconds, details/photo metadata 3600 or 86400 seconds. |
| App-level dedupe | No shared request coalescing layer was found. Parallel identical server calls can still be issued before cache fill. |
| App-level rate limit | No explicit per-user/per-trip Google API rate limiting was found. |
| Autocomplete session tokens | `autocompleteGooglePlaces` and `getGooglePlaceDestination` can accept a `sessionToken`, but the current API route and client components do not create or pass session tokens. Destination autocomplete + destination details are therefore not currently tied into one Autocomplete session. Activity search uses Text Search, so session-token pricing does not apply. |
| Field masks | All Places New calls found use explicit `X-Goog-FieldMask`. No wildcard `*` mask was found in production code. |
| API key separation | Server-side Places/Routes use `GOOGLE_PLACES_API_KEY` and optional `GOOGLE_ROUTES_API_KEY`; browser map uses `NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY` or fallback `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`. No dev/staging/prod key naming convention was found in code; separation depends on deployed environment variables. |
| Kill switch | No environment-level kill switch was found for disabling Places, Photos, Routes, or Maps separately. |
| Logging | Some errors/warnings are logged, but there is no structured logging for endpoint, field mask, user id, trip id, source flow, cache result, or estimated SKU tier. |

## Highest Cost Risks

1. **AI generation and AI edits resolve many places automatically.** Initial generation calls Text Search Pro once per generated activity. AI edit previews can resolve every candidate and also run proximity checks.
2. **Rich details mask is Enterprise.** `getGooglePlaceDetails` and `getGoogleMapPoiDetails` request rating, rating count, opening hours, phone, and website, pushing requests to Place Details Enterprise.
3. **Manual activity autocomplete uses Text Search.** The add-activity typeahead currently uses Places Text Search New instead of Autocomplete New, so typing can incur Search SKU usage.
4. **Routes calls multiply by adjacent activity pairs.** For each pair, walking/transit/driving can produce up to three Compute Routes calls.
5. **Photo media renders automatically.** Persisted activity photos render on dashboard and itinerary cards, which can create photo media requests based on visibility and image loading behavior.
6. **Nearby POI fallback can fan out.** If the lat/lng POI route is wired to map movement in the future, one call can fan out to Nearby Search plus three Text Search fallback calls.

## Recommended Changes

1. Add a central Google API gateway wrapper that every Google call must use. Include endpoint name, field mask, user id, itinerary id, source flow, cache key, and estimated SKU tier in logs.
2. Split Place Details into `minimalDetails`, `mapDetails`, and `richDetails`. Use the Enterprise mask only after an explicit user action that needs phone/hours/rating/website.
3. Replace activity typeahead Text Search with Places Autocomplete New where possible. Pass session tokens through the client API route and selected details validation.
4. Add app-level request coalescing and rate limits per user, itinerary, and source flow. Especially rate limit AI candidate resolution and POI discovery.
5. Add environment kill switches such as `GOOGLE_PLACES_ENABLED`, `GOOGLE_PLACE_PHOTOS_ENABLED`, `GOOGLE_ROUTES_ENABLED`, and `GOOGLE_MAPS_BROWSER_ENABLED`.
6. Disable automatic photo media in dense lists by default, or lazy-load only currently visible images. Keep persisted metadata, but avoid media fetches for hidden/offscreen cards.
7. Cache destination proximity checks per itinerary destination instead of running Text Search repeatedly during add/AI flows.
8. Guard future POI discovery so it cannot run from map movement. Keep it behind explicit user action, minimum interval, and server-side rate limit.
9. Add budget-aware logging/alerts around loops: generated activity enrichment, AI candidate resolution, photo backfill, and Routes recomputation.
10. Consider removing `routes.travelAdvisory` from the Routes field mask unless it is used by the UI or persistence.
