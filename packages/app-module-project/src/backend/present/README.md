# backend/present

Turning registry data into what the views display, and recording changes.

- `present.ts`: project rows, detail, tree and related-panel presentation (links, texts, remote line).
- `countText.ts`: the Count column of the Related table (a count only with its label).
- `options.ts`: choices for the forms (for example the projects a parent can be chosen among).
- `mutationLog.ts`: records a change in the daily log shared with the `project` CLI and its updater.

Tests sit next to the file they cover.
