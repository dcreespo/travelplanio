# AI Prompt Contract Improvements Implementation Plan

## Summary

Improve Travelplanio's AI prompt system so generated outputs are more predictable, cheaper to estimate, better aligned with the itinerary UI, and cleanerly separated from server-owned Google Places data.

This plan is based on `audits/ai-prompts-audit.md` and the follow-up product decisions:

- Keep the current broad AI strategy: structured JSON through `generateObject`, server-side validation, Google Places resolution, and preview-before-apply for destructive edits.
- Replace variable suggestion/candidate counts with exact counts where practical.
- Treat Google Places as the source of truth for place IDs, provider payloads, resolved coordinates, and provider-derived categories.
- Treat AI category as fallback/editorial copy only when Google does not provide a useful type.
- Reject generated logistics/admin stops such as airport arrival, hotel check-in, luggage drop, transfer-only, commute-only, lodging, and non-visit itinerary chores.
- Validate Google Places resolution confidence so mapped stops are real visitable POIs instead of intersections, routes, street addresses, or unrelated places.
- Make rationale text either clearly labeled as supporting explanation or hidden from selectable preview cards.
- Do not add production dependencies unless explicitly approved.

## Phase 1: Contract Decisions and Spec Alignment

- [ ] Update `specs/itinerary-planning.md` to define AI output ownership: AI produces travel copy and searchable place candidates; the server owns validated Google Place IDs, provider payloads, resolved coordinates, dates, locale, and persisted metadata.
- [ ] Update `specs/itinerary-planning.md` to define exact preview counts: exactly 3 title suggestions, exactly 3 day title/description suggestions, and exactly 3 activity replacement candidates.
- [ ] Update `specs/itinerary-planning.md` to define day edit target-count behavior: `regenerate_day` and `reduce_walking` preserve current stop count, `relax_day` reduces to a server-computed target, and `pack_day` increases to a server-computed target within plan limits.
- [ ] Update `specs/itinerary-planning.md` to clarify category ownership: Google-derived category is primary when available; AI category is fallback/editorial only.
- [ ] Update `specs/itinerary-planning.md` to ban generated logistics/admin stops from AI itinerary days, including airport arrival, hotel check-in, luggage storage, transfer-only stops, commute-only stops, lodging, and generic travel chores.
- [ ] Update `specs/itinerary-planning.md` to define allowed and disallowed Google place types for generated itinerary stops.
- [ ] Update `specs/itinerary-planning.md` to define low-confidence place resolution behavior: do not silently persist a mapped stop when Google resolution returns an invalid type or weak match.
- [ ] Update `specs/application-architecture.md` to document AI-only schemas versus normalized persisted/domain schemas.
- [ ] Update `specs/application-architecture.md` to document place-resolution confidence checks and fallback/unresolved-stop handling.
- [ ] Update `specs/index.md` keywords for prompt contracts, fixed candidate counts, AI category fallback, banned logistics stops, place-resolution confidence, rationale UI, prompt evals, and Google Places field ownership.
- [ ] Record the agreed non-goals: no model change, no client-side AI credentials, no public sharing behavior change, no new dependency unless separately approved.

## Phase 2: Schema and Server Normalization

- [ ] Split AI output schemas from persisted itinerary/domain schemas so the model no longer has to return server-owned fields such as top-level destination, start/end dates, locale, normalized day dates, or persisted provider payloads.
- [ ] Add an initial-generation AI schema focused on title, day copy, activity copy, `placeQuery`, place display name/address hints, duration, type, time slot, and fallback category.
- [ ] Strip or reject AI-supplied `googlePlaceId` during initial generation unless the ID is validated by Google Place Details.
- [ ] Remove `providerPayload` from AI-facing schemas and keep it only on server-resolved/persisted place data.
- [ ] Make `estimatedDurationMinutes` required for AI-generated and AI place-changing outputs, while preserving nullable duration for manual Google Place additions.
- [ ] Add schema validation that generated itinerary stops use the required pattern: activity, activity, lunch meal, activity, activity, dinner meal.
- [ ] Add content validation that rejects generated logistics/admin stop patterns in titles, descriptions, notes, categories, and place queries.
- [ ] Add configurable banned term/type lists for generated stops, covering airport, hotel, lodging, check-in, checkout, luggage, transfer, arrival, departure, commute, taxi, rideshare, and transit-only phrasing.
- [ ] Change title suggestion, day title/description suggestion, and activity replacement schemas from min/max ranges to exact `.length(3)`.
- [ ] Add server-side `targetStopCount` calculation for day edit actions and pass the exact target into prompt builders.
- [ ] Change day edit validation from broad `1..12` intent to exact target validation after server computes the target, while keeping plan limits as hard guards.
- [ ] Update candidate resolution so stored category uses Google primary type when available and falls back to the AI category only when Google does not provide a useful type.
- [ ] Add Google Places resolution confidence scoring using resolved place type, display-name similarity, address/destination fit, and coordinate availability.
- [ ] Reject or mark unresolved any generated place whose resolved Google type is disallowed, such as `airport`, `lodging`, `hotel`, `intersection`, `route`, `street_address`, or generic geocode-like results.
- [ ] Prefer POI-like Google results over geocode/intersection results when multiple candidates are available for the same `placeQuery`.
- [ ] Add a server-side policy for low-confidence generated stops: either retry with a better `placeQuery`, replace via AI regeneration, or save as unmapped text-only only if the UI can clearly surface it as unresolved.
- [ ] Remove or implement the unused `needs_place_selection` place resolution status; if not implementing a selection workflow now, remove it from the schema.

