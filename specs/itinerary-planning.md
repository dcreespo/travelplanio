# Itinerary Planning

Travelplanio lets authenticated users generate, save, favorite, delete, edit, map, and collaborate on day-by-day itineraries for a selected city, region, or country. The itinerary detail page is a premium planning workspace with a primary itinerary panel and a supporting selected-day map.

## User Capabilities

- Users can select a city, region, or country and optional start and end dates from one destination search.
- City trips proceed with one city base. Regional and country trips let users choose an automatic route or an ordered set of city bases inside the selected scope.
- Broad trips use at most 1 base for 1-3 days, 2 for 4-6 days, 3 for 7-10 days, 4 for 11-14 days, and 5 for 15-21 days.
- Every itinerary day belongs to one city base. A base-changing day starts with a separate approximate transfer and uses a reduced four-stop schedule; full days retain the six-stop schedule.
- Users must select a Google Places destination suggestion before itinerary generation is enabled.
- Users see Google Places destination suggestions while typing, and typed text is not enough to generate until a suggestion is selected.
- Users select optional start and end dates through a styled Travelplanio calendar picker instead of browser-native date inputs, with a mobile bottom-sheet presentation on small screens and weeks starting on Monday.
- Users see a full-screen itinerary-generation overlay while authenticated generation is in progress.
- Users receive a day-by-day itinerary whose activities are validated against the assigned city base rather than scattered across the selected country or region.
- Users can give one-click structured usefulness feedback after successful AI generation.
- Users can create a blank itinerary canvas when they cannot or do not want to use AI generation. Blank itineraries create the trip and day structure without activities and do not record AI usage.
- Users without dates receive a one-day itinerary by default.
- Users with dates receive one itinerary day per calendar day in the selected range.
- Full generated days include two morning activities, one lunch place, two afternoon activities, and one dinner place. Base-changing days contain a start-of-day transfer, lunch, two afternoon activities, and dinner.
- Users can save generated itineraries to their account.
- Trip Pass can only unlock an existing saved itinerary. It is not used to create a future premium trip.
- Users can favorite and unfavorite saved itineraries from the dashboard with optimistic feedback.
- Users can delete saved itineraries from the dashboard with optimistic removal after confirmation.
- Users can favorite and unfavorite a saved itinerary from the owner trip-detail view with optimistic feedback.
- Users can delete a saved itinerary from the owner trip-detail view after confirmation and return to the dashboard.
- Owners can invite existing Travelplanio users to collaborate privately on an itinerary as editors.
- Editor collaborators can see shared trips in their own dashboard with a shared-trip label.
- Editor collaborators can open shared itineraries and edit content where editor controls exist.
- Editor collaborators cannot delete the trip, manage collaborators, remove the owner, or manage billing/entitlements.
- Owners manage collaborators from a centered `Collaborate on this trip` modal with a blurred backdrop, search input, invite results, collaborator list, and editor role labels.
- Owner itinerary workspaces do not use a global edit mode. Owner-only controls appear contextually in the normal workspace.
- Users can edit the trip title.
- Users can use permitted AI title tools to generate title suggestions from the current trip and explicitly apply one suggestion.
- Users can use permitted AI trip tools to preview a full-trip regeneration before explicitly applying it.
- When the date-derived original day count and current itinerary day count differ, full-trip AI regeneration asks whether to regenerate with the original day count or the current day-tab count.
- Full-trip AI regeneration consumes AI trip generation usage.
- Users can edit day title, summary, and date.
- Users can use permitted AI day tools to generate selected-day title and description suggestions, preview multiple options, and explicitly apply one option without changing activities, dates, mapped places, or other days.
- Users can use permitted AI day tools on the selected day to preview regenerating the day, making it more relaxed, making it more packed, or reducing walking where route data makes that feasible.
- Users can add days within their plan limit: 3 days on Free and 21 days on Trip Pass or Pro.
- Users can delete days while at least 1 day remains.
- Users can add activities until a day has 12 activities.
- Users can add a manual activity before the first stop, between existing stops through the transfer-time connector row, or after the last stop. Edge insertion rows and connector rows reveal inline add-stop affordances on hover/focus in editable views. Opening an insertion form replaces that position's insertion row until the user adds or cancels the stop.
- Adding a manual activity requires selecting a Google Places suggestion. Users do not manually enter title, description, category, address, duration, phone, hours, website, or map fields; those fields are filled from Google Places when available.
- Users can add, edit, and clear concise shared notes on stops they can edit; notes are itinerary content, stay visible on stop cards without selecting the stop, preserve line breaks, are character-limited, and do not change provider-backed place details.
- Users cannot manually edit activity detail fields in the first version after the place-backed activity is created.
- Users can delete activities through a two-step inline delete flow: first click changes the action to `Confirm delete`, and the second click removes the activity without opening a modal. Clicking elsewhere resets the confirmation state.
- Users can use permitted AI activity tools to preview a replacement stop, a nearby alternative, or non-place detail changes such as shorter or more immersive visit guidance before applying them.
- Users can reorder activities within the selected day with drag-and-drop.
- Adding an activity at a specific insertion point shifts later activities in that day and refreshes the coordinate-based transfer-time display for the new order.
- Users can view activities grouped by day in a premium itinerary workspace.
- Users see compact trip-level header stats for total itinerary days, total stops, and approximate total time.
- Multi-base users see restrained city-base context for each day and a non-reorderable approximate transfer row before stops when the base changes. Transfers contribute to approximate total time but not stop counts, activity limits, map pins, or drag-and-drop.
- Approximate total time is derived from activity durations plus the same coordinate-based approximate transfer times displayed between consecutive stops. Missing coordinates contribute 0 transfer minutes rather than blocking the total.
- Empty itinerary days still count as days, but contribute 0 stops and 0 minutes.
- Users switch days with informative horizontally scrollable day tabs that show the day number plus secondary metadata such as weekday, flexible dates, stop count, or empty state. Day-tab scroll controls stay visible with their extra side gutters only when the tab strip actually overflows.
- The itinerary header stays fixed above the left stop-list scroll area and compacts in place while that list scrolls: back navigation, trip actions, a smaller title, and the day selector remain visible, while metadata and summary pills collapse away.
- Users scan selected-day activities through compact timeline-style stop cards. Unselected cards show essential planning information only, such as category, description, duration, address, and visible notes. On desktop, selected left-panel cards avoid duplicating rich provider details that are already shown in the map detail card, such as rating, opening state, hours, phone, and website; mobile keeps those details in the selected stop card because the map card may not be visible at the same time.
- Users see approximate travel time between consecutive activities from coordinate-based calculations with mode-aware labels for walking, transit, and driving. Google Routes is not called for these estimates.
- The selected activity card has a stronger visual state and may expand to show richer detail or imagery.
- Users can view selected-day activity locations and route order on a supporting map.
- Owners and editor collaborators can discover nearby Google Places POIs on the itinerary map as a separate overlay from itinerary stop pins.
- Clicking a POI opens a Travelplanio-styled place detail card with location, category, rating, opening status/full-week hours when available, phone, website, Google Maps link, and photo when available. The card shows a skeleton until full details are available rather than progressively rendering partial details.
- Owners and editor collaborators can add a selected POI to the trip as the last activity of a selected day; one-day trips show a direct add button, while multi-day trips expose a scrollable day picker.
- Days with 12 activities are disabled in the POI add-to-trip day picker and cannot receive more POI activities.
- Users see simple sequential map pin numbers scoped to the selected day, while day and stop context remains available in map popups and itinerary cards.
- Selecting a day updates visible cards, map pins, route line, map bounds, and selected activity state.
- Inactive-day pins and routes are hidden unless a future full-trip map mode is introduced.
- Selecting an activity card highlights the matching stop and pans the map when coordinates are available.
- Selecting a map pin highlights and scrolls to the matching activity card, and the map detail card uses the same provider-detail surface as native Google POIs without showing itinerary notes. Owner and editor views show remove-from-trip for stops already in the trip.
- Users can pan away from the route freely; an explicit center-route control returns the map to the selected day's route.
- Mobile users can switch between itinerary-first plan view and map view.
- Desktop users see a full-width two-panel workspace with a primary itinerary panel and supporting map.
- Users see the v0 trip layout adapted to real saved itinerary data.
- Dashboard trip cards and the create-new-trip card use a compact matched height to reduce empty space while keeping grid alignment.
- Dashboard trip cards show active Trip Pass status with a visible badge or pill on unlocked itineraries.
- Dashboard trip cards show itinerary creation timing by calendar days, so a trip created on the previous calendar day is not labeled as today just because fewer than 24 hours have elapsed.
- Users see Google Places photos for mapped trip and activity image slots when available, with Google attribution preserved and local default travel imagery as the fallback.
- Users see an expandable weekly opening-hours schedule from the open/closed status row for selected stops and POI detail cards, using compact labels when needed rather than showing only the first weekday.
- Place and trip image areas remain reserved while loading, show a dark branded skeleton instead of a black gap, and fade loaded images in smoothly.
- Users may see v0-style controls such as duplicate trip and overflow menus before those actions persist data.

