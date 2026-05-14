# Question Template

Use this format for batched questions during the clarification phase.

## Question Format

```
1 [Question text]?
  A [Option 1] (recommended)
  B [Option 2]
  C [Option 3]
  D [Option 4]

2 [Question text]?
  A [Option 1]
  B [Option 2] (recommended)
  C [Option 3]
  D [Option 4]

3 [Question text]?
  A [Option 1]
  B [Option 2]
  C [Option 3] (recommended)
  D [Option 4]
```

## Rules

- Maximum 5 questions per batch
- Each question numbered 1-5
- Each question has exactly 4 options (A-D)
- Exactly one option marked `(recommended)`
- Questions should be independent when possible
- Options should be mutually exclusive

## User Response Format

Users can respond with shorthand:

| Response | Meaning |
|----------|---------|
| `1a` | Question 1, select Option A |
| `2b` | Question 2, select Option B |
| `3 custom answer` | Question 3, use the provided custom text |
| `4 whatever you think` | Question 4, use the recommended option |
| `5a 1b 3c` | Order doesn't matter, answers are matched by number |

## Example Exchange

**Questions:**
```
1 How should errors be displayed to users?
  A Toast notifications (recommended)
  B Inline error messages
  C Modal dialogs
  D Console logging only

2 Should we add retry logic for failed API calls?
  A Yes, with exponential backoff (recommended)
  B Yes, with fixed delay
  C No, fail immediately
  D Let the user decide per-call
```

**User response:** `1a 2 yes but max 3 retries`

**Interpretation:**
- Question 1: Toast notifications
- Question 2: Exponential backoff with maximum 3 retry attempts
