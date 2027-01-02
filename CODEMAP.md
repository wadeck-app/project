# CODEMAP

Quick inventory of the project repo: the shared project registry, its CLI and its app-core module. Every folder under a package `src` has a `README.md` (the app module's `src` cannot: see `packages/app-module-project/README.reference.md`).

## Packages

| Package | What | Entry |
|---|---|---|
| `packages/project-replication` | sending side of the replication: the SDK write functions, sent to every machine when replication is on (private, bundled) | `src/index.ts` |
| `packages/project-sdk` | registry on disk, resolution, mutations, contracts (`@wadeck-app/project-sdk`) | `src/index.ts` |
| `packages/project-cli` | the `project` command and its background updater | `src/main.ts`, `src/project-updater-entry.ts` |
| `packages/app-module-project` | app-core module: pages, routes, views | `src/backend/index.ts`, `manifest.json` |

## Concept -> where

| Concept | Path |
|---|---|
| Registry file, load/save, atomic write, lock | `project-sdk/src/registry/` |
| The one write path (lock, change, validate, write) | `project-sdk/src/registry/update.ts` |
| Validation before every write | `project-sdk/src/registry/validate.ts` |
| Config layers, per-project tool folders | `project-sdk/src/registry/config.ts`, `toolDirs.ts` |
| Project id, slug, key, parent chain | `project-sdk/src/identity/` |
| `--project` / `-p` resolution, project of a folder | `project-sdk/src/identity/references.ts`, `resolution.ts`, `projectOption.ts` |
| Origin of a cross-project action | `project-sdk/src/identity/origin.ts` |
| Folders of a project (canonical form, ownership, mutations) | `project-sdk/src/paths/` |
| Names, aliases, labels, selectors | `project-sdk/src/labels/` |
| Add, rename, parent, favorite, priority | `project-sdk/src/projects/` |
| A change of the registry as data (replication) | `project-sdk/src/operations/` |
| Soft delete, restore | `project-sdk/src/lifecycle/` |
| Remote (same project on another machine), related-panels contract | `project-sdk/src/external/` |
| Every SDK error and its fix message | `project-sdk/src/errors.ts` |
| CLI parsing, dispatch, help, exit codes | `project-cli/src/cli-core/` |
| A CLI command | `project-cli/src/commands/<category>/` (`index.ts` lists them) |
| Lock wait, update notice, invocation log | `project-cli/src/notices/` |
| App module shipped with the CLI, registration after update | `project-cli/src/app-module/` |
| Replication actor (receiving side) | `project-cli/src/actor/` |
| Background updater | `project-cli/src/updater/` |
| Whole-CLI, bundle, workflow tests | `project-cli/src/e2e/` |
| Bundle build | `project-cli/ci/scripts/bundle.ts` |
| Routes of the app module | `app-module-project/src/backend/routes/` |
| Request/body/error/write guard, answer types | `app-module-project/src/backend/http/` |
| Rows and texts shown by the views | `app-module-project/src/backend/present/` |
| Asking task, flow, queue about a project | `app-module-project/src/backend/related/` |
| YAML pages and project tabs | `app-module-project/src/dsl-views/` |
| Test kits, real-server tests | `app-module-project/src/backend/testing/` |
| Extension points exposed to other modules | `app-module-project/manifest.json` (`expose`), `README.md` |
| Real-config-folder guard for tests | `test-support/` |
| Violations rules config | `.violations/config.ts` |

## Commands

- Build: `npm run build`; test: `npm test` (the CLI end-to-end tests need the build first); bundle: `npm run bundle`.
- Module check: `app-core-cli check packages/app-module-project`; install on the dev app-core: `app-core-cli install-local packages/app-module-project`.
- Lint: `violations check`.

## Where new code goes

New code lands in the folder of its category and updates that folder's `README.md` and this file in the same commit.
