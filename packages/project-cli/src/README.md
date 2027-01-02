# project-cli src

The `project` command line: parsing, commands, update, and the registration of the app module in app-core.

- `main.ts`: entry of the CLI (bundled to `project.cjs`).
- `project-updater-entry.ts`: entry of the background updater (bundled to `project-updater.cjs`).
- `project-actor-entry.ts`: entry of the replication actor (bundled to `project-actor.cjs`).
- `actor/`: applies the replicated registry operations sent by other machines.
- `cli-core/`: the command framework (parsing, dispatch, help, errors, output).
- `commands/`: one file per command, grouped by category.
- `notices/`: what is told to the person at the terminal and written to the log (lock wait, update notices, invocation log).
- `app-module/`: shipping and registering the app module (staging, registration after an update).
- `updater/`: the background updater.
- `e2e/`: tests that cover the whole built CLI, the bundle and CI scripts.
- `appModuleManifest.ts`: finds the packaged app-module manifest; stays here because it resolves paths relative to its own folder.
- `version.ts`: version of the package (reads `package.json` next to `dist/` and `src/`).
- `selfChecks.ts`: the checks behind `project cli self-check`.
- `testHelpers.ts`: test-only helpers (excluded from the build); `significantStderr.test.ts` tests its stderr filter.