## AI Generation Requirements

- The AI returns structured JSON only, never free text.
- AI editing actions return structured JSON only, never free text directly persisted as itinerary data.
- The AI JSON includes itinerary title, day summaries, activities, meal stops, searchable place queries, place names, approximate address or neighborhood hints, fallback categories, realistic durations, and short descriptions; the server owns verified destination, dates, locale, ordering, Google Place IDs, coordinates, provider payloads, and persisted metadata.
- Activity order should form a logical route for the day.
- Lunch and dinner stops should be placed logically between surrounding activities.
- Generated itinerary stops must be visitable trip experiences, not logistics/admin chores such as airport arrival, hotel check-in, luggage storage, transfer-only, commute-only, lodging, or generic get-settled activities.
- Generated content should be suitable for card-based presentation.
- Invalid AI responses are rejected and not saved.
- Destructive or large AI edits such as full-trip regeneration, day replacement, and activity replacement are previewed before the user explicitly applies them.
- AI title suggestions return exactly 3 options and update only the itinerary title selected by the user.
- AI day title and description suggestions return exactly 3 options and update only the selected day title and summary selected by the user.
- AI activity replacement and nearby alternative previews return exactly 3 candidates.
- AI day edit previews use a server-computed exact target stop count: regeneration and walking reduction preserve the current stop count, relaxed days reduce density, and packed days increase density within the 12-stop day limit.
- AI activity detail adjustments do not change mapped place fields unless the selected action is explicitly replacement or nearby alternative.
- The MVP uses Gemini 3.1 Flash Lite through Vercel AI Gateway.

