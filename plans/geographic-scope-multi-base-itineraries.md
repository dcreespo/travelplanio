# Geographic Scope and Multi-Base Itineraries Implementation Plan

## Summary

Expand Travelplanio from city-only itinerary generation to trips whose selected geographic scope can be a city, region, island-like region, or country. Keep provider geography separate from itinerary behavior: persist `city`, `region`, or `country` as the selected scope kind, and use `single_base` or `multi_base` as the planning mode. City trips and existing trips must retain the current one-base, six-stop-per-full-day behavior.

Broad scopes use an ordered set of city bases. Users choose either an automatic Travelplanio route or explicit city bases before generation; the number of bases is conservatively capped by trip length. Each itinerary day belongs to one base, and a base-changing day starts with a separate approximate travel transition followed by a reduced four-stop schedule. Transfers are not activities, map pins, or reorderable stops. Full multi-base days keep the existing six-stop schedule.

The first release includes `single_base` and `multi_base`. Dedicated road-trip planning, multi-country routes, live transport schedules, ticket or lodging booking, Google Routes integration, and post-creation editing of the selected scope or base sequence remain out of scope. Existing city and legacy itinerary records must remain readable and editable throughout rollout.

## Phase 1: Product Contract and Persistence Foundation

- [ ] Update `specs/travelplanio-product-scope.md` to replace the single-destination and multi-destination exclusions with the approved geographic-scope, single-base, and multi-base behavior; explicitly retain road trips, multi-country routing, booking, and live transport data as out of scope.
- [ ] Update `specs/itinerary-planning.md` with unified city/region/country selection, automatic versus explicit base selection, day-to-base assignment, transition-day density, per-base place validation, transfer presentation, blank-trip behavior, and immutable post-creation scope/base ordering.
- [ ] Update `specs/accounts-data-sharing.md` and `specs/application-architecture.md` for the new persistence records, RLS boundaries, route-setup flow, Google Places type handling, and owner/editor/read-only rendering contracts; update `specs/index.md` with country trips, regional trips, geographic scope, multi-base, trip bases, and intercity transfer keywords.
- [ ] Define shared domain contracts for `GeographicScopeKind` (`city`, `region`, `country`, plus storage-only `unknown` for legacy rows), `PlanningMode` (`single_base`, `multi_base`), normalized destination scope metadata, ordered itinerary bases, and approximate transfer modes without coupling planning behavior directly to Google type strings.
- [ ] Add a Supabase migration that preserves `itineraries.destination` as the compatibility display label while adding destination Place ID, scope kind, planning mode, center coordinates, and viewport metadata needed for server-owned validation.
- [ ] Add `itinerary_bases` with parent itinerary, normalized label/address, Google Place ID, geographic kind, coordinates, viewport, and stable sort order; enforce unique ordering and duplicate-place protection per itinerary.
- [ ] Add a nullable `base_id` foreign key to `itinerary_days`, then backfill each existing itinerary with one ordered legacy base, assign all existing days to it, and default existing trips to `single_base` without requiring new Google calls during migration.
- [ ] Add `itinerary_transfers` linked to the destination day and its ordered `from_base_id`/`to_base_id`, with approximate transport mode, duration, summary, and sort order; enforce that both bases belong to the same itinerary and that a transfer is not stored as an activity.
- [ ] Add indexes, parent-itinerary RLS policies, and owner/editor access rules for bases and transfers that mirror existing itinerary content access while keeping scope/base mutation owner-only and compatible with Trip Pass destination locking.
- [ ] Extend itinerary queries, access helpers, view-model types, and cleanup/delete paths to load and remove bases/transfers atomically while continuing to tolerate legacy rows during deployment.

## Phase 2: Unified Destination Search and Route Setup

