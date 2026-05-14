# Plan Template

Use this structure for implementation plans created in `./plans/`.

## Template

```markdown
# [Feature Name] Implementation Plan

## Summary

Brief description of what will be built and the key decisions made.

## Phase 1: [Phase Name]

- [ ] Task description
- [ ] Task description
- [ ] Task description

## Phase 2: [Phase Name]

- [ ] Task description
- [ ] Task description
- [ ] Task description

## Phase 3: [Phase Name]

- [ ] Task description
- [ ] Task description

## Verification

- [ ] All tests pass
- [ ] [Feature-specific verification item]
- [ ] [Feature-specific verification item]
```

## Guidelines

### File Naming

Use descriptive kebab-case names:
- `user-authentication.md`
- `api-rate-limiting.md`
- `dashboard-redesign.md`

### Phases

- Group related tasks into logical phases
- Phases should be sequential (complete Phase 1 before Phase 2)
- 2-4 phases is typical

### Tasks

- Each task should be independently completable
- Keep task descriptions actionable and specific

### Verification

Always include feature-specific items:
- Security review for auth features
- Performance benchmarks for optimization work
- Accessibility audit for UI changes
