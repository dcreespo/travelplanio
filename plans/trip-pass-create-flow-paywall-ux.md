# Trip Pass Create Flow and Paywall UX Implementation Plan

## Summary

Fix the authenticated create-route confusion, add a manual blank-itinerary fallback when AI generation is blocked, close the auth modal correctly on password recovery navigation, and complete the Trip Pass purchase journey.

Current findings from the repo:

- `app/new/page.tsx` redirects signed-in users to `/app/new` without preserving query params such as `intent=trip-pass`.
- `app/app/new/page.tsx` renders `V0AppShell` with `trips={[]}` and `initialTab="create"`, while the same shell still contains the `My Trips` tab. This can make `/app/new` look like an empty dashboard if tab state changes.
- `components/app/v0-app-shell.tsx` manages dashboard and create tabs locally instead of deriving navigation from the route.
- `components/auth/auth-form.tsx` links to `/forgot-password`, but `components/auth/auth-modal.tsx` has no route-change close behavior, so the modal can remain over the recovery page.
- `lib/itinerary/actions.ts` only creates AI-generated itineraries. If `canGenerateAiTrip` fails, no blank itinerary can be created for manual editing.
- `lib/billing/actions.ts` only supports Trip Pass checkout for an existing `itineraryId`.
- `app/api/stripe/webhook/route.ts` only activates Trip Pass rows with an existing `itinerary_id`.
- `supabase/migrations/20260521000100_add_billing_entitlements.sql` currently makes `trip_passes.itinerary_id` non-null and only allows `active`, `refunded`, and `revoked` statuses.
- Landing pricing already routes Trip Pass to `/new?intent=trip-pass`, but the downstream payment-first flow is not implemented.

The implementation should preserve existing Pro checkout, Stripe Customer Portal, collaboration, AI editing, dashboard, itinerary editor, public/demo behavior, and server-side billing enforcement. Use `pnpm` only.

## Phase 1: Route, Auth, and Create Flow Foundations

- [ ] Split route intent from local tabs so `/app` always represents the saved trips dashboard and `/app/new` always represents the creation form.
- [ ] Update dashboard navigation in `V0AppShell` so `My Trips` links to `/app` and `Create` links to `/app/new` instead of only calling `setActiveTab`.
- [ ] Ensure the create-new-trip card on `/app` navigates to `/app/new` when the user can create more trips.
- [ ] Ensure `/app/new` does not show an empty `My Trips` dashboard state even if the user clicks the `My Trips` nav item.
- [ ] Preserve `intent=trip-pass`, `checkout`, and any safe creation query params when `app/new/page.tsx` redirects signed-in users from `/new` to `/app/new`.
- [ ] Decide whether signed-out `/new?intent=trip-pass` uses the public create shell plus auth modal or a dedicated payment-first panel; keep the decision consistent between `/new` and `/app/new`.
- [ ] Add route-change cleanup to the auth modal so navigating to `/forgot-password` closes or unmounts the sign-in modal.
- [ ] Keep the direct `/forgot-password` page usable as a standalone page, with no auth modal overlay.
- [ ] Add a blank/manual itinerary creation path that validates destination and dates, creates the itinerary and empty day rows, and redirects to the normal itinerary editor.
- [ ] Make blank itinerary creation use the same destination validation, date parsing, max trip/day limits, ownership checks, and 12 activities/day constants as AI generation.
- [ ] Do not record `ai_trip_generation` usage when a blank itinerary is created without an AI call.
- [ ] Add UI handling for AI generation limit failures on `/app/new`: show a clear option to create a blank itinerary instead of ending at an error only.
- [ ] Keep Free blank itinerary creation under Free limits unless a pending Trip Pass or Pro entitlement applies.

## Phase 2: Pending Trip Pass Backend and Stripe Flow

