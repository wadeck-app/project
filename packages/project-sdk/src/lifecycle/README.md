# lifecycle

Removing a project (soft delete) and bringing it back.

- `removal.ts`: soft delete of a project and its descendants into `deleted_projects.json` (the project folder is never touched).
- `restore.ts`: restores a deleted project by exact id, name or alias.
- `deletedLookup.ts`: finds a project by exact id, also when soft-deleted, so records keyed by id keep their meaning.

Tests sit next to the file they cover.
