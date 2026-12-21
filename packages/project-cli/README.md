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

## App-core pages

The package ships the app-core module `project` (`app-module/`, built from `packages/app-module-project`): pages to browse and change the registry. `project cli register` copies it to `<registry folder>/app-module/<version>/` (the copy outlives npm replacing or removing the package; older copies are removed once app-core holds the new one) and registers that copy. **The first registration is explicit**: only `project cli register` does it, an install or an update never registers the pages by itself. The staged copy is the sign that you registered: when it exists, an update that changed the app-module registers the new one (so a running app-core shows it); when it does not, the update only prints how to register. `project cli unregister` removes the staged copies, so updates stop registering the pages.

| Outcome | Exit | Meaning |
|---|---|---|
| `registered` | 0 | app-core is running and loaded the module |
| `deferred` | 0 | app-core is not running; it loads the module at its next start |
| `skipped` | 0 | app-core is not installed |
| `unconfirmed` | 0 | app-core did not answer in time; wait, then run `project cli register` again |
| `refused`, `failed` | 1 | The message says what to fix (bad manifest, bad `APP_CORE_PORT`, ...) |

`--json` prints `{ ok, status, message }`; a script that needs certainty tests `status`. Module documentation: `packages/app-module-project/README.md`.

## Logs

One file per day, `<registry folder>/logs/YYYY-MM-DD.ndjson` (`~/.config/project/logs/` by default), one JSON object per line: `{ "ts", "level", "msg" }`. The updater writes to the same file in the same format. Print it with `project cli logs` (`--follow` to keep reading), or `project cli update --log`.

Each invocation writes, in order:

| Entry | `msg` |
|---|---|
| the command | `cmd: project <args>` (credentials in URLs are replaced by `***`) |
| the project found | the resolution line also printed on stderr |
| each registry change | `mutation: <what> <name> (<id>)`: names, ids and paths only, never values such as the git field, nor file contents |
| the outcome | `exit <code>`, plus the error code in parentheses when it failed (`exit 1 (PATH_OWNED)`, `USAGE`, `CLI_ERROR`, `UNEXPECTED`), at `error` level |

If the log cannot be written the command still runs and one line `warning: could not write the log (<reason>)` goes to stderr.

## Usage

`project --help` lists the commands. `--project` / `-p <ref>` is accepted anywhere in argv; `--json` prints machine output on stdout. Default target of a command without `<ref>`: `--project`, then `PROJECT_PROJECT`, then the project containing the cwd.

Labels (meta information such as `state::production` or `sandbox`; rules in the SDK README): `project add --label <label>` (repeatable), `project label add|remove <ref> <label>...` (`<ref>` is required; removing a label the project does not have is an error), `project list --label <selector>` (repeatable, AND; `key::value`, `key::*`, `*::value`, `*::*`, or a bare token as shorthand, see the SDK README; wildcards are for filters only, a stored label cannot contain `*`). Quote wildcards, or the shell expands them: bash `--label '*::sandbox' --label 'state::*'`, PowerShell `--label '*::sandbox'` (single quotes), cmd.exe `--label "*::sandbox"`. `list` has a LABELS column, `show` and `resolve` print them, and `--json` of list, show, add, resolve and the other project outputs has `labels` (always an array). Label changes are logged like other mutations (`mutation: label add shop (id) +state::production`). Labels are not inherited by child projects.

Paths are stored, logged and put in `--json` with forward slashes (the same on every platform, for scripts). What people read uses the platform's form: backslashes on Windows (`list`, `show`, `resolve`, `add`, `paths ...`, `remove`, the resolution line on stderr, error messages and the suggested `project add "C:\Users\me\work\shop"`). `project path <ref>` prints the stored form, so `cd "$(project path shop)"` works in any shell.

