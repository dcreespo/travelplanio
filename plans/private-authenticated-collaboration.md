# Private Authenticated Collaboration Implementation Plan

## Summary

Implement private itinerary collaboration for existing Travelplanio users. Each itinerary keeps one owner, while invited editor collaborators can find the shared trip in their dashboard, open it from their own account, and use the same editing surfaces where editor access is allowed. Public read-only sharing remains separate and must not become editable.

This feature cuts across Supabase schema/RLS, itinerary loading, dashboard data, existing owner-only mutations, AI edit actions, and the v0 trip header share UI. The safest implementation is to introduce one shared itinerary access layer, migrate every mutating action onto that layer, and keep destructive/account-level controls owner-only.

## Current Codebase Findings

- Itinerary ownership is currently modeled by `itineraries.owner_id`, which references `profiles(id)`. Profile IDs are Supabase Auth user IDs.
- Dashboard loading in `app/app/page.tsx` currently selects all RLS-visible itineraries and maps them as owned trips. After collaboration, it must distinguish owned trips from collaborator trips.
- Owner trip pages at `app/app/itineraries/[id]/page.tsx` already pass `readonly={!isOwner}` to `V0ItineraryShell`. This should become role-aware instead of owner-only.
- Public itinerary pages at `app/itineraries/[id]/page.tsx` use the same view model and force `readonly`; this public behavior should remain read-only.
- `getItineraryViewModel` in `lib/itinerary/queries.ts` loads itinerary data through Supabase RLS and already includes `owner_id`.
- Most editing server actions live in `lib/itinerary/mutations.ts` and use a private `requireOwnedItinerary` helper. This must be replaced or supplemented with owner/editor access helpers.
- AI editing lives in `lib/itinerary/ai-edit-actions.ts` and has its own `requireOwnedContext` plus a no-op `assertCanUseAiEdit`. Collaboration must be added there too, with a clean future entitlement boundary.
- Existing public sharing is controlled by `itineraries.is_public` and `updateShareAction`; this must stay owner-only.
- Existing delete/favorite actions update/delete only when `owner_id = user.id`. Delete must stay owner-only. Favorite is currently stored on `itineraries`, so it is owner-level, not per-user; collaborators should not toggle it unless product changes the model.
- `profiles` currently stores `username` and `display_name`, but not email. Email lives in Supabase Auth. Searching by email therefore needs a limited server-side lookup/RPC, not broad client-visible profile access.
- Existing RLS policies allow owners and public viewers to read itineraries/days/activities/images/transfers, and allow owners to mutate. They must be extended for private collaborators without upgrading anonymous/public users.
- There is no shared dialog component dependency. The collaboration modal should reuse the custom modal/bottom-sheet patterns already present in `V0ItineraryShell` unless a new dependency is approved later.

## Product Decisions for This Implementation

- Add only one collaborator role: `editor`.
- Do not add pending invites. Invites succeed only for existing users.
- Do not send invite emails.
- Do not add public discovery, explore pages, anonymous editing, anyone-with-link editing, comments, real-time presence, ownership transfer, or billing management.
- Do not add collaborator management for editors in this first version.
- Do not implement `Leave trip` unless it falls out cleanly after owner invite/remove is complete; treat it as optional.
- Keep public read-only sharing separate from authenticated collaboration.
- Use owner entitlement or trip entitlement for premium/AI actions. Since billing is not implemented, add a server-side `assertCanUseCollaborativeAiAction` style boundary and do not fake billing logic.

## Proposed Architecture

- Add a collaboration data model:
  - `itinerary_collaborators` stores editor access rows for non-owner users.
  - The owner does not need a collaborator row.
  - Use `profiles(id)` references for consistency with the current schema, while recognizing those IDs are Auth user IDs.
- Add shared server access helpers:
  - `getAuthenticatedUser`
  - `getItineraryAccess(userId, itineraryId)`
  - `isItineraryOwner(userId, itineraryId)`
  - `isItineraryCollaborator(userId, itineraryId)`
  - `requireItineraryOwner(userId, itineraryId)`
  - `requireItineraryEditorAccess(userId, itineraryId)`
  - `assertCanUseCollaborativeAiAction({ userId, itineraryId, action })`
