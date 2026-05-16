# Unified Account Navigation Implementation Plan

## Summary

Replace the current overlapping settings gear plus avatar menu model with a single authenticated account menu and a real account settings page. The canonical settings route will be `/app/settings`; `/app/profile` should redirect to it or render the same canonical experience if a redirect is awkward. Public signed-in navigation should show a standalone Dashboard button plus the avatar menu, while trip-specific actions remain near itinerary headers.

## Phase 1: Audit and Route Model

- [ ] Inventory all current settings/profile/menu entry points in `components/navigation/account-controls.tsx`, `components/navigation/public-header-client.tsx`, `components/app/v0-app-shell.tsx`, itinerary header controls, `/app/profile`, and auth dictionaries.
- [ ] Choose `/app/settings` as the canonical authenticated account settings route and define how `/app/profile` will behave, preferring a redirect to `/app/settings`.
- [ ] Identify profile update dependencies in `components/auth/profile-form.tsx` and `lib/auth/actions.ts` so existing Supabase-backed username/display-name persistence is preserved.
- [ ] Identify any settings modal/drawer code that becomes dead UI after removing the navbar gear, especially `SettingsPanel` in the dashboard shell.

## Phase 2: Shared Account Menu and Navigation Cleanup

- [ ] Update the shared avatar/account menu so it shows identity at the top using display name first, then username/email when available.
- [ ] Replace “View Profile” with “Account settings” and route it to `/app/settings`.
- [ ] Add account menu groups: Dashboard, Account settings, Subscription; Help Center; visually separated destructive Sign out.
- [ ] Omit or disable Dashboard in the avatar menu when already on the dashboard, depending on the cleanest local implementation.
- [ ] Remove the standalone settings gear from the public signed-in navbar and dashboard/app navbar.
- [ ] Keep signed-out landing navigation as Brand, Features, How it works, Pricing, Login, Get started.
- [ ] Keep signed-in landing navigation as Brand, Features, How it works, Pricing, standalone Dashboard button, Avatar menu.
- [ ] Preserve existing Login/Get started behavior, including the auth modal and public `/new` itinerary creation flow.
- [ ] Ensure mobile navigation exposes the same signed-in and signed-out destinations without introducing duplicate settings entry points.

## Phase 3: Account Settings Page

- [ ] Create `app/app/settings/page.tsx` as an authenticated page that blocks or redirects unauthenticated users consistently with existing protected routes.
- [ ] Build the page in the current dark premium Travelplanio app style with a Dashboard back link and the visible page title “Account settings”.
- [ ] Add section tabs or section navigation for Profile, Security, Subscription, and Notifications.
- [ ] Move or reuse the existing profile form as the real Profile section, preserving username, display name, email display, member-since display, validation, error handling, and Supabase persistence.
- [ ] Mark Security, Subscription, and Notifications as coming soon unless existing persisted behavior is available.
- [ ] Keep placeholders clearly non-mutating and avoid fake billing, notification, or security saves.
- [ ] Update `lib/auth/actions.ts` revalidation paths so profile saves refresh `/app/settings` and any still-supported `/app/profile` route as needed.
- [ ] Implement `/app/profile` as a redirect to `/app/settings`, or render the same Account settings page if a redirect conflicts with current routing.

## Phase 4: App Shell and Itinerary Integration

- [ ] Ensure the dashboard uses authenticated app navigation with the avatar menu and no global settings gear.
- [ ] Keep dashboard-specific controls such as search, create new trip, favorite, delete, and overflow actions in the dashboard surface where they belong.
- [ ] Ensure itinerary pages keep favorite, share, edit, and delete as trip-specific actions near the itinerary header.
- [ ] Add or preserve an avatar/account menu on itinerary pages only for account/user actions, not trip actions.
- [ ] Verify public read-only itinerary pages do not expose owner-only or account-only controls incorrectly.
- [ ] Remove active UI paths that open the old settings drawer/modal; leave unused code only if removal is risky and no trigger remains.

## Phase 5: Specs and Design Documentation

- [ ] Update `DESIGN.md` to document the final navigation model: no global settings gear, avatar as the single account menu, signed-in landing Dashboard button, account settings as a real page, profile as a settings section, and itinerary actions near the trip header.
- [ ] Update `specs/accounts-data-sharing.md` to replace the old “View Profile plus settings gear” behavior with the new avatar/account-settings model.
- [ ] Update `specs/application-architecture.md` to document `/app/settings`, the `/app/profile` redirect/compatibility behavior, and the revised `UserMenu`/navigation responsibilities.
- [ ] Update `specs/index.md` keywords and source paths if `/app/settings` becomes canonical or the old profile/settings gear wording changes.

## Verification

- [ ] Run `pnpm lint`.
- [ ] Run `pnpm build`.
- [ ] Visit the landing page signed out and confirm Brand, Features, How it works, Pricing, Login, and Get started are visible.
- [ ] Visit the landing page signed in and confirm Dashboard plus avatar are visible, with no settings gear.
- [ ] Open the avatar menu on landing and confirm identity, Dashboard, Account settings, Subscription, Help Center, and Sign out are grouped correctly.
- [ ] Click Dashboard from signed-in landing and confirm it reaches `/app`.
- [ ] Open the avatar menu on the dashboard and confirm no duplicate global settings gear appears.
- [ ] Open Account settings from the avatar menu and confirm `/app/settings` loads.
- [ ] Edit and save profile details and confirm persistence works.
- [ ] Visit `/app/profile` and confirm it redirects to `/app/settings` or shows the canonical Account settings experience.
- [ ] Open an owned itinerary page and confirm favorite/share/edit/delete remain near the itinerary header and not inside the avatar menu.
- [ ] Open a public read-only itinerary and confirm owner-only actions and authenticated-only controls are not exposed incorrectly.
- [ ] Confirm Sign out still works from the avatar menu.
- [ ] Confirm unauthenticated access to `/app/settings` is blocked or redirected using the existing auth behavior.
- [ ] Check mobile landing, dashboard, itinerary, and account settings navigation for usable layout and visible focus states.
