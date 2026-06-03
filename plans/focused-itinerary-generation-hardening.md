# Focused Itinerary Generation Hardening Implementation Plan

## Summary

Implement the highest-leverage fixes from `audits/itinerary-generation-schema-flow-audit.md` while preserving the current generation experience, the 6-stop day contract, and the existing AI Gateway flow. This plan focuses on schema boundaries, Google-owned place data, validation, failure handling, and cleanup-safe persistence. It intentionally defers broader generation experiments such as multi-candidate ranking, admin diagnostics, provider changes, and UI redesign.

## Phase 1: Schema and Prompt Boundaries

- [ ] Split AI-generated schemas from resolved and persisted itinerary schemas in `lib/itinerary/schema.ts` so persistence does not inherit AI-only fields such as `clientId`, `placeQuery`, and fixed generation-only shape.
- [ ] Keep model-facing schemas compatible with strict structured output requirements by using required nullable fields where needed instead of optional object properties.
- [ ] Remove `latitude` and `longitude` from AI-facing generated place schemas so coordinates are never accepted as AI-owned map data.
- [ ] Add practical max lengths for AI-generated titles, descriptions, summaries, addresses, and place queries to prevent oversized persisted content.
- [ ] Add stricter generated activity validation for time slot, activity type, stop order, and realistic duration ranges.
- [ ] Decide whether `clientId` and `sortOrder` remain AI-returned debug metadata or become fully server-derived; if retained, validate their exact format and sequence.
- [ ] Update `lib/ai/itinerary-prompt.ts` so the prompt exactly matches the AI-owned fields and no longer asks for server-owned place data.
- [ ] Apply the same schema ownership rules to AI edit schemas and prompts where those outputs are validated or later persisted.

## Phase 2: Google Resolution and Mappability

- [ ] Introduce an explicit resolved-place shape or status after Google Places enrichment so later code can distinguish generated text from verified provider data.
- [ ] Ensure persisted coordinates only come from Google Places or other server-owned provider data; remove any fallback path that persists AI-supplied coordinates.
- [ ] Validate generated place matches against destination proximity, useful Google place types, and display-name fit before treating activities as mapped stops.
- [ ] Detect duplicate Google Place IDs within a generated day and reject or leave duplicates unmapped according to the existing validation style.
- [ ] Add a minimum resolved-stop threshold for generated days, with meals included in the threshold, so mostly unmapped itineraries are rejected before persistence.
- [ ] Tune logistics and non-visitable stop rejection to keep airports, lodging, transfer-only, route, street-address, and generic geocode matches out of generated mapped stops without blocking valid attractions or restaurants.
- [ ] Keep photo metadata best-effort: missing Google photos should fall back to local imagery and should not fail the core itinerary save.

## Phase 3: Creation Flow Safety and Observability

- [ ] Add safe structured logging for schema validation failures, `NoObjectGeneratedError`, provider failures, and post-enrichment rejection paths without logging prompts, API keys, raw sensitive input, or full provider payloads.
- [ ] Convert low-level schema/provider errors into a user-facing retry message that explains generation failed without exposing implementation details.
- [ ] Make core itinerary, day, and activity persistence cleanup-safe if a later insert fails; prefer a scoped transaction/RPC only if the existing server-action flow cannot guarantee cleanup.
- [ ] Move photo metadata writes after the core itinerary save path or otherwise make them non-blocking so image enrichment failures do not create partial trips.
- [ ] Record AI usage only after a generated itinerary has been validated and successfully persisted.
- [ ] Validate the selected destination place type server-side before generation and reject non-city/locality destinations when compatible with existing Places API field masks and cost controls.
- [ ] Confirm Trip Pass destination locking and full-trip regeneration day-count behavior still follow `specs/itinerary-planning.md`.

## Phase 4: Tests and Specs

- [ ] Add focused schema tests for 1-day and multi-day generation, wrong stop counts, wrong time slots, logistics stops, max lengths, duration bounds, and strict structured output compatibility.
- [ ] Add creation-flow tests for unresolved majority of stops, duplicate places, missing photos, provider failures, and simulated persistence failure cleanup.
- [ ] Add Google Places gateway tests or stubs for valid same-city results, wrong-city results, invalid provider types, destination type validation, and duplicate place IDs.
- [ ] Add billing/usage tests confirming blank itineraries do not record AI usage, initial generation records AI trip generation usage only after success, full-trip regeneration records `ai_trip_generation`, and scoped AI edits record `ai_edit`.
- [ ] Update `specs/itinerary-planning.md` if AI-owned versus Google/server-owned data requirements change.
- [ ] Update `specs/application-architecture.md` if persistence safety, logging, or Google gateway behavior changes.
- [ ] Update `specs/index.md` only if new or renamed specs are added.

## Verification

- [ ] `corepack pnpm@10.11.0 lint`
- [ ] `.\node_modules\.bin\next.CMD build`
- [ ] Generate a Lisbon itinerary with no dates and confirm the current successful 1-day, 6-stop behavior still works.
- [ ] Generate a dated itinerary and confirm day count, day dates, stop ordering, meals, and map rendering remain correct.
- [ ] Confirm the OpenAI Gateway model no longer rejects response schemas because of optional object properties.
- [ ] Confirm persisted activity coordinates come only from Google Places or server-owned provider data.
- [ ] Confirm unresolved or wrong-city generated stops are rejected or left unmapped according to the implemented threshold.
- [ ] Confirm missing photos use existing fallback imagery and do not fail itinerary creation.
- [ ] Confirm simulated insert or photo metadata failures do not leave partial itinerary data behind.
- [ ] Confirm updated specs match the implemented ownership and validation rules.
