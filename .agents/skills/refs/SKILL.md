---
name: refs
description: Reference and analyze code from external git repositories. Use when the user asks to look up how another project implements something, copy a feature from another repo, or compare implementations across codebases.
context: fork
agent: Explore
allowed-tools: Bash(git:*), Bash(ls:*), Read, Grep, Glob
argument-hint: [repo-name or URL] [what to look for]
---

# Repository References

Search and analyze code from external repositories stored in `~/repo-references/`.

## Workflow

### 1. Check available repositories

```bash
ls ~/repo-references/
```

### 2. Locate or clone the target repository

**If the repo exists**: Pull latest changes before searching.

```bash
cd ~/repo-references/<repo-name> && git pull
```

**If the repo doesn't exist**: Clone it. Infer GitHub URLs from short names:

| Input | Resolves to |
|-------|-------------|
| `react` | `https://github.com/facebook/react` |
| `vue` | `https://github.com/vuejs/vue` |
| `next` or `nextjs` | `https://github.com/vercel/next.js` |
| `express` | `https://github.com/expressjs/express` |
| `django` | `https://github.com/django/django` |
| `rails` | `https://github.com/rails/rails` |
| `org/repo` | `https://github.com/org/repo` |
| Full URL | Use as-is |

Clone with shallow depth for speed:

```bash
git clone --depth 1 <url> ~/repo-references/<repo-name>
```

### 3. Search and analyze

Use `Grep`, `Glob`, and `Read` to find relevant code. Focus on:

- Implementation patterns
- File structure and organization
- API design choices
- Test patterns

### 4. Report findings

Summarize with:
- Relevant file paths and line numbers
- Key code snippets
- How it applies to the user's current project

## Parallel Repository Analysis

When the user wants to compare multiple repos or search across several:

1. List all repos to check
2. Launch parallel searches using multiple tool calls
3. Synthesize findings across repos

## Examples

**User**: "Look at how React handles state updates"
- Check if `react` exists in `~/repo-references/`
- If not, clone `https://github.com/facebook/react --depth 1`
- Search for state update logic in `packages/react-reconciler/`

**User**: "Copy the authentication pattern from our backend-template"
- Check `~/repo-references/backend-template`
- Find auth-related files
- Extract and adapt the pattern

**User**: "Compare how Express and Fastify handle middleware"
- Ensure both repos are cloned and updated
- Search both in parallel
- Provide comparative analysis
