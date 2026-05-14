---
name: draft
description: Create implementation plans through bidirectional prompting. Use when starting a new feature, project, or significant change that needs planning and spec creation.
disable-model-invocation: true
---

# Draft Skill

Create specs and implementation plans through structured bidirectional prompting.

## Workflow Phases

### Phase 1: Discovery

Understand what the user wants to build:
- Ask the user to explain their goal in 1-2 sentences
- Identify the core problem being solved
- Note any constraints or preferences mentioned

### Phase 2: Clarification

Conduct batched Q&A rounds until alignment is reached:

1. Ask up to 5 numbered questions per round
2. Each question must have options A-D with one marked `(recommended)`
3. Use the format from `question-template.md`
4. Parse user shorthand answers (e.g., `1a 2b 3 whatever makes sense 4a`)
5. Continue rounds until no ambiguity remains

**Question formatting rules:**
- Number each question 1-5
- Provide 4 options labeled A-D
- Mark exactly one option as `(recommended)`
- Keep questions focused and actionable

**Answer parsing:**
- `1a` = Question 1, Option A
- `2b` = Question 2, Option B
- `3 custom text` = Question 3, use the custom text provided
- `4 do what you think is best` = Question 4, use your recommended option
- User may provide fine-tuning instructions at any point

### Phase 3: Spec Creation

Once alignment is reached:
1. Explicitly invoke the `/spec` skill to create specifications
2. Specs will be created in `./specs/` folder
3. The `/spec` skill will update `./specs/index.md`

Say: "I'll now create the specs using the /spec skill."

Then use the Skill tool to invoke `/spec` with the gathered requirements.

### Phase 4: Plan Generation

After specs are created:
1. Explicitly invoke the `/implementation-plan` skill to create the plan
2. The skill will create the plan in `./plans/` folder

Say: "I'll now create the implementation plan using the /implementation-plan skill."

Then use the Skill tool to invoke `/implementation-plan` with the gathered requirements.

**Spec linking:** After the plan is created, ensure tasks link to relevant spec sections using:
`([spec: Section Name](../specs/spec-name.md#section))`

Examples:
- `([spec: Authentication Flow](../specs/auth.md#authentication-flow))`
- `([spec: API Endpoints](../specs/api.md#endpoints))`

## Templates

Reference these templates when creating output:
- `question-template.md` - Format for batched questions

## Example Session

**User:** I want to add user authentication to my app

**Agent (Round 1):**
```
1 What authentication method should we use?
  A Email/password (recommended)
  B OAuth only (Google, GitHub)
  C Magic link (passwordless)
  D Multi-factor with TOTP

2 Where should user data be stored?
  A PostgreSQL with existing schema (recommended)
  B New SQLite database
  C MongoDB
  D In-memory for now

3 Should we include session management?
  A JWT tokens (recommended)
  B Server-side sessions with Redis
  C Cookie-based sessions
  D Both JWT and server sessions
```

**User:** `1a 2a 3 use httponly cookies with jwt`

**Agent:** Understood. Email/password auth, PostgreSQL storage, JWT in httponly cookies. [Continues with more questions or proceeds to spec creation]
