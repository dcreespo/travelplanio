# PostHog Analytics Integration Implementation Plan

## Summary

Install PostHog through the official Next.js wizard, then adapt the generated setup to Travelplanio conventions with EU-hosted configuration, clean environment variables, privacy-safe identity, wrapper-based event capture, and focused MVP instrumentation.

## Phase 1: Wizard Baseline

- [x] Run the official PostHog wizard for Next.js with the EU region.
- [x] Inspect every generated file and dependency change before keeping it.
- [x] Confirm generated configuration uses environment variables and no hardcoded keys.

## Phase 2: Project Integration

- [x] Add a small client analytics wrapper for typed MVP events.
- [x] Add a server-safe analytics helper for future backend events.
- [x] Configure pageview tracking and anonymous pre-login capture.
- [x] Identify authenticated users with user ID and safe account properties only.
- [x] Instrument initial MVP events without sensitive payloads.

## Phase 3: Documentation And Specs

- [x] Update `.env.example` with `NEXT_PUBLIC_POSTHOG_KEY` and `NEXT_PUBLIC_POSTHOG_HOST`.
- [x] Update relevant specs and index keywords for PostHog analytics.
- [x] Document remaining future instrumentation gaps in the final report.

## Verification

- [x] `pnpm lint` passes.
- [x] `pnpm build` passes.
- [x] No sensitive data, prompts, provider payloads, full addresses, payment details, or raw AI output are sent to analytics.
