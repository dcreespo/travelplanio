# Travelplanio Design Architecture

Travelplanio should now follow the v0 redesign as the primary UI direction: visual, image-led, fast to scan, and focused on turning AI-generated itinerary data into a polished trip planning product.

## Product Feel

- Modern, expressive, and travel-oriented.
- The first version is English-only.
- The v0 visual design is the fixed product theme; there is no language switcher and no dark/light mode switcher.
- The landing page can stay mostly static and conversion-focused.
- Authenticated app pages must connect the v0 UI to real Supabase and itinerary data where the product already has working behavior.
- Placeholder v0 interactions may remain temporarily only when they are visibly disabled or clearly non-mutating.

## Navigation

- Primary routes are English-only and not locale-prefixed.
- Locale-prefixed `/en/*` and `/es/*` paths are not part of the first version.
- Public signed-out navigation shows the Travelplanio brand, landing anchors, login, and get-started actions.
- Public signed-out get-started actions link to the public `/new` creation form instead of opening auth immediately.
- Public signed-in navigation hides login and get-started actions.
- Public signed-in navigation shows a standalone Dashboard button and a user avatar menu.
- Authenticated app navigation shows the user avatar menu without a global settings gear.
- The avatar menu is the single account menu and includes user identity, Dashboard, Account settings, Subscription, Help Center, and Sign out.
- Account settings is a real authenticated page at `/app/settings`; profile editing is the Profile section inside that page.
- Trip-specific actions such as favorite, collaborate, edit, and delete stay near itinerary headers instead of moving into the avatar menu.
- Trip-specific collaboration controls stay near itinerary headers and are visible only to owners.
- Mobile navigation should keep the v0 layout language while preserving access to dashboard, create trip, profile, and sign out.

## Layout

- Use the v0 landing layout and content hierarchy as the replacement public experience.
- Use the v0 dashboard layout for saved trips, search, create-trip entry, and visual trip cards.
- Use compact matched dashboard cards for saved trips and the create-new-trip entry so grid rows avoid excess empty space.
- Use a premium two-panel itinerary workspace for trip detail pages while preserving Travelplanio's existing persistence, sharing, and map behavior.
- Itinerary pages keep the real interactive map implementation instead of the v0 static map mock.
- Desktop itinerary pages should use a full-width workspace with a 460-520px planning panel and a supporting map that fills the remaining space.
- Mobile itinerary pages should remain usable without overlapping controls, images, cards, or map content.

## Visual System

- Use the v0 color palette, spacing rhythm, card styling, icon language, and motion patterns as the baseline.
- Use Google Places photos for mapped trip and activity imagery when available, preserving attribution, with local default travel imagery as the fallback.
- Use a dark branded skeleton shimmer while place and trip images load, then fade the real image in smoothly.
- Avoid remote placeholder image dependencies in production UI unless a real image provider has been intentionally added.
- Keep focus states visible and controls reachable by keyboard.
- Use lucide icons for navigation, trip actions, settings, user menu, and compact controls.
- Keep text sizing stable across viewport sizes and prevent label overflow on mobile.

## Components

- Reuse existing shadcn/ui primitives where they already match the v0 UI.
- Import or adapt v0 components only after checking they do not break existing auth, persistence, routing, or map behavior.
- Preserve existing server actions and data-loading boundaries for login, signup, profile, itinerary generation, editing, sharing, and logout.
- Replace static v0 trip arrays with real itinerary data from Supabase.
- Use shared Google Places destination autocomplete in create-trip forms and require a selected suggestion before generation.
- Require users to select a Google Places destination suggestion before generation; typed text alone is treated as incomplete input.
- Use a custom Travelplanio-styled calendar picker instead of native date inputs.
- Use shared place image helpers for Google Places photos and a shared default travel image component or constant for fallback trip and activity image slots.
- Keep placeholder controls for duplicate trip, subscription, and notifications as mock UI until their behavior is implemented. Do not show an authenticated Explore tab until that area has a real product purpose.
- Dashboard favorite and delete controls are real persisted actions.
- Dashboard shared trips are visually labeled and hide owner-only destructive actions.
- Placeholder controls must not write to Supabase or call mutating server actions.

