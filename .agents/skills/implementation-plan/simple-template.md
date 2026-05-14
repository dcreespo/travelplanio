# Simple Plan Template

Use this structure for simple implementation plans - a single flat checklist with NO grouping.

## Critical Rule

**DO NOT group tasks.** No phases, no categories, no sections, no sub-headings under Tasks. Just one flat list of high-level tasks.

## When to Use

- Small features with few tasks
- Bug fixes with multiple steps
- Refactoring work
- Any task that doesn't need complex organization

## Template

```markdown
# [Feature Name] Implementation Plan

## Summary

Brief description of what will be built.

## Tasks

- [ ] Task 1
  + Extra context
  - subtask
- [ ] Task 2
  + See relevant spec: [link]
- [ ] Task 3
  - subtask 1
  - subtask 2
  + see relevant spec: [link]
- [ ] Task 4
```


## Guidelines

### File Naming

Use descriptive kebab-case names:
- `fix-login-bug.md`
- `add-logout-button.md`
- `refactor-utils.md`

### Tasks

- **NO GROUPING** - all tasks in a single flat list
- **NO SUB-SECTIONS** - no headings or categories within Tasks
- High-level tasks only - don't break down into sub-tasks
- Each task should be independently completable
- Keep task descriptions actionable and specific
- Order tasks in the sequence they should be completed
