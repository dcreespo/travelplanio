# Demo Local Images and Attribution Implementation Plan

## Summary

Convert the Rome demo itinerary from live Google Places photo resolution to stable local images in `public/demo/rome/`. The demo should always render the same curated photos, avoid per-request Google Places calls, and still display photographer attribution through the same `PlaceImage` / `PhotoAttribution` presentation path used by real itineraries. The demo remains public, read-only, and separate from Supabase user data.

## Phase 1: Image Source and Asset Workflow

- [ ] Decide the final demo image set: one image per demo activity, or a smaller curated set reused across related stops if quality is better.
- [ ] Use the current Google Places photo flow once to identify suitable photos for each demo activity.
- [ ] Download the selected Google Places media files into a temporary local workspace with stable kebab-case source filenames.
- [ ] Convert and optimize the selected demo images to WebP before committing them into `public/demo/rome/`.
- [ ] Store the final public assets as stable `.webp` files such as `colosseum.webp`, `roman-forum.webp`, and `pantheon.webp`.
- [ ] Use sensible image dimensions and quality settings for the demo UI, targeting good visual quality without oversized assets.
- [ ] Preserve provider attribution for every downloaded image, including photographer/display name and any attribution URI returned by Google when available.
- [ ] Keep an attribution manifest close to the assets, such as `lib/itinerary/demo-images.ts` or a typed object in `lib/itinerary/demo-data.ts`.
- [ ] Do not store Google API keys or transient media URLs in `public/` or client-visible source.
- [ ] If a Google photo cannot be downloaded or attribution is unclear, use the local `default-travel.svg` fallback for that activity until a valid image is selected.

## Phase 2: Demo Data Model Update

- [ ] Remove live Google Places lookup imports from `lib/itinerary/demo-data.ts`.
- [ ] Remove `getRomeDemoItinerary()` server-side photo resolution if it is no longer needed.
- [ ] Add a demo-local image metadata shape compatible with the existing `ActivityPlaceImage` fields, including:
  - `id` as a stable local identifier or local URL marker
  - `provider: "local"`
  - image width/height when known
  - `attribution_text`
  - optional `attribution_html`
- [ ] Attach the correct local image metadata to each demo activity in the static `romeDemoItinerary`.
- [ ] Ensure the demo itinerary can become static again unless another dynamic behavior requires request-time rendering.

## Phase 3: Shared Image Rendering Support

- [ ] Extend `PlaceImage` / `getPlaceImageSrc` to support local demo image metadata without calling `/api/place-images/[id]`.
- [ ] Choose a safe local ID convention, for example `local:/demo/rome/colosseum.webp`, and map it directly to a public URL.
- [ ] Preserve existing Google Places behavior for real Supabase-backed activity images.
- [ ] Preserve the loading placeholder, fade-in, hover scale transition, and fallback behavior for local demo images.
- [ ] Preserve `PhotoAttribution` display for demo images when attribution exists.
- [ ] Ensure local demo images do not require the API route, Supabase access, or Google Places credentials.

## Phase 4: Route, Docs, and Cleanup

- [ ] Update `/demo/rome` to import the static demo itinerary directly if request-time photo resolution is removed.
- [ ] Remove the demo-specific `demo-google:` branch from `/api/place-images/[id]` if no longer needed.
- [ ] Update `specs/application-architecture.md` to document that `/demo/rome` uses static demo images from `public/demo/rome/`.
- [ ] Update `specs/travelplanio-product-scope.md` or `specs/itinerary-planning.md` if they mention live demo image behavior.
- [ ] Update `specs/index.md` keywords if needed.
- [ ] Keep real itinerary Google Places photo behavior unchanged.

## Verification

- [ ] Run `pnpm lint`.
- [ ] Run `pnpm build`.
- [ ] Open `/demo/rome` and confirm every demo activity image loads from `/demo/rome/*.webp`, not `/api/place-images/...`.
- [ ] Confirm demo image file sizes are reasonable after WebP optimization.
- [ ] Confirm the same images appear consistently across refreshes.
- [ ] Confirm photographer attribution appears on demo images where metadata exists.
- [ ] Confirm broken/missing local demo image paths fall back to `default-travel.svg`.
- [ ] Confirm real saved itineraries still load Google Places photos through `/api/place-images/[id]`.
- [ ] Confirm the demo route does not require login.
- [ ] Confirm the demo remains read-only and the "Create your own" CTA still links to `/new`.
- [ ] Confirm mobile layout remains stable.
