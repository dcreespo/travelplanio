# Travelplanio Design Architecture

Travelplanio should feel like a focused travel planning workspace: calm, structured, readable, and fast to navigate. The interface should support repeated planning work without feeling like a marketing template.

## Product Feel

- Modern, minimal, and practical.
- Dark mode is the default; light mode must be equally polished.
- The app should feel like a travel operations tool with enough warmth from destination imagery, map textures, and route-oriented composition.
- Avoid decorative UI that does not help planning, scanning, editing, or navigation.

## Navigation

- Every primary route uses a consistent top header.
- Public routes show:
  - Travelplanio brand link.
  - Section anchors ordered by landing hierarchy when relevant.
  - Signed-out users see sign in, language switcher, theme switcher, and a primary planning CTA.
  - Signed-in users see a direct app/dashboard entry instead of sign in or start planning.
- Authenticated app routes show:
  - Travelplanio brand link.
  - Dashboard and new itinerary links as the primary product actions.
  - Language switcher, theme switcher, and logout action.
- The profile route is `/{locale}/app/profile`.
- Profile editing is secondary and should not be the primary navbar destination.
- Navigation should remain compact on mobile and avoid overflowing button text.
- Mobile navigation uses a full-screen hamburger menu instead of wrapping desktop links.
- The landing page includes a simple centered footer with brand copy and copyright.

## Layout

- Use full-width page shells with constrained inner content.
- Avoid page-level cards nested inside other cards.
- Cards are reserved for repeated items, forms, panels, modals, and framed workspace sections.
- Public pages use generous but not oversized spacing.
- App pages use denser spacing, clear hierarchy, and predictable action placement.
- Itinerary pages use a left planning panel and right sticky map on desktop; mobile keeps the existing list/map switch.

## Visual System

- Use Geist Sans for product UI text and Geist Mono for code-like text.
- Use a dark neutral base with blue/teal route accents and restrained warm highlights.
- Avoid one-note palettes dominated by only one hue.
- Border radius should generally stay at `8px` or less for buttons, inputs, cards, and panels.
- Use subtle borders, low-contrast surfaces, and shadows only where depth clarifies hierarchy.
- Marketing cards can use playful edge motion and moving border highlights on hover, but avoid generic glow-only effects.
- Text should never depend on viewport-scaled font sizes.
- Interactive elements must have clear hover, focus, disabled, and active states.

## Components

- Use `Button` for clear commands and icon buttons for compact tools.
- Use lucide icons where icons improve scanability.
- Use form labels, help text, and error messages close to the relevant control.
- Use badges for state such as public/private, read-only, or itinerary timing.
- Reusable shell components should live under `components/navigation/`.

## Page Patterns

- Landing page:
  - First viewport must identify Travelplanio immediately.
  - Primary CTA goes to signup; secondary CTA can go to the app/profile route.
  - The first screen should preview the actual itinerary/map experience with a concrete route-style itinerary.
- Auth pages:
  - Use the shared public header.
  - Keep forms centered in a split, useful layout rather than isolated full-screen cards.
- Dashboard:
  - Welcome area, primary create action, profile status, and recent itineraries should be visible without hunting.
  - Empty state should give a direct create action.
- New itinerary:
  - Focus on destination and dates.
  - Keep guidance concise and operational.
- Itinerary workspace:
  - Title, destination/date metadata, share controls, public link, and coordinate refresh actions should be grouped consistently.
  - Activity cards must be easy to scan before editing.
  - Read-only public itineraries should look polished, not like disabled owner pages.
  - Public sharing uses explicit Private/Public actions rather than a checkbox.

## Accessibility and Responsiveness

- Maintain visible focus states for keyboard users.
- Use semantic headings in page order.
- Keep controls reachable and labels explicit.
- Avoid text overlap on narrow screens.
- Mobile headers may wrap into two rows but should keep primary navigation usable.
- Spanish routes should use fully translated, polished UI copy rather than partial labels or mixed-language controls.

## Spec Alignment

The design must stay aligned with:

- `specs/travelplanio-product-scope.md`
- `specs/itinerary-planning.md`
- `specs/accounts-data-sharing.md`
- `specs/application-architecture.md`

Update this file when the visual language, navigation model, or page layout architecture changes.
