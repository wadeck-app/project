# project-cli

The `project` command: register, inspect and resolve the projects shared by the task, flow and queue CLIs. Thin layer over `@wadeck-app/project-sdk` (registry location, rules and errors are defined there).

This workspace package is private. What is published as `@wadeck-app/project-cli` is generated from it (see Distribution).

## Install

Published on GitHub Packages. Once, in your user `.npmrc` (the token needs `read:packages`):

```
@wadeck-app:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=<token>
```

Then `npm i -g @wadeck-app/project-cli` gives the `project` command (node >= 24). Installs of the earlier plain package upgrade the same way, once by hand; from this version on the CLI updates itself.

## Auto-update

After every command a detached background run checks the `latest` channel and installs a newer version with `npm install -g`. A new version must pass `project cli self-check` or it is rolled back. The next command prints a notice on stderr (`Updated to ...`, `rolled back`, or `Background update failed (...)`).

The notice of a successful update is shown once (`update-notice-shown.json` remembers it) but the update state is kept, so `project cli rollback` keeps working until the next update; `cli rollback` itself shows no notice and does not touch the state. Failure notices are shown once and cleared.

An update is journalled before `npm install -g` runs (`status: applying` in the update state); if the updater is killed in the middle, the next updater run repairs the install, and the next command says `An update to vX was interrupted (previous version vY). Repair it with: project cli update`.

Only a release stamped by CI (CalVer, checked by `isReleaseVersion` of `@wadeck-app/shared-cli/ReleaseVersion`) updates itself. A repo-built or locally bundled CLI never starts the background update (the version is passed to `UpdateManager.scheduleBackgroundUpdate`), and `project cli update`, `project cli rollback` and the updater itself refuse with the shared `dev build ...: refusing to update the global install of project` message: they would replace the real global install.

| Command | What it does |
|---|---|
| `project cli update` | Update now, ignoring the cache and `autoUpdate: false`; prints current, latest and status. `--check` only shows the available version, `--log` prints the update log (same file as `cli logs`), `--allow-blocked` installs the version a rollback blocked (`blocked-versions.json`) |
| `project cli version` | Installed and available version |
| `project cli rollback` | Reinstall the version before the last update |
| `project cli logs [--follow]` | Today's log: the invocations of the CLI and the updater entries |
| `project cli self-check` | Health checks (temporary registry, nothing is written to yours) |
| `project cli register` | Tell app-core where the project pages are (see App-core pages) |
| `project cli unregister` | Remove the project pages from app-core |

Settings in `<registry folder>/config.yml` (the updater keeps its state, cache and logs there, next to `registry.json`): `autoUpdate: false`, `channel: <dist-tag>`, `checkInterval: <30m|4h|...>`.

An update that cannot be verified is not attempted: if `npm root -g` fails, the run fails loudly (visible in `project cli update`, and as the failure notice of the next command).

## Reference

Full reference (everything below the summary): [docs/reference.md](docs/reference.md).
