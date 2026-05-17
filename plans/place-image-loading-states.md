# Place Image Loading States Implementation Plan

## Summary

Improve Travelplanio place and trip image loading by upgrading the existing shared `PlaceImage` component. The current dashboard trip heroes and itinerary activity images already go through `components/travel/place-image.tsx`, so the safest implementation is to add skeleton, fade-in, and error fallback behavior there instead of creating parallel image components. Existing Google Places attribution should remain in `PhotoAttribution` and should only render when provider attribution exists.

## Phase 1: Shared Image State Component

- [ ] Convert `PlaceImage` into a client component if needed so it can track image load/error state with React state.
- [ ] Keep `getPlaceImageSrc(image, size)` as the durable source resolver for Google Places proxy URLs and local fallback URLs.
- [ ] Add internal `loaded` and `errored` state to `PlaceImage`.
- [ ] Render a reserved full-size placeholder layer behind the image so the image area never appears as a plain black gap.
- [ ] Use a dark premium skeleton shimmer for loading, with subtle cyan/neutral gradients rather than a heavy bright treatment.
- [ ] Keep the existing `fill`, `object-cover`, `sizes`, `unoptimized`, and `priority` behavior unless a specific usage needs adjustment.
- [ ] Fade the image from `opacity-0` to `opacity-100` after `onLoad` / `onLoadingComplete`.
- [ ] On `onError`, switch the rendered image source to the local `defaultTravelImageSrc` and keep the skeleton/branded background until the fallback is loaded.
- [ ] Avoid showing broken image icons or empty transparent gaps if both provider and fallback fail.

## Phase 2: Fallback and Attribution Rules

- [ ] Ensure fallback priority remains: Google Places image, then local Travelplanio fallback image, then skeleton/branded placeholder.
- [ ] Preserve `PhotoAttribution` as the only attribution overlay renderer.
- [ ] Keep `PhotoAttribution` returning `null` when no provider attribution exists, so local fallback images do not get fake attribution.
- [ ] Confirm fallback/image-error state does not mutate or strip the original image metadata passed to `PhotoAttribution`; attribution should continue to reflect real provider metadata only when available.
- [ ] Confirm no server-only Google or Supabase keys are exposed by image state changes.

## Phase 3: Dashboard and Itinerary Usage

- [ ] Verify dashboard trip cards still use `PlaceImage image={itinerary.heroImage} size="hero"` and inherit the new loading state automatically.
- [ ] Verify itinerary activity cards still use `PlaceImage image={activity.image} size="selected"` and inherit the new loading state automatically.
- [ ] If any future thumbnail usage exists, keep `size="thumb"` behavior compatible.
- [ ] Review card image containers to confirm they already reserve fixed heights/aspect areas before the image loads.
- [ ] Add `priority` only where appropriate for an above-the-fold hero or first visible card if current usage needs it; otherwise keep lazy loading default.
- [ ] Keep dashboard and itinerary photo overlays, gradients, and attribution layers above the skeleton/image stack.

## Phase 4: Specs and Design Docs

- [ ] Update `DESIGN.md` to document that place/trip images use a branded dark skeleton and fade-in rather than blank black loading gaps.
- [ ] Update `specs/application-architecture.md` or `specs/itinerary-planning.md` if needed to mention `PlaceImage` loading/error fallback behavior.
- [ ] Avoid adding new dependencies.

## Verification

- [ ] Run `pnpm lint`.
- [ ] Run `pnpm build`.
- [ ] Manually throttle the browser/network or hard-refresh dashboard and itinerary pages to confirm no plain black image gaps appear.
- [ ] Confirm dashboard trip cards reserve their image area and fade images in smoothly.
- [ ] Confirm itinerary activity cards reserve their image area and fade images in smoothly.
- [ ] Confirm failed Google Places image requests fall back to the local Travelplanio image or branded placeholder.
- [ ] Confirm photo attribution remains visible for real provider images when attribution exists.
- [ ] Confirm no attribution appears for local fallback images unless provider attribution exists.
- [ ] Confirm mobile card layouts remain stable while images load.