- [ ] Add a Supabase migration that adapts `trip_passes` for pending purchases: make `itinerary_id` nullable, add `pending` to allowed statuses, add `purchase_source`, add `activated_at`, and keep `purchased_at`.
- [ ] Replace the current `unique(user_id, itinerary_id)` constraint with a partial unique index for non-null `itinerary_id` so active itinerary unlocks remain unique.
- [ ] Add a partial uniqueness guard for one pending Trip Pass per user, or implement server-side duplicate pending-pass blocking with a clear user message.
- [ ] Update RLS, grants, and service-role access for nullable pending Trip Pass rows.
- [ ] Add server-side helpers for pending passes, such as `getPendingTripPass(userId)`, `hasPendingTripPass(userId)`, `attachPendingTripPassToItinerary(userId, itineraryId)`, and `canStartPendingTripPassCheckout(userId)`.
- [ ] Extend entitlement helpers so pending Trip Passes do not unlock existing itineraries and only affect the explicit Trip Pass new-itinerary flow.
- [ ] Add a new server action or route for pending Trip Pass checkout, for example `startPendingTripPassCheckoutAction`.
- [ ] Make pending Trip Pass checkout require authentication and lazily create or reuse the Stripe Customer.
- [ ] Create pending Trip Pass Checkout Sessions with `mode="payment"`, `STRIPE_PRICE_TRIP_PASS`, and metadata `type=trip_pass`, `source=new_trip`, and `user_id`.
- [ ] Set pending Trip Pass checkout success URL to `/app/new?intent=trip-pass&checkout=success` or an equivalent authenticated route.
- [ ] Set pending Trip Pass checkout cancel URL to `/app/new?intent=trip-pass&checkout=cancelled` or the safest pricing/new-trip route.
- [ ] Update existing-itinerary Trip Pass checkout metadata to include `source=existing_itinerary` alongside `type=trip_pass`, `user_id`, and `itinerary_id`.
- [ ] Keep existing-itinerary checkout ownership checks and duplicate active Trip Pass protection.
- [ ] If the user has active Pro, return to the itinerary with a sensible non-payment state instead of creating Trip Pass checkout.
- [ ] Update webhook handling for `checkout.session.completed` with `source=new_trip`: verify `payment_status === "paid"`, then create or upsert a `pending` Trip Pass with no `itinerary_id`.
- [ ] Update webhook handling for `checkout.session.completed` with `source=existing_itinerary`: verify payment, verify ownership, then create or upsert an `active` Trip Pass attached to the itinerary.
- [ ] Keep Pro checkout and subscription webhook behavior unchanged except for shared helpers needed by the new flow.
- [ ] Make webhook writes idempotent by using stable conflict targets such as `stripe_checkout_session_id` and the active partial uniqueness constraints.
- [ ] Store Stripe Customer mapping in `user_billing` when Trip Pass checkout completes and a customer ID is present.
- [ ] Document the treatment of abandoned, failed, duplicate, refunded, and deleted-itinerary cases in the migration or implementation notes.

## Phase 3: Consuming Pending Trip Passes and Enforcing Limits

- [ ] Update the authenticated itinerary creation action to accept an explicit creation intent, such as `intent=trip-pass` or a hidden form field.
- [ ] When `intent=trip-pass` is present, check for an authenticated paid pending Trip Pass before applying Trip Pass limits.
- [ ] If a pending Trip Pass exists, allow the creation flow to use Trip Pass limits: up to 21 days, 12 activities per day, and one AI trip generation scoped to the new Trip Pass itinerary.
- [ ] After the itinerary record is successfully created, attach exactly one pending Trip Pass to the new `itinerary_id`, set `status=active`, and set `activated_at`.
- [ ] Treat pending Trip Pass attachment as part of the creation transaction where feasible, or use a safe ordered flow with cleanup/retry behavior if a transaction is not practical with the current Supabase client pattern.
- [ ] If no pending Trip Pass exists for a Trip Pass intent, do not proceed as premium. Return a structured state that the UI can render as `Buy Trip Pass` or `Continue with Free`.
- [ ] If the user chooses `Continue with Free`, clear or ignore Trip Pass intent and enforce Free limits: 5 basic trips, 3 days per trip, monthly AI quota, no collaboration, and no full recreation.
- [ ] Keep Pro as the highest entitlement: Pro users should not need or consume a pending Trip Pass for account-wide premium creation.
- [ ] Add reason codes to limit failures where useful, for example `trip_count_limit`, `trip_length_limit`, `ai_trip_generation_limit`, `smart_ai_edit_limit`, `full_recreation_limit`, and `collaboration_required`.
- [ ] Keep server actions as the source of truth for collaboration, AI usage, full recreation, trip creation, day creation, activity creation, existing-itinerary checkout, and pending pass attachment.
- [ ] Ensure all generation and blank creation paths still validate Google Places destination server-side.
- [ ] Ensure all generated and manual activity paths continue to enforce the global 12 activities/stops per day limit server-side.

## Phase 4: Product UX Surfaces

- [ ] Update `/new` and `/app/new` for `intent=trip-pass` with a payment-first panel when no pending paid Trip Pass exists.
- [ ] Use clear panel copy: `Trip Pass unlocks one premium itinerary`, explain payment first, and show bullets for one premium trip, up to 21 days, 30 smart AI edits, collaboration, and 1 full trip recreation.
- [ ] Add panel actions for `Buy Trip Pass` and `Continue with Free`.
- [ ] When checkout is cancelled, show a non-intrusive cancelled state with the same choices.
- [ ] When checkout success returns before webhook processing, show a pending activation message and do not grant premium until the local pending Trip Pass row exists.
- [ ] When a pending Trip Pass exists, show `Trip Pass ready` and explain that the next itinerary created from this flow will be unlocked automatically.
- [ ] Update landing/start-planning buttons so Free and general CTAs use the normal create route, while Trip Pass always routes to `intent=trip-pass`.
- [ ] Preserve Trip Pass intent through signed-out auth when a signed-out user clicks the Trip Pass CTA.
- [ ] Add an owned-itinerary unlock surface for Free owners without active Pro or Trip Pass, using a compact header/banner or nearby premium-action surface.
- [ ] Show `This trip is unlocked with Trip Pass` subtly when an itinerary has an active Trip Pass.
- [ ] Do not show Trip Pass prompts to Pro users.
- [ ] Add a dashboard trip-card overflow action `Unlock with Trip Pass` for owned trips without Pro or active Trip Pass.
- [ ] Omit the dashboard unlock action for shared trips, Pro users, and already-unlocked Trip Pass trips.
- [ ] Update billing settings so Trip Pass is explained as itinerary-specific and not an account-wide current plan.
- [ ] Show pending Trip Passes in settings with a `Create Trip Pass itinerary` CTA.
- [ ] Show active Trip Passes with itinerary title, status, optional dates, and a link to the unlocked itinerary if the existing usage helper can support it cleanly.
- [ ] Keep Pro account status and Customer Portal actions separate from Trip Pass explanation.