- [ ] Extend the Google autocomplete prediction field mask and app-owned suggestion type to include provider `types`, then classify supported predictions into city, region, or country while rejecting neighborhoods, postal codes, POIs, addresses, and unsupported political/geographic results.
- [ ] Update destination autocomplete to merge and deduplicate cost-controlled `(cities)` and `(regions)` requests because Google does not allow both collections in one `includedPrimaryTypes` request; retain debounce, session tokens, result caps, gateway dedupe, rate limits, explicit field masks, logging, and Google attribution requirements.
- [ ] Replace city-only destination validation with a shared server-owned classifier that re-fetches Place Details and verifies the selected Place ID, supported kind, center, viewport, and address components before any route setup or itinerary write.
- [ ] Preserve the existing direct creation path for city selections by creating one base from the verified city and deriving `single_base` without showing additional route controls.
- [ ] Add a focused broad-scope route step to both public and authenticated create flows with two choices: `Travelplanio chooses the route` or `Choose cities`; keep dates and plan-limit feedback visible because route feasibility depends on day count.
- [ ] Build a reusable ordered city-base selector for explicit routes using the existing destination autocomplete patterns, with add, remove, reorder, duplicate prevention, keyboard accessibility, compact mobile behavior, and no new production dependency.
- [ ] Enforce a server-owned base cap of 1 base for 1-3 days, 2 for 4-6 days, 3 for 7-10 days, 4 for 11-14 days, and 5 for 15-21 days; derive `single_base` when the confirmed route has one base even if the selected scope is regional or national.
- [ ] Validate explicit bases against the parent scope: use matching country address components for countries, matching administrative components plus viewport containment for regions, and verified city Place Details for every base; reject out-of-scope or unresolved bases rather than trusting client labels or coordinates.
- [ ] Extend generation input schemas, form state, hidden fields, guest pending-auth payloads, auth forms, and post-auth resume behavior so scope kind, route choice, ordered base Place IDs, and session tokens survive without accepting client-owned provider metadata.
- [ ] Require explicit city bases when creating a blank itinerary from a broad scope; do not run an uncounted AI route-selection call for blank trips, and distribute blank days across the confirmed bases using the same day-count/base-count rules.

## Phase 3: Multi-Base Generation, Validation, and Editing Safety

- [ ] Split the AI generation contract by planning mode: preserve the current strict six-stop schema for `single_base`, while `multi_base` output includes ordered base candidates or confirmed base references, a base assignment for every day, and transition metadata only when the base changes.
- [ ] For automatic broad-scope routes, instruct the AI to choose a geographically coherent ordered set of city bases within the server-provided base cap; resolve every base through Google Places, deduplicate it, validate it against the parent scope, and reject or repair the generation before resolving activities.
- [ ] For explicit routes, treat the user-confirmed ordered bases as server-owned prompt context and require the generated days to use those bases without adding, removing, renaming, or reordering them.
- [ ] Keep full days at the existing six-stop structure; define a base-changing day as a start-of-day transfer followed by exactly four stops (lunch, two afternoon activities, and dinner) so intercity travel does not coexist with an implausible full activity schedule.
- [ ] Refactor destination scope creation and generated-place enrichment so every activity is resolved against its assigned city base viewport/tight radius, never against the entire country or region; keep Google-owned coordinates, POI type checks, duplicate rejection, repair fallback, and photo behavior unchanged.
- [ ] Derive transfer endpoints from consecutive persisted day bases and accept only structured approximate mode, duration, and short summary from AI output; label the data approximate and do not imply live schedules, ticket availability, or route-provider accuracy.
- [ ] Persist itinerary scope, ordered bases, days, transfers, activities, usage, and image metadata through the existing cleanup-safe creation flow so a failed base, transfer, day, or activity validation cannot leave a partial trip.
- [ ] Update approximate trip-time calculations to include explicit inter-base transfer durations while excluding transfers from stop counts, activity limits, map pins, activity drag/reorder, and Google Place photo workflows.
- [ ] Make full-trip regeneration preserve the selected broad scope and exact persisted base sequence; make day regeneration, pace changes, activity replacements, manual activity addition, and POI add-to-trip resolve against the selected day's base rather than the itinerary display destination.
- [ ] Update day-add behavior for multi-base itineraries to assign an existing base explicitly or default to the current final base, recompute adjacent transfers when day order/base assignment changes, and prevent orphaned bases or stale transfer records after day deletion.
- [ ] Keep active Trip Pass scope and base ordering locked, apply existing plan day/activity limits unchanged, and record only safe aggregate analytics such as scope kind, planning mode, and base count without destination labels, addresses, or provider payloads.