- Make access helpers return a role-aware result:
  - `role: "owner" | "editor" | "public_readonly" | null`
  - booleans such as `canView`, `canEditContent`, `canManageCollaborators`, `canDeleteTrip`, `canManagePublicSharing`, `canUseAiActions`
- Update query/view types so dashboard and itinerary shells know the current user's relationship to each trip.
- Keep UI hiding as a convenience only. Server actions and RLS remain the source of enforcement.
- Prefer one server action module for collaboration, for example `lib/itinerary/collaboration-actions.ts`.
- Add a feature component such as `components/itinerary/collaboration-dialog.tsx`, wired near the existing trip header Share button.
- Rename the authenticated owner header action to `Collaborate`, or keep the existing share popover and add a clearly separated `Collaborate on this trip` section. Public-link sharing remains owner-only.

## Data Model and Migration

- Add `itinerary_collaborators`:
  - `id uuid primary key default gen_random_uuid()`
  - `itinerary_id uuid not null references public.itineraries(id) on delete cascade`
  - `user_id uuid not null references public.profiles(id) on delete cascade`
  - `role text not null default 'editor'`
  - `invited_by uuid not null references public.profiles(id)`
  - `created_at timestamptz not null default now()`
  - `updated_at timestamptz not null default now()`
- Add constraints and indexes:
  - `unique(itinerary_id, user_id)`
  - `role in ('editor')`
  - indexes on `(user_id, created_at desc)`, `(itinerary_id)`, and `(itinerary_id, role)`
- Add the standard `set_updated_at` trigger.
- Prevent owner-as-collaborator at the action layer. If practical, add a database trigger that rejects rows where `user_id` equals the itinerary owner.
- Prevent duplicate collaborators through both the unique constraint and friendly server-action error handling.

## RLS and Database Security Plan

- Add stable SQL helper functions for policy reuse, such as:
  - `public.is_itinerary_owner(itinerary_id uuid)`
  - `public.is_itinerary_editor(itinerary_id uuid)`
  - `public.can_view_itinerary(itinerary_id uuid)`
- Update read policies for:
  - `itineraries`
  - `itinerary_days`
  - `activities`
  - `activity_place_images`
  - `activity_transfer_estimates`
  - `ai_edit_runs` where collaborator AI previews are allowed
- Update editor mutation policies for:
  - `itinerary_days`
  - `activities`
  - `activity_place_images`
  - `activity_transfer_estimates`
- Keep itinerary deletion owner-only.
- Keep collaborator table management owner-only:
  - owners can select collaborators for their itinerary
  - owners can insert/delete collaborator rows for their itinerary
  - collaborators can select their own collaborator rows so dashboards can identify shared trips
  - editors cannot insert/delete collaborator rows
- Be careful with `itineraries` updates:
  - owners can update all current owner-managed fields
  - editors need content updates such as title changes and AI metadata updates only where existing editor features require them
  - if RLS permits editor updates on `itineraries`, add a trigger to block editor changes to `owner_id`, `is_public`, `is_favorite`, `destination`, `start_date`, `end_date`, and other owner/account fields
- Do not expose service role keys to browser code.
- Avoid broad `profiles` read access. Use limited RPCs/server actions for user search and collaborator display.

## User Lookup and Invite Flow

- Add `searchUsersForCollaboration({ itineraryId, query })`.
  - Requires auth.
  - Requester must own the itinerary.
  - Minimum query length, for example 2 or 3 characters.
  - Limit results, for example 5 or 10.
  - Exclude current user.
  - Exclude users already collaborating on the itinerary.
  - Return only `user_id`, `display_name`, `username`, and a safe email field if supported.
- Because email is not in `profiles`, choose one of these implementation paths:
  - Preferred: add a SECURITY DEFINER RPC that searches `profiles.username` and exact or prefix-matched `auth.users.email`, returning limited results only to an owner managing a specific itinerary.
  - Simpler fallback: search by username only and document why email search is unavailable until a safe email lookup exists.
- If email is returned, return it only for invite-search results and current collaborator rows where the owner is managing collaborators. Do not expose a full user directory.
- Add `addItineraryCollaborator({ itineraryId, userId })`.
  - Requires auth.
  - Requester must own itinerary.
  - Target user must exist.
  - Target cannot be owner/requester.
  - Duplicate rows return a clear duplicate state.
  - Creates role `editor`.
