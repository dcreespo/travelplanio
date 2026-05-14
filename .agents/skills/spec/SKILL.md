---
name: spec
description: Manage system specifications in the ./specs folder. Use when exploring features, understanding system behavior, creating or updating specs, or when needing to understand how systems relate to each other.
---

# Specs System

This project uses a specs system to document system behavior and requirements. Specs live in the `./specs` folder.

## Purpose

- **Specs define behavior and requirements, NOT implementation details**
- Source code handles the "how", specs handle the "what" and "why"
- Keep specs concise (< 200 lines) to avoid overwhelming agent context

## Structure

```
./specs/
├── index.md          # Lookup table (CRITICAL - always update)
├── <system-name>.md  # One spec per system
└── ...
```

## The Index File (`specs/index.md`)

The index is the most important file. It's a keyword-rich lookup optimized for Claude Code search.

Format:
```markdown
# Specs Index

Quick reference to all system specs. Search-optimized with keywords.

---

## [Authentication](./auth.md)

User login, logout, sessions, JWT tokens, password reset, OAuth, SSO.

**Source**: `src/auth/`, `src/middleware/auth.ts`

---

## [Billing](./billing.md)

Payments, subscriptions, invoices, Stripe integration, pricing tiers, trials.

**Source**: `src/billing/`, `src/services/stripe.ts`

---

## [Notifications](./notifications.md)

Email, push notifications, in-app alerts, notification preferences, templates.

**Source**: `src/notifications/`

---
```

**Always update the index when creating or modifying specs.** Include all relevant keywords that someone might search for.

## Individual Spec Format

Specs use **user-perspective statements** - what users can do or experience, not internal mechanics.

```markdown
# <System Name>

Brief description of the system's purpose.

## User Capabilities

- Users can sign up with email and password
- Users can reset their password via email link
- Users can enable two-factor authentication
- Admins can view all user sessions and force logout

## Constraints

- Sessions expire after 24 hours of inactivity
- Password must be at least 12 characters
- Failed login attempts are rate-limited to 5 per minute

## Related specs (if any)

- [User Profiles](./user-profiles.md) - user data after authentication
- [Permissions](./permissions.md) - what authenticated users can access

## Source

- [src/auth/login.ts](../src/auth/login.ts)
- [src/auth/session.ts](../src/auth/session.ts)
- [src/middleware/auth.ts](../src/middleware/auth.ts)
```

## Guidelines

1. **One spec per system** - Don't mix unrelated concerns
2. **Keep it short** - Target < 200 lines. Split large systems into sub-specs
3. **User perspective** - Write what users can do, not how the code works
4. **Link liberally** - Cross-reference related specs and source files
5. **Update the index** - Always add keywords for search discoverability
6. **Update when code changes** - Keep source file links current

## Commands

When invoked with `/spec`:
- No args: List existing specs via index
- `/spec <system-name>`: Read or create spec for that system
- `/spec index`: Update the index with current specs
- `/spec study`: Load spec context before proceeding

### `/spec study` Behavior

When the user invokes `/spec study`, you MUST:

1. **Read the index** - Start with `specs/index.md` to discover all available specs
2. **Read relevant specs** - Based on:
   - The user's query or task context (if apparent from conversation)
   - The most fundamental/important systems of the project (if no specific context)
   - Always include `specs/code-quality-and-testing.md` when it exists (mandatory global constraints)
3. **Confirm readiness** - Simply state you've studied the specs and are ready to proceed

The goal is to load spec context into the conversation. No summary needed.
