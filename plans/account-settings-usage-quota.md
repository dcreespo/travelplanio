# Account Settings Usage Quota Implementation Plan

## Summary

Add a fourth Account Settings section named `Usage` or `Quota` that shows each relevant plan limit with the user's current usage and maximum allowance. Keep the existing dark premium settings style, fix the desktop settings layout so section content is not awkwardly centered, and reuse the existing billing limit helpers, `usage_events`, itinerary counts, and Trip Pass records instead of adding a parallel quota model.

Key decisions:
- Use `Usage` as the section label unless product copy later prefers `Quota`; it is more user-facing and less technical.
- Account-wide usage should show monthly Free/Pro quotas: owned trips, AI trip generations, smart AI edits, and full trip recreations.
- Hard structural limits should also show current max usage where useful: largest owned trip day count against max days/trip, and busiest day activity count against 12 stops/day.
- Trip Pass usage should be shown separately as itinerary-specific usage for unlocked trips, not mixed into the account-wide Pro/Free plan.
- Usage data should be read server-side on the settings page using shared helpers, with no client-submitted entitlement or plan data.

## Phase 1: Settings Layout Cleanup

- [x] Adjust the Account Settings content layout so desktop sections are left-aligned and no longer feel centered in wide cards.
- [x] Keep mobile layout compact and readable while preserving the horizontal tab treatment on small screens.
- [x] Keep the side-rail navigation on `md` and larger screens, but tune spacing so the content panel feels connected to the selected section.
- [x] Review Profile, Security, Subscription, and the new Usage section for consistent heading scale, card spacing, and primary-color-only accents.
- [x] Avoid adding Help Center or Notifications back into the settings navigation.

## Phase 2: Usage Data Helpers

- [x] Create a central server-side helper for account usage summaries, likely in `lib/billing/usage.ts` or a nearby billing module.
- [x] Reuse `getTripEntitlement`, `countOwnedTrips`, `countUsageEvents`, and `PlanLimits` rather than duplicating limit constants.
- [x] Add a helper that returns account-wide usage rows for:
  - owned trips used / max trips or premium trips
  - AI trip generations this month / monthly limit
  - smart AI edits this month / monthly limit
  - full trip recreations this month / monthly limit
- [x] Add itinerary-structure usage queries for:
  - largest owned trip day count / current max days per trip
  - busiest owned itinerary day activity count / 12 activities per day
- [x] Add Trip Pass usage summary support by querying active `trip_passes`, itinerary titles, and usage counts scoped to each unlocked itinerary.
- [x] Make missing billing tables or empty usage data degrade to zero usage where appropriate, while still surfacing real database errors.
- [x] Keep monthly usage windows consistent with the existing UTC calendar-month logic in `countUsageEvents`.

## Phase 3: Usage Settings UI

- [x] Add a `Usage` section to the settings section list with a suitable icon from `lucide-react`.
- [x] Add a `UsageSection` component inside `app/app/settings/page.tsx` or extract settings sections into local components if the page becomes too large.
- [x] Render account-wide usage as progress-style cards with:
  - label
  - current usage
  - max allowance
  - short plain-language helper text
  - progress bar using primary color only
- [x] Handle zero-limit cases cleanly, especially Free `fullTripRecreationsPerMonth: 0`, using copy such as `Not included` instead of a broken progress bar.
- [x] Render unlimited or boolean-style items only if they are useful; avoid cluttering the Usage section with marketing feature comparisons already covered by Subscription.
- [x] Show Trip Pass usage in a clearly separate subsection, for example `Trip Pass usage`, listing each unlocked itinerary with AI trip, smart edit, and recreation usage for that trip.
- [x] Add empty states:
  - no usage recorded this month
  - no Trip Passes unlocked
  - no owned itineraries yet
- [x] Ensure all Usage copy avoids internal terms like `usage_events`, `entitlements`, Stripe, Supabase, or event type names.

## Phase 4: Specs and Integration

- [x] Update `specs/accounts-data-sharing.md` to include the Account Settings `Usage` section and the exact usage categories shown.
- [x] Update `specs/application-architecture.md` to mention the server-side usage summary helper and settings Usage section.
- [x] Update `specs/index.md` keywords to include account usage, quota, monthly AI usage, Trip Pass usage, and settings Usage section.
- [x] Confirm no migrations are required because `usage_events`, `trip_passes`, and itinerary tables already contain the needed data.
- [x] Confirm no new production dependencies are required.

## Verification

- [x] `pnpm lint` passes.
- [x] `pnpm build` passes.
- [x] Signed-out users are still redirected away from `/app/settings`.
- [x] Free account Usage shows `0/5` or actual owned trips, monthly AI generation usage, smart AI edit usage, full trip recreation as not included, max days/trip `3`, and max activities/day `12`.
- [x] Pro account Usage shows account-wide limits: `20` premium trips, `10` AI trips/month, `100` smart AI edits/month, and `5` full trip recreations/month.
- [x] Trip Pass users see Trip Pass usage only for unlocked itineraries, and it is visually separate from account-wide plan usage.
- [x] Users with no usage events see zero usage rather than errors.
- [x] Desktop settings content is left-aligned and visually balanced.
- [x] Mobile settings tabs remain usable and do not overflow awkwardly.
