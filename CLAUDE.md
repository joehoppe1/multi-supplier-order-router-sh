# Code Repository

## Core Rules

- **No scope creep.** Implement only what was explicitly requested.
- **Minimalistic code.** Write the least code that satisfies the requirement — no extra abstractions, helpers, error handling for impossible cases, or future-proofing.
- **Ask before expanding scope.** If you see an opportunity or reason to do something beyond the request, ask a clarifying question first. Do not implement speculatively.

## What This Means in Practice

- A bug fix does not include cleanup of surrounding code.
- A new feature does not include refactoring, tests, or logging unless asked.
- Three similar lines are better than a premature abstraction.
- No feature flags, backwards-compat shims, or "just in case" validation.

## Specs

- Whenever a spec states "code comment required", add the point to the readme file in addition to the comment.
