# commands/edit

Commands that change one attribute of a project's identity or structure.

- `rename.ts`: name.
- `slug.ts`: folder name (moves the project folder).
- `alias.ts`: add and remove aliases.
- `key.ts`: set and clear the Jira-style key.
- `label.ts`: add and remove labels.
- `parent.ts`: set and clear the parent.
- `git.ts`: set and clear the git repository.

`labels.test.ts` covers `label.ts`, `mutate.test.ts` covers the other mutations.
