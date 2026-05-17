# Itinerary Planning

Travelplanio lets authenticated users generate, save, favorite, delete, edit, map, and share day-by-day itineraries for a single destination. The itinerary detail page is a premium planning workspace with a primary itinerary panel and a supporting selected-day map.

## User Capabilities

- Users can enter a destination and optional start and end dates.
- Users must select a Google Places destination suggestion before itinerary generation is enabled.
- Users see Google Places destination suggestions while typing, and typed text is not enough to generate until a suggestion is selected.
- Users select optional start and end dates through a styled Travelplanio calendar picker instead of browser-native date inputs, with a mobile bottom-sheet presentation on small screens.
- Users see a full-screen itinerary-generation overlay while authenticated generation is in progress.
- Users receive a day-by-day itinerary for one destination.
- Users without dates receive a one-day itinerary by default.
- Users with dates receive one itinerary day per calendar day in the selected range.
- Each generated day includes two morning activities, one lunch place, two afternoon activities, and one dinner place.
- Users can save generated itineraries to their account.
- Users can favorite and unfavorite saved itineraries from the dashboard with optimistic feedback.
- Users can delete saved itineraries from the dashboard with optimistic removal after confirmation.
- Users can favorite and unfavorite a saved itinerary from the owner trip-detail view with optimistic feedback.
- Users can delete a saved itinerary from the owner trip-detail view after confirmation and return to the dashboard.
- Users can enter an owner-only edit mode from the itinerary workspace.
- Edit mode shows a clear editing state and exposes persisted controls for trip title, day details, activity details, activity add/delete, activity reorder, day add, and day delete.
- Edit mode keeps a top-level editing banner visible above both the itinerary panel and map without covering either surface, and applies optimistic UI updates for add, delete, reorder, title, day, and activity edits while server actions persist.
- Users can edit the trip title.
- Users can edit day title, summary, and date.
- Users can add days until an itinerary has 7 days.
- Users can delete days while at least 1 day remains.
- Users can add activities until a day has 8 activities.
- Users can edit and delete activities.
- Users can reorder activities within the selected day with drag-and-drop or explicit move controls.
- Users can view activities grouped by day in a premium itinerary workspace.
- Users see compact trip-level header stats for total itinerary days, total stops, and approximate total time.
- Approximate total time is derived from activity durations plus the same coordinate-based walking estimates displayed between consecutive stops. Missing walking estimates contribute 0 minutes rather than blocking the total.
- Empty itinerary days still count as days, but contribute 0 stops and 0 minutes.
- Users switch days with informative day tabs that show the day number plus secondary metadata such as weekday, flexible dates, stop count, or empty state.
- Users scan selected-day activities through compact timeline-style stop cards.
- Users see approximate walking time between consecutive activities when both stops have valid coordinates.
- The selected activity card has a stronger visual state and may expand to show richer detail or imagery.
- Users can view selected-day activity locations and route order on a supporting map.
- Users see simple sequential map pin numbers scoped to the selected day, while day and stop context remains available in map popups and itinerary cards.
- Selecting a day updates visible cards, map pins, route line, map bounds, and selected activity state.
- Inactive-day pins and routes are hidden unless a future full-trip map mode is introduced.
- Selecting an activity card highlights the matching stop and pans the map when coordinates are available.
- Selecting a map pin highlights and scrolls to the matching activity card.
- Mobile users can switch between itinerary-first plan view and map view.
- Desktop users see a full-width two-panel workspace with a primary itinerary panel and supporting map.
- Users see the v0 trip layout adapted to real saved itinerary data.
- Dashboard trip cards and the create-new-trip card use a compact matched height to reduce empty space while keeping grid alignment.
- Users see Google Places photos for mapped trip and activity image slots when available, with Google attribution preserved and local default travel imagery as the fallback.
- Place and trip image areas remain reserved while loading, show a dark branded skeleton instead of a black gap, and fade loaded images in smoothly.
- Users may see v0-style controls such as duplicate trip and overflow menus before those actions persist data.

## AI Generation Requirements

- The AI returns structured JSON only, never free text.
- The JSON includes itinerary title, destination, day summaries, activities, meal stops, place names, approximate addresses, coordinates when available, activity categories, short descriptions, and ordering metadata.
- Activity order should form a logical route for the day.
- Lunch and dinner stops should be placed logically between surrounding activities.
- Generated content should be suitable for card-based presentation.
- Invalid AI responses are rejected and not saved.
- The MVP uses Gemini 3.1 Flash Lite through Vercel AI Gateway.

## Place and Map Requirements

- Google Places is used for destination autocomplete, place search, and place enrichment.
- Google Places place details are used server-side to validate selected destinations before generation.
- Google Places Photos are the primary image provider for activities with valid Google Place IDs.
- Photo metadata is stored as durable provider references and attribution data, while renderable media is resolved server-side through safe application routes.
- Dashboard hero images prefer the first Day 1 activity photo, then the first mapped activity photo, then local fallback imagery.
- Public shared itineraries may render the same place photos only through access-checked server routes.
- MapLibre GL JS is used for interactive world map display.
- MapTiler provides the map styles and tiles.
- The map uses the existing Travelplanio interactive map implementation, including the current Leaflet fallback path when configured.
- The map uses a single polished MapTiler style that fits the fixed v0 visual design.
- The map has no user-facing style selector in the MVP.
- The map shows sequential numbered pins for itinerary activities with visual ordering.
- Map pins use readable numbered labels, with a larger selected state that includes a clear ring or glow, and must remain visually attached to their geographic position while panning or zooming.
- Map pin popups use dark styling with readable text contrast.
- The map shows a polished straight-line route with a casing/halo layer and brighter inner line following the visible pin numbers.
- The map renders only the selected day by default and fits bounds to selected-day coordinates when the selected day changes.
- Place data should store enough provider metadata to avoid re-querying for every page load.
- Missing coordinates can be resolved server-side through Google Places before saving when possible.
- Manual place search is not available before the first itinerary has been generated.

## Editing Constraints

- Only itinerary owners can edit saved itinerary content once editing behavior is enabled in the v0 detail layout.
- Non-owners can only view shared itineraries when public sharing is enabled.
- Shared itineraries are always read-only for non-owners.
- Drag-and-drop updates preserve each activity's day membership unless a future feature explicitly allows cross-day moves.
- Activity ordering is stored as durable sort values, not inferred from render order.
- Map rendering derives visual pin order from itinerary day order and activity sort order.
- View mode is the default itinerary workspace state and should hide heavy editing controls.
- Edit mode is owner-only and must not appear on public read-only shared itinerary pages.
- Server actions enforce owner access, max 7 days, min 1 day, and max 8 activities per day.

## Phase 2 Readiness

- Activities should preserve stable IDs so individual activities can be regenerated later.
- Days should preserve stable IDs and summary fields so entire days can be regenerated later.
- Activity categories and meal/activity types should support future AI actions like adding food stops or changing pace/budget.
- The stored itinerary should include enough context for future AI edits without requiring the original prompt only.

## Related Specs

- [Travelplanio Product Scope](./travelplanio-product-scope.md) - MVP and Phase 2 boundaries.
- [Accounts, Data, and Sharing](./accounts-data-sharing.md) - persistence, ownership, and public sharing.
- [Application Architecture](./application-architecture.md) - routes, components, and AI integration.

## Source

- Planned: `app/itineraries/`
- Planned: `app/api/itineraries/`
- Planned: `components/itinerary/`
- Planned: `lib/ai/`
- Planned: `lib/places/`
