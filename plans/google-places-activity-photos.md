# Google Places Activity Photos Implementation Plan

## Summary

Replace repeated local fallback imagery with coherent real place photos, using Google Places Photos as the primary provider for mapped activities that already have `google_place_id`. The implementation should extend the existing Google Places enrichment flow in `lib/places/google.ts`, the existing `activities.google_place_id` / `activities.provider_payload` persistence model, and the current dashboard and itinerary image slots.

Key decisions:

- Store durable Google photo metadata in Supabase instead of relying on temporary render URLs as permanent data.
- Keep all Google Places Details and Photo Media calls server-side.
- Use a safe server route/helper to generate appropriately sized image responses or redirects for dashboard and activity use cases.
- Preserve and render Google photo author attribution wherever a Google photo is displayed.
- Keep the local Travelplanio fallback image for activities/trips without a usable place photo.
- Do not add Unsplash, Pexels, Wikimedia, or random text-image search in this task.

Current architecture notes:

- `activities` already stores `google_place_id` and `provider_payload`.
- `lib/places/google.ts` already handles Google Places autocomplete, destination details, text search, and generated activity enrichment.
- `app/app/page.tsx` currently assigns dashboard cards the local `defaultTravelImageSrc`.
- `components/itinerary/v0-itinerary-shell.tsx` currently uses the same local fallback for selected activity imagery.
- `getItineraryViewModel` currently does not select Google place IDs, provider payload, or image metadata into the itinerary view model.

## Phase 1: Data Model and Types

- [ ] Inspect the live Supabase schema and existing migrations for activity, place, and provider metadata fields before adding image persistence.
- [ ] Add a normalized `activity_place_images` table, unless inspection shows a better existing model to extend.
- [ ] Include fields for `activity_id`, `itinerary_id`, `provider`, `provider_photo_name`, `provider_reference`, `image_url` if needed, `width`, `height`, `author_attributions`, `attribution_text`, `attribution_html`, `fetched_at`, `expires_at`, `created_at`, and `updated_at`.
- [ ] Add constraints so each activity has at most one primary Google Places image for the first version.
- [ ] Add indexes for `activity_id`, `itinerary_id`, `provider`, and `provider_photo_name`.
- [ ] Add RLS policies that allow owners to read image metadata for owned itineraries and public viewers to read metadata only for public itineraries.
- [ ] Decide whether dashboard hero selection needs denormalized itinerary-level image metadata; prefer deriving from activity images first unless performance requires a cached trip hero field.
- [ ] Extend TypeScript types for `ItineraryActivity`, dashboard `TripCardView`, and any image metadata DTOs.
- [ ] Extend itinerary queries to select `google_place_id`, `provider_payload` where needed, and joined image metadata without exposing private user data.
- [ ] Update generated Supabase TypeScript types after migration if the project uses generated DB types.

## Phase 2: Google Places Photo Metadata Resolution

- [ ] Update `lib/places/google.ts` with a server-only helper for Place Details (New) that can request the minimal field mask for photos, such as `id,displayName,photos`.
- [ ] Keep the existing coordinate/place enrichment behavior intact and avoid broad wildcard field masks in production.
- [ ] Parse Google photo metadata into an internal normalized shape, including resource name, width, height, and `authorAttributions`.
- [ ] Prefer the first landscape-ish photo when dimensions are available; otherwise use the first usable Google photo.
- [ ] Store only durable references and attribution metadata during itinerary generation/enrichment.
- [ ] Add error handling for missing photos, invalid place IDs, quota errors, disabled API errors, and network failures.
- [ ] Ensure image metadata failures do not fail itinerary generation, activity creation, or place refresh.
- [ ] Extend activity creation/edit flows that set or change `google_place_id` to enqueue or perform metadata refresh safely.
- [ ] Add a safe backfill helper for existing saved itineraries that processes only activities with `google_place_id` and no existing photo metadata.
- [ ] Make the backfill idempotent, skip already-enriched activities, rate-limit or batch work conservatively, and continue after individual failures.

## Phase 3: Server Image Delivery and Security