## Phase 3: Prompt and Preview UX Updates

- [ ] Bump prompt versions for every prompt whose instructions or schema contract changes.
- [ ] Update initial generation prompt to forbid guessed Google Place IDs and require official, single-place, Google-searchable stop names.
- [ ] Update initial generation and trip/day regeneration prompts to explicitly ban logistics/admin stops: airports, hotel check-in, lodging, luggage, transfer-only, arrival/departure, commute-only, and generic "get settled" activities.
- [ ] Add prompt guidance that each generated stop must be a visitable experience, attraction, meal, venue, market, museum, park, neighborhood walk anchored to a place, or similar user-facing trip stop.
- [ ] Add `placeQuery` instructions to initial generation prompts and use `placeQuery` for Google Places enrichment.
- [ ] Update full-trip regeneration wording from "usually contain 6 stops" to "must contain exactly 6 stops" if it keeps using the strict generated itinerary schema.
- [ ] Update title and day title/description prompts to return exactly 3 suggestions.
- [ ] Update activity replacement and nearby-alternative prompts to return exactly 3 candidates.
- [ ] Update day edit prompts to return exactly `{targetStopCount}` stops instead of "between 1 and 12 activities."
- [ ] Add prompt guidance for realistic durations by stop type, including meals and short scenic stops.
- [ ] Add prompt guidance that AI category is fallback/editorial only, not authoritative provider metadata.
- [ ] Redesign AI preview rationale display so rationale is visually separate from generated content, labeled as `Why this fits`, and limited to one short sentence.
- [ ] If rationales are not product-facing, remove them from title/day suggestion cards and keep them only in preview payloads/logs if still useful.
- [ ] Check preview card layout on mobile and desktop with exactly 3 selectable options so long rationale text cannot overlap or look like applied itinerary copy.

## Phase 4: Verification and Rollout

- [ ] Add prompt contract fixtures or schema tests for no-date generation: one day, six stops, no AI-owned destination/date/locale output required.
- [ ] Add prompt contract fixtures or schema tests for dated generation: exact day count and server-normalized dates.
- [ ] Add tests that generated lunch and dinner are `type: "meal"` and other generated stops are `type: "activity"`.
- [ ] Add tests that generated itineraries reject airport arrival, hotel check-in, lodging, luggage drop, and transfer-only stops.
- [ ] Add tests that Google place resolution rejects disallowed provider types such as airport, lodging/hotel, intersection, route, and street-address-like results for generated stops.
- [ ] Add tests that weak display-name matches or invalid place types do not silently persist as mapped stops.
- [ ] Add tests that AI-generated and AI place-changing outputs include `estimatedDurationMinutes`.
- [ ] Add tests that AI-created Google Place IDs are stripped or rejected before persistence unless validated.
- [ ] Add tests that title suggestions return exactly 3 options.
- [ ] Add tests that day title/description suggestions return exactly 3 options.
- [ ] Add tests that activity replacement returns exactly 3 candidates.
- [ ] Add tests that day edit output count equals server-computed `targetStopCount`.
- [ ] Add tests that Google-derived category wins over AI fallback category when provider type is available.
- [ ] Add UI verification for rationale treatment in title/day suggestion and activity replacement modals.
- [ ] Run `pnpm lint`.
- [ ] Run `pnpm build`.
- [ ] Manually verify initial generation, trip regeneration, day title/description suggestions, activity replacement, and day pace edits against the updated contracts.
- [ ] Manually verify London-style no-date generation does not produce arrival/check-in/hotel/airport logistics as itinerary stops.
- [ ] Manually verify Milan-style POI generation maps `Galleria Vittorio Emanuele II` to a valid attraction/shopping POI rather than an intersection or generic address.
- [ ] Review Google Places call counts for AI edit previews after fixed candidate counts are implemented.
