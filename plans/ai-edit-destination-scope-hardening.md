# AI Edit Destination Scope Hardening Implementation Plan

## Summary

Extend the strict Google-backed destination-scope behavior from initial itinerary generation to AI edit previews and apply flows. AI edits that generate or replace mapped activities should use selected-destination scope, Google Places resolution, scoped repair fallback, and strict apply-time checks. Copy-only edits remain unchanged and should not call Google Places.

## Phase 1: Shared Place Resolution

- [x] Extract the initial-generation destination-scope and generated-place repair logic into reusable Google Places helpers.
- [x] Keep generated Text Search field masks unchanged and avoid adding higher-tier fields such as rating.
- [x] Support both initial generated activities and AI edit candidates with a shared candidate input shape.
- [x] Preserve strict requirements: Google Place ID, coordinates, valid type, selected-destination scope, and no duplicate same-day/current-trip conflicts where applicable.

## Phase 2: AI Edit Preview Resolution

- [x] Resolve itinerary destination details before place-changing AI edit previews.
- [x] Use destination viewport or tight fallback radius for trip regeneration, day regeneration, day pace edits, and activity replacement previews.
- [x] Apply scoped repair fallback for unresolved or logistics-like edit candidates.
- [x] Keep title, day title/description, and non-place activity detail edits free of Google Places calls.

## Phase 3: Apply Safety and Specs

- [x] Ensure apply actions still reject unresolved candidates and cannot persist unmapped AI-generated activities.
- [x] Update specs to document that place-changing AI edits use the same destination-scope validation as initial generation.
- [x] Run lint and build.

## Verification

- [x] `corepack pnpm@10.11.0 lint`
- [x] `corepack pnpm@10.11.0 build`
- [x] Place-changing AI edit previews resolve or repair only selected-city Google Places.
- [x] Copy-only AI edits do not invoke Google Places resolution.
- [x] Apply paths still reject unresolved/unmapped candidates.
