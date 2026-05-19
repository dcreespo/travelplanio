# AGENTS.md

Guidance for coding agents working in this repository.

## Project

Travelplanio is a Next.js App Router application for AI-generated, single-destination travel itineraries.

The MVP supports:
- Supabase Auth/Postgres persistence.
- Structured AI itinerary generation.
- Editable saved itineraries.
- Public read-only itinerary sharing.

## Required workflow

- Always use `pnpm`, never `npm`.
- Before product or architecture changes, read `specs/index.md` and the relevant linked specs.
- Keep implementation aligned with `specs/`.
- When behavior or requirements change, update the relevant spec and `specs/index.md`.
- Trip view UI changes must be reflected consistently across owner, shared read-only, and demo itinerary views unless the request explicitly scopes one of them out.
- Preserve existing user work. Do not revert unrelated changes.
- Do not expose Supabase service role keys, AI credentials, or privileged Google Places keys to browser code.
- Ask before adding new production dependencies.

## Verification

Use these commands when relevant:

```bash
pnpm lint
pnpm build
