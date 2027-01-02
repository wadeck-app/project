# projects

The project entry itself: small readers, add and edit, importance and the pages of the app module.

- `projects.ts`: small readers on a project (`describeProject`, `mainPath`, `projectRef`, `isVirtual`).
- `projectMutations.ts`: add, rename, aliases, parent, git reference.
- `projectAttach.test.ts`: `project add` attaching a folder to a project that has none on this machine.
- `projectImportance.ts`: favorite flag.
- `projectPriority.ts`: priority levels (`high`, `normal`, `low`) and their setter.
- `projectPages.ts`: id of the app module and its pages, for links built by other tools.

Tests sit next to the file they cover.