`project restore <ref> [--recursive]` brings a removed project back with its data (`<ref>` is an id, or a name or alias of a removed project, and is required); `--recursive` also restores the removed projects below it, parents first, all or none. The parent must be live, and a name, alias or path that a live project took in the meantime is an error naming that project. `project list --deleted` lists the removed projects with the date of their removal (`--json`, `--label` work; `labels` is always an array). The change is logged as `mutation: restore project <name> (<id>)`.

Folder name: each project has a slug (kebab-case ASCII, 1 to 20 characters), derived from its name by `add` (`--slug <slug>` to choose), shown by `show` and in `--json`. Its tool folder is `<registry folder>/projects/<id>-<slug>` (`project path` prints it; a legacy `projects/<id>` folder keeps working; two folders for one project is an error naming both, merge them by hand). `project slug [<ref>] <slug>` renames the slug and **moves the folder**: it prints the old and the new folder. Stop the daemons of task, queue and flow first: on Windows the OS refuses to move a folder they hold open, the command then says nothing was changed and which tools may hold it. Renaming the project (`project rename`) never moves the folder. A task, queue or flow build that bundles an older SDK still looks in `projects/<id>`: update them before renaming a folder. The change is logged as `mutation: slug <name> (<id>) <old> -> <new>`.

Importance: `project favorite|unfavorite [<ref>]` and `project priority [<ref>] high|normal|low` order the projects in every list of the other tools (favorites first, then high, normal, low, then the name; `normal` is a project without priority). `show` prints `favorite` and `priority`, `list` has the columns `FAV` (`*`) and `PRIORITY`, in registry order (the CLI never reorders). Logged as `mutation: favorite|unfavorite|priority ...`.

`project remove` requires an explicit `<ref>` (no `--project`, no environment variable, no cwd): a destructive command never acts on an implicit target.

SDK errors are neutral; the CLI adds a `hint:` line with its own flags (`--recursive`, `--new-main`, `--name`) built from the error data, or carried by it (`NoProjectInScopeError.hint`).

stderr always carries one line stating how the registry and project were resolved; stdout stays clean for `--json`.

| Exit code | Meaning |
|---|---|
| 0 | success |
| 1 | `ProjectError` from the SDK, or a failed `cli` command (`error: <message>`) |
| 2 | usage error |
| 70 | unexpected exception (stack printed) |

## Distribution

ONE plain-JavaScript package, no native file: the Go launcher and the three `project-cli-<platform>` packages are gone (a company MDM flags an unsigned executable, and the launcher only did something for `start`, which `project` does not have).

`npm run bundle` (esbuild, needs `BUNDLE_VERSION`, no default) makes `project.cjs` and `project-updater.cjs` (< 500 KB), with the SDK inlined: the published package has no runtime dependency. It also runs `npm run bundle` in `packages/app-module-project` and copies its `dist-module` to `dist-bundle/app-module/`. `ci/scripts/generate-dist-package.sh project:app-module/` (the part after `:` adds `app-module/` to the files) generates `project-cli-dist` (published as `@wadeck-app/project-cli`, with `bin/project.js`, a shim that runs `node project.cjs <args>` for every command) and `copy-bundles.sh` fills it. The pipeline is `.github/workflows/publish.yml`; it refuses a tarball that carries a native file (by name or magic bytes) or an `optionalDependencies`.

| File | Origin |
|---|---|
| `ci/templates/bin-shim.js.tmpl`, `ci/scripts/generate-dist-package.sh` | copied unchanged from the canonical `ci-templates` repo (commit 0d9cc03); `publish.yml` sets `INJECT_BUNDLE_OVERRIDE=1`: the shim tells the bundle its own path through `LAUNCHER_BUNDLE_OVERRIDE`, so the updater finds `project-updater.cjs` and a value leaked by another CLI is replaced instead of warned about. The generated package.json carries `engines.node >=24` |
| `ci/scripts/verify-dist-package.sh` | copied unchanged from `ci-templates` (0d9cc03): the pre-publish guard of `publish.yml` |
| `ci/verify-hooks.sh` | the project hooks of the shared post-publish scripts of `@wadeck-app/shared-cli` (`node_modules/@wadeck-app/shared-cli/ci/verify`, contract in its README): the smoke test, the app-module checks (packaged, first registration explicit, re-registered by an update). `publish.yml` sets `VERIFY_PACKAGE`, `VERIFY_BIN`, `VERIFY_HOOKS` |
| `ci/scripts/copy-bundles.sh` | written here (bundles, app-module, README) |

