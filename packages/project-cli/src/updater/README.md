# updater

The background updater (`project-updater.cjs`, own entry `../project-updater-entry.ts`): checks the update channel, installs a new version and keeps its state and log next to the registry.

- `runProjectUpdater.ts`: the update run: decisions, install, check of the new version, log entries.
- `realDeps.ts`: real folders and processes the run uses (config dir shared with the registry).
- `outcome.ts`: the three lines `project cli update` prints (current, latest, what this run did).
- `selfCheckCommand.ts`: the self check run on a new version before it is kept, and `UpdaterSetupError`.

Tests sit next to the file they cover (`runProjectUpdater.appModule.test.ts` covers the app-module re-registration).
