# Tailored Paid Quota Modals

## Summary

Adjust premium limit modals so they do not offer irrelevant purchases to users who already have Pro or an active Trip Pass. Pro quota exhaustion should explain the monthly reset date. Trip Pass quota exhaustion should offer Pro as the next upgrade path, not another Trip Pass for the same itinerary.

## Tasks

- [ ] Identify the itinerary premium modal logic and the entitlement data available to it.
- [ ] Add a monthly reset-date helper for Pro AI quota messages.
- [ ] Tailor AI quota modal copy for Free, Trip Pass, and Pro entitlement states.
- [ ] Hide the Trip Pass purchase card when the current trip is already Trip Pass or the user is Pro.
- [ ] Keep the Trip Pass card visible only for Free/basic trips where Trip Pass is a valid unlock option.
- [ ] Ensure generic collaboration/day-limit prompts still show both Trip Pass and Pro for Free/basic trips.
- [ ] Run lint and build.

## Verification

- [ ] Free/basic itinerary limit modal shows Trip Pass and Pro.
- [ ] Trip Pass itinerary AI quota modal shows the used Trip Pass limit and only offers Pro.
- [ ] Pro AI quota modal says `You’ve used your monthly Pro AI allowance. Your limits reset on [date].`
- [ ] Pro AI quota modal does not show Trip Pass purchase.
- [ ] `pnpm lint` passes.
- [ ] `pnpm build` passes.