- [ ] Add a server-only image helper such as `getPlaceImageUrl` or `resolveGooglePlacePhotoMedia` that accepts stored metadata and requested dimensions.
- [ ] Add an image route if needed, for example `/api/place-images/[imageId]`, that validates the image belongs to an itinerary the current viewer may access or to a public itinerary.
- [ ] Avoid open-proxy behavior by accepting only internal image IDs or signed/internal metadata references, not arbitrary external URLs.
- [ ] For Google Places Photos (New), request photo media from the stored photo resource name using server-side credentials and size constraints.
- [ ] Use dashboard-size requests around 800-1200px wide, selected activity around 600-1000px wide, and thumbnails around 160-320px wide.
- [ ] Decide whether the route redirects to Google media or streams/proxies the response based on Next/Image compatibility and caching behavior.
- [ ] Avoid treating temporary media URLs as permanent; if a temporary URL is stored, also store `expires_at` and add refetch logic.
- [ ] Add cache headers appropriate for provider constraints and application freshness.
- [ ] Ensure no `GOOGLE_PLACES_API_KEY` or privileged Google credential appears in client code, serialized props, image URLs, or browser-visible bundles.
- [ ] Ensure public itinerary image rendering cannot reveal private itinerary/activity IDs beyond what public sharing already exposes.

## Phase 4: UI Integration and Fallbacks

- [ ] Create or update shared image utilities/components such as `PlaceImage`, `ActivityPlaceImage`, `TripHeroImage`, and `resolveActivityImage`.
- [ ] Implement fallback priority: exact activity Google Places photo, destination/city-level fallback if available, local Travelplanio fallback image, then existing default image component/constant.
- [ ] Update dashboard trip cards to choose hero image by priority: first Day 1 activity with a Google photo, first mapped activity with a Google photo, destination fallback, local fallback.
- [ ] Keep dashboard favorite, delete, overflow menu, search, routing, and card dimensions unchanged.
- [ ] Use stable image aspect ratios and placeholders to avoid layout shift on dashboard cards.
- [ ] Update itinerary activity cards so compact timeline cards can show small real thumbnails where appropriate without making every card large.
- [ ] Keep the larger photo treatment for selected/expanded activity cards only.
- [ ] Preserve day switching, selected activity state, card-to-map sync, map-to-card sync, route line, pins, and edit mode behavior.
- [ ] Render Google photo attribution subtly on compact cards when visible, and more clearly in selected/expanded activity details.
- [ ] Ensure attribution rendering handles plain text and sanitized/safe attribution HTML if HTML is stored.
- [ ] Keep public read-only itinerary pages using the same image/fallback logic while hiding owner-only controls.
- [ ] Update `DESIGN.md`, `specs/itinerary-planning.md`, `specs/application-architecture.md`, `specs/accounts-data-sharing.md`, and `specs/index.md` to document image metadata, provider priority, attribution, and public sharing behavior.

## Verification

- [ ] Run `pnpm lint`.
- [ ] Run `pnpm build`.
- [ ] Verify the migration applies cleanly locally and against the Supabase project.
- [ ] Verify new generated itineraries with mapped Google Places activities store photo metadata when Google returns photos.
- [ ] Verify generation still succeeds when Google returns no photos or the photo request fails.
- [ ] Verify existing mapped activities can be backfilled without duplicate image rows.
- [ ] Verify dashboard trip cards use the selected trip hero priority and fall back cleanly.
- [ ] Verify itinerary selected activity photos render without layout shift.
- [ ] Verify compact activity cards remain scannable and do not become oversized.
- [ ] Verify Google photo attributions appear where provider data includes them.
- [ ] Verify private itinerary image routes require owner access.
- [ ] Verify public shared itinerary image routes work only for public itineraries.
- [ ] Verify no Google Places API key appears in the browser, client bundle, copied image URLs, or serialized client props.
- [ ] Verify public read-only pages still hide owner controls and preserve map/day/card behavior.
- [ ] Verify activities with no `google_place_id`, no photo, or invalid photo metadata still render the local fallback.
- [ ] Verify mobile and desktop dashboard and itinerary layouts do not shift while images load.
- [ ] Verify no random text-based image search is used as a primary image source.

