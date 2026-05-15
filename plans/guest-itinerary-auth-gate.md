# Guest Itinerary Auth Gate Plan

## Summary

Allow signed-out users to reach the itinerary creation form from landing CTAs without signing up first. Gate the actual generation behind the signup modal, and resume itinerary generation after signup/signin using the pending destination and dates. Signed-in users who hit the public creation route should go to the authenticated create section.

## Tasks

- [x] Add a public `/new` creation route that redirects signed-in users to `/app/new`.
- [x] Build a signed-out create form that matches the app create interface and opens the signup modal on submit.
- [x] Extend the auth modal and auth form to carry pending itinerary data.
- [x] Resume itinerary generation after signup/signin when pending itinerary data is present.
- [x] Update landing/header/pricing CTAs so “Get Started” and “Start Planning Free” navigate to `/new`.
- [x] Run lint and build.

## Verification

- [x] `eslint` passes.
- [x] `next build` passes.
- [x] Public CTAs route to `/new`.
- [x] Signed-in users visiting `/new` redirect to `/app/new`.
- [x] Signed-out create submit opens signup modal with pending itinerary data.