## Page Patterns

- Landing page:
  - Use the v0 landing sections and static content.
  - Signed-out planning calls to action link to `/new` so visitors can enter destination and dates before authenticating.
  - Login opens a simple auth modal without leaving the landing page.
  - Signed-in users see a Dashboard button and avatar account menu instead of login and get started.
  - Pricing shows three plans: Free ($0), Trip Pass ($4.99 one-time per trip), and Pro ($39.99/year with a $4.99/month option). Trip Pass is the primary highlighted offer. Paid CTAs start Stripe-hosted Checkout from server-side actions, and account billing management opens the Stripe-hosted Customer Portal.
- Auth pages:
  - Keep real Supabase auth flows.
  - Use a simple modal for public login and signup.
  - Keep `/login` and `/signup` as plain fallback dialogs for protected redirects and direct visits.
- Dashboard:
  - Show saved itineraries as v0-style trip cards.
  - Use real saved itinerary data.
  - Keep trip cards and the create-new-trip card compact and equal in height.
  - Show a Google Places photo as the trip hero when an activity photo is available, falling back to the local default travel image.
- Persist favorite state from the trip card with immediate optimistic feedback.
- Delete removes the owned itinerary after confirmation and optimistically removes the card while persistence completes.
- Trips shared with the signed-in user appear in the same dashboard grid with a subtle `Shared with you` badge.
- Shared collaborator trips do not expose owner-only dashboard delete or favorite controls unless a per-user favorite model is added later.
  - Keep v0 mock interactions for duplicate and unsupported overflow actions until persistence is added.
  - Do not show the old Explore tab in the authenticated dashboard shell.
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
  - Use a planning-first, full-width two-panel desktop layout with itinerary content on the left and the supporting map on the right.
- Keep existing sharing and read-only public behavior.
- The primary trip header sharing surface is a private collaboration modal centered on the screen with a blurred backdrop.
- The collaboration modal focuses on searching existing users, inviting editors, and managing collaborator roles; it does not mix public/private link controls into the main collaboration flow.
  - Keep the trip header compact with trip-level Days, Stops, and Approx total time stats.
  - Approx total time is derived from activity durations plus the same coordinate-based walking estimates shown between stop cards.
  - Use informative day tabs with a clear active cyan state and secondary metadata such as weekday, flexible dates, stop count, or empty state.
  - Use compact timeline-style stop cards for the selected day, with only the selected card expanding for richer detail or imagery.
  - Show approximate walking time between consecutive stops when both stops have coordinates, using a simple local calculation rather than a routing provider.
  - Scope map pins, route line, popups, and bounds to the selected day.
  - Keep numbered map pins readable and make the selected pin larger with a clear ring/glow.
  - Use dark readable map popups or overlays instead of default low-contrast popup styling.
  - Sync selected activity cards and map pins in both directions.
  - Provide view mode by default and an owner-only edit mode with persisted trip, day, activity, add, delete, and reorder controls.
  - Keep edit mode visually obvious with a top-level amber editing banner above both the itinerary panel and map without covering either surface, and reflect add, delete, reorder, title, day, and activity edits optimistically while persistence completes.
- Hide owner edit controls from public read-only pages.
- Hide owner-only delete, public sharing, and collaborator management controls from collaborator and public read-only pages.
- Show editor controls to collaborators only where the server permits collaborator edits.
  - Persist owner favorite and delete trip actions from the header controls.
  - Use the current Travelplanio map implementation with MapLibre, MapTiler, ordered pins, route line, popups, and the existing fallback provider behavior.
  - Use Google Places photos for mapped activity image slots when available, and use default travel imagery when no provider photo exists.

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
