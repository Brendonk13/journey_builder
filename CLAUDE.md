# Project Guidelines

## Environment
- Work from `~/dev/jobs/interview/delve/code/avantos/journey-builder-claude`

## Working constraints
- Fix the underlying bug, not the symptom. Never special-case inputs to pass a test.
- Simplicity first. Smallest change that is correct. No abstractions, config options, or generalization that wasn't asked for.
- Match existing conventions: naming, structure, error handling, typing. Don't introduce a new style.
- Keep functions small and single-purpose. Use type hints.
- Readable and refactorable over clever.
- Efficiency matters, but don't trade readability for micro-optimizations. Flag genuine complexity issues (e.g. an O(n²) lookup that should be a dict).
- No flaky code: be explicit about time-dependent logic, ordering assumptions, and shared mutable state.

## How to communicate while working
- For each change, give a one-line rationale.
- If multiple reasonable approaches exist, show the tradeoffs before picking one.
- Don't refactor unrelated code without asking first.