- Add `removeItineraryCollaborator({ itineraryId, userId })`.
  - Requires auth.
  - Requester must own itinerary.
  - Cannot remove owner.
  - Deletes the collaborator row.
- Optional: add `leaveSharedItinerary({ itineraryId })`.
  - Requires auth.
  - Current user must be a collaborator.
  - Deletes only the caller's collaborator row.
  - Add only after owner invite/remove is stable.

## Dashboard Changes

- Update `app/app/page.tsx` to load both:
  - trips where `owner_id = user.id`
  - trips where the user has an `itinerary_collaborators` row
- Avoid relying on `is_public` to populate authenticated dashboards.
- Extend `TripCardView` with:
  - `accessRole: "owner" | "editor"`
  - `sharedLabel?: "Shared with you"`
  - `canDelete: boolean`
  - `canFavorite: boolean` or hide favorite for shared trips until per-user favorite state exists
- Show a subtle badge on collaborator trips: `Shared with you` or `Collaborator`.
- Hide or disable owner-only dashboard delete for collaborator trips.
- Keep the edit/open action available for editor collaborators.
- If `Leave trip` is not implemented, do not show a fake action.
- Confirm trip card image/day/activity aggregation still works for collaborator-visible itinerary IDs.

## Itinerary Page and Workspace Changes

- Update owner route access calculation in `app/app/itineraries/[id]/page.tsx`:
  - unauthenticated users redirect/login as today
  - owners render full owner controls
  - editors render editable content controls but not owner-only controls
  - authenticated users with no private access can still only read if public sharing allows it; otherwise `notFound`
- Keep public route `app/itineraries/[id]/page.tsx` readonly even if the visitor is authenticated.
- Extend `V0ItineraryShell` props with role/capabilities instead of one broad `readonly` flag, or add a companion `access` prop while preserving `readonly` for public/demo routes.
- Owner-only controls:
  - delete trip
  - public share visibility
  - collaborator invite/remove
  - billing/subscription/entitlement management
- Editor-allowed controls:
  - edit trip title if supported by the final policy
  - edit day title/summary/date
  - add/delete/reorder activities
  - add/delete days within limits
  - add POI to trip
  - use AI actions only after server-side entitlement check passes
- Public/demo/readonly controls remain hidden or inert.
- Keep the existing map, selected-day behavior, POI details, route line, and card sync paths unchanged except for access-driven control visibility.

## Server Action Refactor

- Move duplicated access/auth logic out of `lib/itinerary/mutations.ts` and `lib/itinerary/ai-edit-actions.ts`.
- Replace `requireOwnedItinerary` with:
  - `requireItineraryOwner` for public sharing, collaborator management, delete trip, and owner-only settings
  - `requireItineraryEditorAccess` for content edits
- Update these existing mutations to editor access where appropriate:
  - `updateItineraryTitleAction`
  - `updateDayAction`
  - `addDayAction`
  - `deleteDayAction`
  - `addActivityAction`
  - `deleteActivityAction`
  - `addPoiToTripAction`
  - `reorderActivitiesAction`
  - `refreshItineraryPlacesAction` if kept as an editor tool
  - `backfillItineraryPlacePhotosAction` only if it is content repair; otherwise keep owner-only
- Keep these owner-only:
  - `updateShareAction`
  - `deleteItineraryAction`
  - collaborator add/remove
  - any future billing/subscription actions
- Decide favorite behavior:
  - safest first version: keep favorite owner-only and hide it for shared trips
  - future version: add per-user itinerary favorites
- Update `lib/itinerary/ai-edit-actions.ts`:
  - replace `requireOwnedContext` with `requireEditorContext`
  - keep apply actions scoped to accessible itinerary/day/activity IDs
  - add entitlement hook using owner/trip pass context, not collaborator entitlement
  - store AI edit runs by collaborator user ID if they initiated the run, while checking itinerary editor access
- Ensure every action revalidates:
  - `/app`
  - `/app/itineraries/[id]`
  - `/itineraries/[id]`

## Collaboration UI Plan

