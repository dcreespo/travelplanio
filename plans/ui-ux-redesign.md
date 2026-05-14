# UI/UX Redesign Implementation Plan

## Summary

Rework Travelplanio's user interface into a cleaner, more cohesive product experience. The redesign will introduce a common navigation/header system, improve landing-page conversion paths, modernize auth and app pages, refine itinerary workspace ergonomics, and document design architecture in `DESIGN.md`.

## Phase 1: Design System and Navigation

- [x] Add `DESIGN.md` with product design principles, layout rules, navigation patterns, component conventions, and visual language.
- [x] Define shared UI shell components for public and authenticated pages, including a consistent brand mark, navbar, language switcher, theme switcher, and profile/app entry points.
- [x] Refresh global styles and reusable primitives so colors, spacing, borders, focus states, and page backgrounds feel cohesive across dark and light themes.

## Phase 2: Public and Auth Experience

- [x] Redesign the landing page with stronger first-viewport product framing, clearer calls to action, and visible paths to app/profile/login.
- [x] Redesign login and signup pages around the shared public shell with a cleaner form layout and better account navigation.
- [x] Ensure locale and theme controls remain visible and usable on public routes.

## Phase 3: App Dashboard and Creation Flow

- [x] Redesign the authenticated app layout with a common header/navbar, clear dashboard navigation, and logout/profile affordances.
- [x] Refresh the dashboard with clearer saved-itinerary hierarchy, empty states, and a prominent create-itinerary action.
- [x] Improve the new-itinerary generation page with a focused planning form and contextual guidance that does not feel like marketing copy.

## Phase 4: Itinerary Workspace Polish

- [x] Improve itinerary page chrome with stronger title/share/action hierarchy.
- [x] Refine itinerary panels, activity cards, mobile map/list switching, and read-only public presentation for easier scanning.
- [x] Preserve existing server actions, ownership rules, route behavior, and MapLibre/MapTiler requirements.

## Verification

- [x] Lint passes.
- [x] Build passes.
- [x] Landing page exposes clear sign-up, login, and app/profile navigation.
- [x] Authenticated pages share a consistent header and primary app navigation.
- [x] Desktop layouts avoid overlap and remain usable in browser checks.
- [x] `DESIGN.md` accurately documents the intended design architecture.