## Phase 4: Workspace Integration, Compatibility, and Rollout

- [ ] Extend `ItineraryViewModel` and the shared owner/collaborator/read-only/demo workspace contract with scope kind, planning mode, ordered bases, day base IDs, and transfer rows while preserving backward-compatible defaults for existing demo and legacy data.
- [ ] Keep the itinerary header's destination text as the selected broad scope, and add restrained day-level base context to day tabs/day summaries so users can immediately see where each day occurs without increasing the compact sticky header height materially.
- [ ] Render a non-reorderable transition row before the first activity on each base-changing day, showing from/to bases, approximate mode/duration, and summary with a visual treatment distinct from stop cards and intraday transfer connectors.
- [ ] Keep the right-side map selected-day scoped: render only that day's activities and route line, exclude inter-base transfers from map pins and route geometry, and preserve card-to-map, map-to-card, POI discovery, and Center route behavior.
- [ ] Scope activity autocomplete and nearby POI add validation to the selected day's base in owner and editor views; keep all mutation controls absent in read-only and demo views while rendering the same base/transfer context.
- [ ] Add a server-controlled rollout flag for broad destination suggestions and multi-base creation so the existing city path remains the default fallback and partially deployed clients cannot submit unsupported scope payloads.
- [ ] Add focused tests for Google type classification, merged autocomplete dedupe, parent-scope membership, base caps, legacy backfill/defaults, RLS, single-base schema regression, automatic and explicit routes, transition-day shape, per-base activity resolution, cleanup after partial failure, and Trip Pass locking.
- [ ] Add integration coverage for public-to-auth route-state resume, blank broad-scope creation with explicit bases, owner/editor/read-only loading, AI regeneration scope preservation, day add/delete transfer recomputation, selected-day map behavior, and safe aggregate analytics.
- [ ] Roll out first to non-production or internal accounts, inspect Google gateway request volume and generation rejection reasons by scope kind, then enable broad autocomplete and multi-base generation progressively without logging raw destination text.

## Verification

- [ ] `corepack pnpm@10.11.0 lint`
- [ ] `corepack pnpm@10.11.0 build`
- [ ] Existing saved city trips and the Rome demo load with the same day tabs, cards, editing controls, selected-day map, and six-stop generation behavior as before.
- [ ] A new city trip bypasses route setup, persists one verified base, and validates all generated/manual/AI-edited places against that base.
- [ ] A 3-day country or region trip is constrained to one base; a 7-10 day broad trip can use up to three ordered bases without scattering activities across the parent scope.
- [ ] Automatic broad routes contain only verified in-scope city bases, while explicit routes preserve the user's exact valid base order and reject duplicates or out-of-scope cities.
- [ ] Base-changing days show one separate approximate transfer and four activities; full days show six activities; transfer rows never count as stops, pins, or draggable activities.
- [ ] Public create data survives authentication with route choice and explicit bases intact, and blank broad trips require confirmed city bases without consuming AI usage.
- [ ] Manual additions, POI additions, and place-changing AI edits accept places near the selected day base and reject places that are merely somewhere else in the same country or region.
- [ ] Owner and editor views render permitted controls consistently, read-only/demo views render the same route context without mutations, and the selected-day map has no visual or functional regression.
- [ ] Existing and new RLS policies prevent cross-itinerary base/transfer access and unauthorized scope/base mutation; active Trip Pass itineraries cannot change broad scope or base sequence.
- [ ] Google requests retain explicit field masks, kill switches, rate limits, dedupe, and safe logging; analytics contain scope kind/planning mode/base count only and no destination text or provider payloads.
- [ ] Disabling the rollout flag restores the current city-only creation path without making already-created multi-base trips unreadable.