Platforms: Windows x64, macOS arm64 (Apple silicon) and Linux x64, selected by `PLATFORMS=win32-x64,darwin-arm64,linux-x64` in `publish.yml`. Intel Macs and Linux arm64 are not supported: the shim refuses them with `unsupported platform <platform>-<arch>` before running anything.

Leftover of an older install: an update removes the platform package nested in `project-cli`, but a top-level `@wadeck-app/project-cli-<platform>` of an older global install stays on disk with its unsigned executable. `project cli self-check` (check `Launcher`, the scan of `@wadeck-app/shared-cli`, run next to the package and nested in it) stays ok and prints `[warn] launcher - ... Fix: npm uninstall -g @wadeck-app/project-cli-<platform>`; project deletes nothing.

Install check: after each publish the job `verify-install` installs the published version on Linux, macOS and Windows in a temp environment and runs the shared `verify-install.sh <version>` (install, `--version`, `cli self-check`, then `ci/verify-hooks.sh`: a smoke test, the packaged app-module and the `deferred` outcome of `cli register` with app-core stopped) and `verify-update.sh <version>` (the previous published version updates itself, rolls back, the update right after is refused, updates again; the update must register the app-module). Locally: `VERIFY_PACKAGE=@wadeck-app/project-cli VERIFY_BIN=project VERIFY_HOOKS=$PWD/packages/project-cli/ci/verify-hooks.sh bash node_modules/@wadeck-app/shared-cli/ci/verify/verify-install.sh <version>`.

## Development

`npm run build` then `npm test` from the repo root. Unit tests call `run(argv, io, env, cwd)` in-process; the end-to-end suite spawns the built `dist/main.js` with `XDG_CONFIG_HOME`, `HOME` and `USERPROFILE` redirected to temp dirs (a missing build fails it). `src/packaging.test.ts` builds the bundles with a fake version and checks the generated packages (names, `files`, versions, `npm pack` content). `npm run build-launcher` needs `go` and `bash`.

Tool folders: `project path <ref> --tool <tool> --kind config|data|cache|logs [--ensure]` prints `<project folder>/<tool>/<kind>`; the folder is created only with `--ensure`. `--tool` needs `--kind` (no default), and `--kind`/`--ensure` need `--tool`. Convention: flow content (flows, scripts) lives in `flow/config`, flow state in `flow/data|cache|logs`. `show` has a `tools:` line (the tool folders that exist and their kinds; `tools` in `--json`).

Key: `project key set [<ref>] <KEY>` gives the project a Jira-style key (`TASK`, used by other tools to build ids such as `TASK-1`): 2 to 10 uppercase letters or digits, starting with a letter, unique across projects (a taken key names its holder; a lowercase key is refused with the uppercase form). `project key clear` removes it. `show` prints `key:` (`key` in `--json`), `list` has a `KEY` column. The registry stores the key only: changing or clearing it does not rewrite ids another tool already issued. Logged as `mutation: key set|clear ...`.

Remote: `project remote set [<ref>] --machine <uuid> --id <id> [--name <name>]` says where the same project lives on another machine (`machine` = machine UUID from `machine status`, never a name; `id` = project id there, letters, digits, `_` and inner `-`, 64 characters at most; `name` = display only). `project remote clear` removes it. `show` prints `remote:` (`remote` in `--json`), `list` has a `REMOTE` column (`<name or first 8 of the UUID>/<id>`). A malformed value in `registry.json` stops every command with the field and the way out. Logged as `mutation: remote set|clear ...`.