## Place and Map Requirements

- Google Places is used for destination autocomplete, place search, and place enrichment.
- Google Places place details are used server-side to validate selected destinations before generation.
- Google Places place details are used server-side to validate manually added or changed activity places before persistence.
- Manual activity place suggestions use Places API New autocomplete scoped to the itinerary destination so users see places, landmarks, restaurants, and activities in the trip city rather than city-only autocomplete results.
- Map POI discovery uses native Google Maps JavaScript API POI labels/icons on the dark map; selected POI details and add-to-trip validation still use server-side Google Places routes.
- Google Places Photos are the primary image provider for activities with valid Google Place IDs.
- Initial AI-generated itinerary activities must all resolve to valid Google Places with coordinates before persistence; unresolved, wrong-city, missing-coordinate, duplicate, wrong-destination-scope, or invalid generated stops reject the generation or are repaired internally instead of saving broken mapped activities.
- Initial generated activities stay close to their assigned city base. Resolution uses that base's Place Details viewport when available, with only a modest buffer for small municipalities, and otherwise uses a tight trip-length-aware fallback radius. A parent region or country is used to validate city bases, never as the activity-resolution radius.
- AI-suggested new or replacement mapped activities are resolved and validated through Google Places before they become persisted or map-visible activities, with app-level dedupe and rate limits applied through the Google gateway.
- Place-changing AI edit previews, including full-trip regeneration, selected-day regeneration, day pace changes, and activity replacement or nearby alternatives, use the same selected-destination viewport validation, tight fallback radius, scoped repair fallback, and invalid-stop rejection rules as initial itinerary generation. AI title, day title/description, and non-place activity detail edits do not call Google Places.
- AI-suggested place resolution prefers valid POI-like Google Places results and rejects invalid generated-stop types such as airports, lodging/hotels, intersections, routes, street addresses, and generic geocode-like results.
- Google-derived place type is the primary persisted category when available; AI category is a fallback/editorial label only when Google does not provide a useful type.
- Photo metadata is stored as durable provider references and attribution data, while renderable media is resolved server-side through safe application routes.
- Dashboard hero images prefer the first Day 1 activity photo, then the first mapped activity photo, then local fallback imagery.
- Collaborator itinerary views may render the same place photos only through access-checked server routes.
- Google Maps JavaScript API is used for interactive map display.
- The map uses a single dark Google Maps visual style and no user-facing style selector.
- Native Google POIs remain visible and clickable alongside Travelplanio's custom itinerary markers.
- The map has no user-facing style selector in the MVP.
- The map shows sequential numbered pins for itinerary activities with visual ordering.
- Map pins use readable numbered labels, with a larger selected state that includes a clear ring or glow, and must remain visually attached to their geographic position while panning or zooming.
- Native Google POI labels/icons provide the supportive place discovery layer without competing with numbered itinerary pins.
- Map pin popups use dark styling with readable text contrast.
- The map shows a polished straight-line route with a casing/halo layer and brighter inner line following the visible pin numbers.
- The map renders only the selected day by default and fits bounds to selected-day coordinates on first load, selected-day change, mobile map reveal, and explicit Center route. Route fitting should happen as one stable camera operation without zoom-in/zoom-out bouncing, and manual panning should not snap back until Center route is clicked.
- Place data should store enough provider metadata to avoid re-querying for every page load, and rich Google details should be requested only for explicit detail interactions when enabled.
- Generated itinerary coordinates are persisted only from Google Places or another server-owned provider source; AI-provided coordinates are not accepted.
- Manual place addition is not available before the first itinerary has been generated.

