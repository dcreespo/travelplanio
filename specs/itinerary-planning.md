# Itinerary Planning

Travelplanio lets authenticated users generate, save, edit, reorder, map, and share day-by-day itineraries for a single destination.

## User Capabilities

- Users can enter a destination and optional start and end dates.
- Users receive a day-by-day itinerary for one destination.
- Users without dates receive a one-day itinerary by default.
- Users with dates receive one itinerary day per calendar day in the selected range.
- Each generated day includes two morning activities, one lunch place, two afternoon activities, and one dinner place.
- Users can save generated itineraries to their account.
- Users can edit activity title, notes, time period, place details, and ordering.
- Users can delete activities from a day.
- Users can add new activities to an existing day.
- Users can reorder activities by drag and drop within a day.
- Users can view activities grouped by day.
- Users can view activity locations and itinerary order on a map.
- Users see simple sequential map pin numbers, while day and stop context remains available in map popups and itinerary cards.
- Mobile users can switch between itinerary view and map view.
- Desktop users can see the itinerary panel and map at the same time.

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
- The map uses MapTiler `basic-v2` in light mode and `dataviz-dark` in dark mode.
- The map has no user-facing style selector in the MVP.
- The map shows sequential numbered pins for itinerary activities with visual ordering.
- Map pin popups include day and stop context plus the activity title.
- The map shows a straight-line route following the same order as the visible pin numbers.
- Place data should store enough provider metadata to avoid re-querying for every page load.
- Missing coordinates can be resolved server-side through Google Places before saving when possible.
- Manual place search is not available before the first itinerary has been generated.

## Editing Constraints

- Only itinerary owners can edit saved itinerary content.
- Non-owners can only view shared itineraries when public sharing is enabled.
- Shared itineraries are always read-only for non-owners.
- Drag-and-drop updates preserve each activity's day membership unless a future feature explicitly allows cross-day moves.
- Activity ordering is stored as durable sort values, not inferred from render order.
- Map rendering derives visual pin order from itinerary day order and activity sort order.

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

- Planned: `app/[locale]/itineraries/`
- Planned: `app/api/itineraries/`
- Planned: `components/itinerary/`
- Planned: `lib/ai/`
- Planned: `lib/places/`