- Add a `Collaborate` button near itinerary header actions for owners.
- Modal title: `Collaborate on this trip`.
- Modal content:
  - search input with placeholder `Search by email or username`
  - result list with existing users
  - `Invite` action for each result
  - current collaborators list
  - `Remove` action for owner
  - empty state: `No collaborators yet.`
- States:
  - loading while searching
  - no results: `No Travelplanio user found with that email or username.`
  - duplicate invite handled as a friendly message
  - unauthorized errors handled generically
  - success feedback after invite/remove
- Current collaborator list displays:
  - display name
  - username
  - email only if the safe lookup path returns it
  - role label `Editor`
  - remove button
- Keep mobile behavior usable with the existing bottom-sheet pattern.
- Keep public-link sharing copy separate, for example:
  - public sharing: `Anyone with the link can view`
  - private collaboration: `Editors can edit this trip from their account`

## Specs and Design Docs

- Update `specs/travelplanio-product-scope.md`:
  - add private authenticated collaboration to MVP scope
  - keep public discovery, anonymous editing, pending invites, comments, and presence out of scope
- Update `specs/accounts-data-sharing.md`:
  - collaborator table
  - owner/editor capabilities
  - invite existing users only
  - dashboard shared trips
  - RLS/access model
- Update `specs/itinerary-planning.md`:
  - collaborators can edit itinerary content where editor access permits
  - owner-only destructive/share/collaborator management controls
  - AI actions depend on owner/trip entitlement boundary
- Update `specs/application-architecture.md`:
  - collaboration action module
  - access helper module
  - user lookup strategy
  - RLS policy changes
- Update `specs/index.md` with collaboration/search/invite/editor/shared-dashboard keywords.
- Update `DESIGN.md` because itinerary header sharing/collaboration and dashboard shared-trip badges change.

## Implementation Sequence

## Phase 1: Specs, Access Model, and Migration Design

- [ ] Update the relevant specs and `DESIGN.md` before code changes.
- [ ] Add `itinerary_collaborators` migration with constraints, indexes, updated-at trigger, grants, and RLS.
- [ ] Add SQL helper functions for owner/editor/view checks and use them in policies.
- [ ] Decide and implement safe user lookup support: limited username-only search or limited username/email SECURITY DEFINER RPC.
- [ ] Add tests/manual SQL checks for owner cannot be inserted as collaborator and duplicate rows are blocked.

## Phase 2: Shared Access Helpers and Query Contracts

- [ ] Add shared TypeScript access helpers under `lib/itinerary/`.
- [ ] Update `getItineraryViewModel` or add a companion loader to include current-user access metadata.
- [ ] Update dashboard loading to fetch owned and collaborator trips with explicit access roles.
- [ ] Update `TripCardView` and dashboard card UI for shared badges and owner-only action visibility.
- [ ] Keep public itinerary route readonly and separate from authenticated collaboration access.

## Phase 3: Collaboration Server Actions

- [ ] Add `searchUsersForCollaboration`.
- [ ] Add `listItineraryCollaborators` if the modal needs a separate fetch/action boundary.
- [ ] Add `addItineraryCollaborator`.
- [ ] Add `removeItineraryCollaborator`.
- [ ] Add optional `leaveSharedItinerary` only if it is simple and safe.
- [ ] Normalize error responses for no user found, self-invite, duplicate collaborator, and unauthorized access.

## Phase 4: Existing Mutation and AI Access Refactor

- [ ] Replace owner-only checks with editor checks for itinerary content mutations.
- [ ] Keep delete trip, public share toggle, and collaborator management owner-only.
- [ ] Hide or block favorite for collaborator trips until per-user favorites exist.
- [ ] Update AI edit actions to allow editor collaborators only through a future entitlement boundary tied to owner/trip status.
- [ ] Ensure collaborator edits still validate place IDs, day/activity limits, and day/activity membership server-side.
- [ ] Ensure collaborator edits recompute transfer estimates and place image metadata as owner edits do.

## Phase 5: Itinerary Collaboration UI

