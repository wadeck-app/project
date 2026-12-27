# labels

Names, aliases and labels of a project: validation, parsing of `key::value` labels and selectors, and the mutations.

- `labels.ts`: validates a name or alias (trimmed, lowercased).
- `projectLabels.ts`: parses a label (`state::production`, bare `sandbox`) and matches selectors (`key::*`, `*::value`).
- `labelMutations.ts`: adds and removes labels of a project (set semantics, checked before any write, not inherited).

Tests sit next to the file they cover.
