# Travelplanio Design Architecture

Travelplanio should now follow the v0 redesign as the primary UI direction: visual, image-led, fast to scan, and focused on turning AI-generated itinerary data into a polished trip planning product.

## Product Feel

- Modern, expressive, and travel-oriented.
- The first version is English-only.
- The v0 visual design is the fixed product theme; there is no language switcher and no dark/light mode switcher.
- The landing page can stay mostly static and conversion-focused.
- Authenticated app pages must connect the v0 UI to real Supabase and itinerary data where the product already has working behavior.
- Placeholder v0 interactions may remain temporarily, even when they do not persist.

## Navigation

- Primary routes are English-only and not locale-prefixed.
- Locale-prefixed `/en/*` and `/es/*` paths are not part of the first version.
- Public signed-out navigation shows the Travelplanio brand, landing anchors, login, and get-started actions.
- Public signed-out get-started actions link to the public `/new` creation form instead of opening auth immediately.
- Public signed-in navigation hides login and get-started actions.
- Public signed-in navigation shows a settings gear and a user icon.
- Authenticated app navigation also shows a settings gear and a user icon.
- The user icon opens a menu whose first item is Dashboard and second item is View Profile.
- The user menu does not include Settings because settings are represented by the gear icon.
- Mobile navigation should keep the v0 layout language while preserving access to dashboard, create trip, profile, and sign out.

## Layout

- Use the v0 landing layout and content hierarchy as the replacement public experience.
- Use the v0 dashboard layout for saved trips, search, create-trip entry, and visual trip cards.
- Use compact matched dashboard cards for saved trips and the create-new-trip entry so grid rows avoid excess empty space.
- Use the v0 itinerary layout for trip detail pages while preserving Travelplanio's existing editable itinerary behavior.
- Itinerary pages keep the real interactive map implementation instead of the v0 static map mock.
- Desktop itinerary pages should keep a clear planning panel and map area.
- Mobile itinerary pages should remain usable without overlapping controls, images, cards, or map content.

## Visual System

- Use the v0 color palette, spacing rhythm, card styling, icon language, and motion patterns as the baseline.
- Use local default travel imagery anywhere the v0 UI expects trip or activity images and real dynamic imagery is not available yet.
- Avoid remote placeholder image dependencies in production UI unless a real image provider has been intentionally added.
- Keep focus states visible and controls reachable by keyboard.
- Use lucide icons for navigation, trip actions, settings, user menu, and compact controls.
- Keep text sizing stable across viewport sizes and prevent label overflow on mobile.

## Components

- Reuse existing shadcn/ui primitives where they already match the v0 UI.
- Import or adapt v0 components only after checking they do not break existing auth, persistence, routing, or map behavior.
- Preserve existing server actions and data-loading boundaries for login, signup, profile, itinerary generation, editing, sharing, and logout.
- Replace static v0 trip arrays with real itinerary data from Supabase.
- Use shared Google Places destination autocomplete in create-trip forms while preserving free-text entry.
- Require users to select a Google Places destination suggestion before generation; typed text alone is treated as incomplete input.
- Use a custom Travelplanio-styled calendar picker instead of native date inputs.
- Use a shared default travel image component or constant for trip and activity image slots.
- Keep placeholder controls for duplicate trip, settings, subscription, notifications, and explore as mock UI until their behavior is implemented.
- Dashboard favorite and delete controls are real persisted actions.
- Placeholder controls must not write to Supabase or call mutating server actions.

## Page Patterns

- Landing page:
  - Use the v0 landing sections and static content.
  - Signed-out planning calls to action link to `/new` so visitors can enter destination and dates before authenticating.
  - Login opens a simple auth modal without leaving the landing page.
  - Signed-in users see settings and user controls instead of login and get started.
- Auth pages:
  - Keep real Supabase auth flows.
  - Use a simple modal for public login and signup.
  - Keep `/login` and `/signup` as plain fallback dialogs for protected redirects and direct visits.
- Dashboard:
  - Show saved itineraries as v0-style trip cards.
  - Use real saved itinerary data.
  - Keep trip cards and the create-new-trip card compact and equal in height.
  - Show the local default travel image for every trip until dynamic trip imagery exists.
  - Persist favorite state from the trip card with immediate optimistic feedback.
  - Delete removes the owned itinerary after confirmation and optimistically removes the card while persistence completes.
  - Keep v0 mock interactions for duplicate, edit, share, and unsupported overflow actions until persistence is added.
- New itinerary:
  - Use the v0 create-trip form style.
  - Show Google Places destination suggestions while users type, close the dropdown after selection, and require a selected suggestion before generation.
  - Use custom dark calendar popovers for optional start and end dates on desktop, and bottom-sheet date pickers on mobile.
  - Show a full-screen airplane-themed generation overlay while authenticated itinerary generation is running.
  - Signed-out visitors can use the public `/new` version of the form.
  - Signed-out form submission opens the signup modal and carries pending destination/date data into auth.
  - Successful signup or signin after a pending public form submission starts itinerary generation.
  - Keep the existing destination and optional date behavior.
  - Keep existing AI generation and save flow.
- Itinerary workspace:
  - Prefer the v0 trip detail layout.
  - Keep existing sharing and read-only public behavior.
  - Keep edit, reorder, add, and delete controls as v0-style placeholder UI until those behaviors are rebuilt into the new detail layout.
  - Persist owner favorite and delete trip actions from the header controls.
  - Use the current Travelplanio map implementation with MapLibre, MapTiler, ordered pins, route line, popups, and the existing fallback provider behavior.
  - Use default travel imagery for activity image slots until a real provider is introduced.

## Accessibility and Responsiveness

- Maintain semantic heading order.
- Keep keyboard focus states visible.
- Avoid text overlap on narrow screens.
- Ensure image overlays preserve readable contrast.
- Ensure map containers have stable dimensions before initialization.
- Verify landing, dashboard, create trip, and itinerary pages at mobile and desktop widths.

## Spec Alignment

The design must stay aligned with:

- `specs/travelplanio-product-scope.md`
- `specs/itinerary-planning.md`
- `specs/accounts-data-sharing.md`
- `specs/application-architecture.md`

Update this file when the visual language, navigation model, route model, or page layout architecture changes.