- [ ] Add a collaboration modal/dialog using existing portal/bottom-sheet patterns.
- [ ] Wire owner header `Collaborate` control to the modal.
- [ ] Show search, results, invite, current collaborators, remove, empty, loading, success, and error states.
- [ ] Ensure collaborators do not see collaborator management or delete/share-owner controls.
- [ ] Ensure editor collaborators see only editor-allowed content controls.
- [ ] Verify mobile modal layout and focus behavior.

## Phase 6: Hardening, RLS Review, and Regression Pass

- [ ] Review all direct Supabase table grants and RLS policies for collaborator read/write behavior.
- [ ] Confirm public read-only users cannot mutate data through server actions or direct client calls.
- [ ] Confirm collaborator direct table access cannot change owner-only fields.
- [ ] Confirm dashboard, owner itinerary page, collaborator itinerary page, public itinerary page, and demo page all render the right controls.
- [ ] Confirm map/day switching/card behavior is unchanged after shared edits.
- [ ] Run lint and build.

## Risks and Open Questions

- Email search needs care because email is not stored in `profiles`. A limited RPC can support it, but username-only search is simpler and more private.
- `itineraries.is_favorite` is currently itinerary-level. Collaborator favorites should be hidden or deferred unless a per-user favorite table is added.
- Allowing collaborators to update `itineraries` for title/AI metadata can accidentally allow owner-only field changes unless blocked by triggers or a narrower mutation path.
- RLS policies will become more complex. SQL helper functions should be used to avoid copy/paste drift across itinerary, day, activity, image, transfer, and AI tables.
- AI edit previews are currently tied to the initiating user. Collaborator AI runs should remain user-scoped but authorized through editor access and owner/trip entitlement.
- Sequential Supabase mutations are not fully transactional. Existing behavior already accepts this, but collaboration increases the importance of reliable revalidation and clear errors.
- No real-time conflict resolution is planned. Document last-write-wins behavior and require refresh/navigation to see other users' changes.
- Public sharing and private collaboration both use the idea of "share"; copy must clearly distinguish public read-only links from private editors.

## Verification Checklist

- [ ] Run `pnpm lint`.
- [ ] Run `pnpm build`.
- [ ] User A can invite existing User B by the chosen supported lookup method.
- [ ] User A cannot invite themselves.
- [ ] User A cannot create duplicate collaborator entries.
- [ ] User A can remove User B.
- [ ] User B sees the trip in the dashboard with `Shared with you` or `Collaborator` label.
- [ ] User B can open the shared itinerary from their account.
- [ ] User B can edit allowed itinerary content.
- [ ] User B cannot delete the trip.
- [ ] User B cannot manage collaborators.
- [ ] User B cannot toggle public sharing.
- [ ] User B cannot change owner/account/billing fields.
- [ ] Invite to a non-existing user shows `No Travelplanio user found with that email or username.`
- [ ] Non-authenticated users cannot access private collaborative trips.
- [ ] Public read-only sharing remains read-only and separate.
- [ ] Owner-owned dashboard trip behavior still works.
- [ ] Owner itinerary edit, favorite, share, and delete behavior still works.
- [ ] Collaborator edits update transfer estimates and map/card state after refresh.
- [ ] Existing day tabs, map pins, POI card, route line, selected card sync, and mobile plan/map switching still work.
- [ ] RLS prevents non-collaborators from reading private trips.
- [ ] RLS or database triggers prevent collaborators from mutating owner-only fields.
- [ ] AI actions check editor access and call the future entitlement boundary.
- [ ] Collaboration modal is usable on mobile.

## Manual Verification Script

- [ ] Create or open an itinerary as User A.
- [ ] Search for User B by username or email, depending on the implemented lookup path.
- [ ] Invite User B.
- [ ] Confirm User B sees the trip in dashboard as shared.
- [ ] Confirm User B opens the itinerary.
- [ ] Confirm User B can edit allowed content.
- [ ] Confirm User B cannot delete the trip.
- [ ] Confirm User B cannot manage collaborators.
- [ ] Confirm User A can remove User B.
- [ ] Confirm User B loses access after removal.
- [ ] Confirm duplicate invite is handled.
- [ ] Confirm invite to non-existing user shows the clear no-user message.
- [ ] Confirm public read-only behavior remains read-only if public sharing is enabled.
- [ ] Confirm mobile collaboration modal layout, scrolling, and actions are usable.
