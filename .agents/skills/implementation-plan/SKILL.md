---
name: implementation-plan
description: Create implementation plans for features or changes. Use when you need a phased plan with tasks for implementing something.
---

# Implementation Plan Skill

Create structured implementation plans for features, projects, or significant changes.

## Usage

```
/implementation-plan [mode]
```

**Modes:**
- `phases` (default) - Structured plan with grouped phases for complex features
- `simple` - Flat checklist for small features or straightforward tasks

The feature name is determined from conversation context, not passed as an argument.

## Mode Selection

**Use `simple` when:**
- Small features with few tasks
- Bug fixes with multiple steps
- Refactoring work
- Tasks without clear sequential phases

**Use `phases` when:**
- Complex features requiring multiple stages
- Work that has natural dependencies between task groups
- Larger projects needing organized structure

## Output Location

Plans are created in `./plans/` directory:
```bash
mkdir -p ./plans
```

## Templates

Based on mode, use the appropriate template:

### Mode: `simple`

Use `simple-template.md` - a flat checklist format:
- **Summary**: Brief description of what will be built
- **Tasks**: Single flat list of high-level tasks - **NO GROUPING whatsoever**
- **Verification**: Checklist to confirm completion

**Important:** In simple mode, do NOT create phases, categories, sub-sections, or any grouping under Tasks. Just one flat list.

### Mode: `phases`

Use `plan-template.md` - structured phases format:
- **Summary**: Brief description of what will be built
- **Phases**: Group related tasks into sequential phases (2-4 typical)
- **Tasks**: Actionable items within each phase
- **Verification**: Checklist to confirm completion

## Mode Handling

Check the first argument to determine mode:

```
$ARGUMENTS[0] or $0:
- "simple" → use simple-template.md
- "phases" → use plan-template.md
- empty/missing → default to "phases" (use plan-template.md)
```

## Guidelines

### File Naming

Use descriptive kebab-case names:
- `user-authentication.md`
- `api-rate-limiting.md`
- `dashboard-redesign.md`

### Tasks

- Each task should be independently completable
- Keep task descriptions actionable and specific
- Use checkbox format: `- [ ] Task description`

### Phases (phases mode only)

- Group related tasks into logical phases
- Phases should be sequential (complete Phase 1 before Phase 2)
- Name phases descriptively (e.g., "Database Setup", "API Implementation")

### Verification

Always include verification items:
- Tests pass
- Feature-specific verification items (security review, performance benchmarks, etc.)
