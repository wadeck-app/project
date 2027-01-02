# project-sdk src

The shared project concept: registry on disk, project identity and resolution, paths, labels, lifecycle and the contracts with other tools. `index.ts` is the only public entry (package exports are unchanged by the folder layout).

- `registry/`: where and how the registry is stored, locked, validated and updated; config layers; tool folders.
- `identity/`: ids, slugs, keys, parent chain, `--project` resolution, origin of an action.
- `paths/`: canonical paths, folder ownership, path mutations.
- `labels/`: names, aliases, labels and selectors.
- `projects/`: project entry readers, add/edit, importance, priority, app module pages.
- `lifecycle/`: soft delete, restore, lookup of deleted projects.
- `operations/`: changes as data, applied on each machine.
- `external/`: remote reference (same project on another machine) and the related-panels contract.
- `index.ts`: public exports.
- `errors.ts`: every error class of the SDK, with its fix message.
- `types.ts`: registry and project types.
- `testHelpers.ts`: test-only factories (excluded from the build).
- `__fixtures__/`: child-process scripts used by `concurrency.test.ts`.
- `*.test.ts` at this level: tests that span folders (`index.test.ts` public surface and CJS build, `concurrency.test.ts` multi-process writes, `errorDetails.test.ts`, `significantStderr.test.ts`).