## Editing Constraints

- Itinerary owners and editor collaborators can edit saved itinerary content once editing behavior is enabled in the v0 detail layout.
- Itinerary owners and editor collaborators can edit stop notes, while read-only public and demo itinerary views can only display existing notes.
- Public read-only user itinerary sharing is out of scope for MVP.
- Authenticated collaborators can view and edit shared itineraries only through private collaboration access.
- Drag-and-drop updates preserve each activity's day membership unless a future feature explicitly allows cross-day moves.
- Activity ordering is stored as durable sort values, not inferred from render order.
- Map rendering derives visual pin order from itinerary day order and activity sort order.
- Contextual owner-only controls are hidden on collaborator pages.
- Collaborator pages show editor controls only where editor access is allowed.
- Server actions enforce owner or editor access for content edits, owner-only access for trip deletion/collaborator management, plan-specific max days, min 1 day, and max 12 activities per day.
- Server actions enforce Trip Pass and Pro entitlements for collaboration, AI edits, and AI trip generation usage.
- Premium limit states surface upgrade choices with Trip Pass, Pro, and a visible continue-without-upgrading option. Closing or continuing without upgrading does not run the premium action.
- Creation date pickers prevent users from selecting more days than the current tier permits before submit, while server actions still enforce max trip length.
- Premium limit states only offer Trip Pass checkout when an existing itinerary ID is available and the current saved itinerary can be unlocked. Creation-time limits without an itinerary offer Pro where applicable or continuing within current limits.
- Pro AI limit states explain the monthly reset instead of showing Pro or Trip Pass purchase prompts. Trip Pass AI limit states offer Pro as the next account-wide option, not another Trip Pass for the same itinerary.
- Active Trip Pass itineraries cannot change their selected scope or ordered city bases; users must create a new trip for a different route.
- Full-trip regeneration preserves the selected scope and ordered base sequence. Day and activity AI edits, manual additions, and POI additions validate against the selected day's base.
- Activity add server actions validate selected Google Places IDs server-side, ensure selected places are near the trip destination, and do not persist arbitrary free-text places as mapped activities.
- AI edit apply actions validate owner or editor access server-side, pass through an owner/trip entitlement boundary, preserve day/activity membership constraints, and clear stale persisted transfer estimates when places, order, or durations change so coordinate-based UI estimates are recalculated from current activities.
- Transfer estimates are stored separately from activity rows because they depend on consecutive stop pairs and ordering.

## Phase 2 Readiness

- Activities should preserve stable IDs so individual activities can be regenerated later.
- Days should preserve stable IDs and summary fields so entire days can be regenerated later.
- Activity categories and meal/activity types should support future AI actions like adding food stops or changing pace/budget.
- The stored itinerary should include enough context for future AI edits without requiring the original prompt only.

## Related Specs

- [Travelplanio Product Scope](./travelplanio-product-scope.md) - MVP and Phase 2 boundaries.
- [Accounts, Data, and Sharing](./accounts-data-sharing.md) - persistence, ownership, and collaboration.
- [Application Architecture](./application-architecture.md) - routes, components, and AI integration.

## Source

- Planned: `app/app/itineraries/`
- Planned: `app/api/itineraries/`
- Planned: `components/itinerary/`
- Planned: `lib/ai/`
- Planned: `lib/places/`
