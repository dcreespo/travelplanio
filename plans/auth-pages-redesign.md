# Auth Pages Redesign Plan

## Summary

Rework public sign in and sign up entry points so they open a simple in-place auth modal, with direct `/login` and `/signup` routes kept only as plain fallback dialogs for protected redirects.

## Tasks

- [x] Create a global auth modal with a compact card, close action, and no marketing/preview graphics.
- [x] Update public header sign-in/sign-up controls to open the modal without route changes.
- [x] Update landing CTAs and free pricing CTA to open the modal without route changes.
- [x] Keep `/login` and `/signup` as simple fallback dialog pages using the existing server actions.
- [x] Keep mobile layouts compact and avoid text/button overflow.
- [x] Run lint and build.

## Verification

- [x] `eslint` passes.
- [x] `next build` passes.
- [x] Public sign-in/sign-up controls no longer link to `/login` or `/signup`.
- [x] `/login` renders a simple fallback sign-in dialog.
- [x] `/signup` renders a simple fallback sign-up dialog.