## Phase 5: Reusable Premium Paywall Modal

- [ ] Build a reusable premium/paywall modal component using the existing dark Travelplanio modal styling.
- [ ] Make the modal contextual by accepting a reason code, optional `itineraryId`, optional return URL, and optional original action label.
- [ ] Show Trip Pass and Pro options in the modal, plus a visible non-upgrade option such as `Continue without upgrading`, `Keep using Free`, or `Cancel`.
- [ ] When an `itineraryId` exists, Trip Pass CTA should start existing-itinerary checkout for that itinerary.
- [ ] When no `itineraryId` exists, Trip Pass CTA should start pending Trip Pass checkout or route into `/app/new?intent=trip-pass`.
- [ ] Pro CTA should start yearly checkout by default or route to the subscription section where the user can choose yearly/monthly, matching existing product behavior.
- [ ] Closing or continuing without upgrading must not run the premium action.
- [ ] Wire the modal to Free collaboration attempts from itinerary and dashboard surfaces.
- [ ] Wire the modal to Free full-trip recreation attempts and AI edit usage limit failures.
- [ ] Wire the modal to Free AI trip-generation limit failures on create pages.
- [ ] Wire the modal to Free trip-length and trip-count limit failures where the UI can intercept before submit.
- [ ] For server-only failures after submit, return structured state so the client can open the same modal rather than only showing a red error string.
- [ ] Keep disabled controls accessible with explanatory labels, and avoid making limit states feel like fatal errors.
- [ ] Test modal layout on desktop and mobile, including long reason copy and checkout buttons.

## Phase 6: Specs and Verification

- [ ] Update `specs/travelplanio-product-scope.md` to describe pending Trip Pass purchases, payment-first Trip Pass creation, blank manual itinerary fallback, and paywall modal behavior.
- [ ] Update `specs/itinerary-planning.md` to describe blank itinerary creation after AI limit, pending pass consumption, Trip Pass-specific itinerary creation limits, and premium modal triggers.
- [ ] Update `specs/accounts-data-sharing.md` to describe nullable/pending `trip_passes`, pending and active Trip Pass settings UI, dashboard unlock action, and auth modal recovery navigation.
- [ ] Update `specs/application-architecture.md` to document the new checkout action, webhook source metadata, pending-pass consumption path, route query preservation, and modal server-state contract.
- [ ] Update `specs/index.md` if new spec files are added; otherwise update keywords in the existing entries as needed.
- [ ] Verify no custom payment form, embedded checkout, Payment Element, or in-app card collection is introduced.
- [ ] Verify Stripe-hosted Checkout is used for pending Trip Pass, existing-itinerary Trip Pass, Pro monthly, and Pro yearly.
- [ ] Verify paid access is granted only from verified webhook/local billing state, not from success URLs.
- [ ] Run `pnpm lint`.
- [ ] Run `pnpm build`.
- [ ] Run relevant tests if the repository has tests for billing, itinerary actions, auth, or route behavior.
- [ ] Manually verify signed-out landing Trip Pass flow.
- [ ] Manually verify signed-in landing Trip Pass flow.
- [ ] Manually verify Trip Pass checkout cancel and success-before-webhook states.
- [ ] Manually verify pending Trip Pass appears on `/app/new` and settings.
- [ ] Manually verify creating from pending Trip Pass attaches the pass to the new itinerary.
- [ ] Manually verify `Continue with Free` ignores Trip Pass intent and enforces Free limits.
- [ ] Manually verify Free AI generation limit offers blank itinerary creation.
- [ ] Manually verify blank itinerary creation creates an editable white/empty canvas with days and no AI usage event.
- [ ] Manually verify forgot password navigation closes the auth modal.
- [ ] Manually verify dashboard `My Trips` on `/app` shows real trips and `/app/new` shows create flow only.
- [ ] Manually verify existing itinerary `Unlock this trip` checkout and webhook activation.
- [ ] Manually verify dashboard overflow `Unlock with Trip Pass`.
- [ ] Manually verify premium modal for collaboration, AI edit limit, full recreation, trip length, and trip count.
- [ ] Manually verify Pro users do not see unnecessary Trip Pass prompts.
- [ ] Manually verify active Trip Pass unlocks only its attached itinerary.
- [ ] Manually verify public/demo/read-only itinerary behavior remains read-only.
