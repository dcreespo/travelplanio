# Itinerary Planning

Travelplanio lets authenticated users generate, save, map, and share day-by-day itineraries for a single destination. Edit, add, delete, and reorder controls may appear as v0-style placeholder UI until those behaviors are rebuilt into the new detail layout.

## User Capabilities

- Users can enter a destination and optional start and end dates.
- Users receive a day-by-day itinerary for one destination.
- Users without dates receive a one-day itinerary by default.
- Users with dates receive one itinerary day per calendar day in the selected range.
- Each generated day includes two morning activities, one lunch place, two afternoon activities, and one dinner place.
- Users can save generated itineraries to their account.
- Users can see v0-style controls for editing, deleting, adding, and reordering itinerary content.
- Placeholder edit, delete, add, and reorder controls do not persist data until those behaviors are rebuilt into the new detail layout.
- Users can view activities grouped by day.
- Users can view activity locations and itinerary order on a map.
- Users see simple sequential map pin numbers, while day and stop context remains available in map popups and itinerary cards.
- Mobile users can switch between itinerary view and map view.
- Desktop users can see the itinerary panel and map at the same time.
- Users see the v0 trip layout adapted to real saved itinerary data.
- Users may see trip and activity image slots populated by one local default travel image until destination/activity image enrichment is implemented.
- Users may see v0-style controls such as favorites, duplicate trip, and overflow menus before those actions persist data.

## AI Generation Requirements

- The AI returns structured JSON only, never free text.
- The JSON includes itinerary title, destination, day summaries, activities, meal stops, place names, approximate addresses, coordinates when available, activity categories, short descriptions, and ordering metadata.
- Activity order should form a logical route for the day.
- Lunch and dinner stops should be placed logically between surrounding activities.
- Generated content should be suitable for card-based presentation.
- Invalid AI responses are rejected and not saved.
- The MVP uses Gemini 3.1 Flash Lite through Vercel AI Gateway.

## Place and Map Requirements

- Google Places is used for place search and place enrichment.
- MapLibre GL JS is used for interactive world map display.
- MapTiler provides the map styles and tiles.
- The map uses the existing Travelplanio interactive map implementation, including the current Leaflet fallback path when configured.
- The map uses a single polished MapTiler style that fits the fixed v0 visual design.
- The map has no user-facing style selector in the MVP.
- The map shows sequential numbered pins for itinerary activities with visual ordering.
- Map pin popups include day and stop context plus the activity title.
- The map shows a straight-line route following the same order as the visible pin numbers.
- Place data should store enough provider metadata to avoid re-querying for every page load.
- Missing coordinates can be resolved server-side through Google Places before saving when possible.
- Manual place search is not available before the first itinerary has been generated.

## Editing Constraints

- Only itinerary owners can edit saved itinerary content once editing behavior is enabled in the v0 detail layout.
- Non-owners can only view shared itineraries when public sharing is enabled.
- Shared itineraries are always read-only for non-owners.
- Drag-and-drop updates preserve each activity's day membership once reorder behavior is enabled unless a future feature explicitly allows cross-day moves.
- Activity ordering is stored as durable sort values, not inferred from render order.
- Map rendering derives visual pin order from itinerary day order and activity sort order.
- Placeholder-only controls must not call mutating server actions or write to Supabase until their behavior is implemented.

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
