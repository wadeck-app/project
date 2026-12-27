# project

Shared project registry (`project-sdk`), its CLI (`project-cli`) and the app-core module (`app-module-project`). Inventory: [CODEMAP.md](CODEMAP.md).

## Code layout (LAYOUT-1..5, coordinator `code-layout.md`)

- New code goes in the folder of its category under the package `src`; no flat list of files; split a folder above ~12 code files; tests next to their code.
- Update that folder's `README.md` (one line per file) and `CODEMAP.md` in the same commit.
- Moving files: `git mv`, imports updated, no logic edit in a move commit, one package and one category per commit. Check paths computed from `import.meta.url` (they break silently one level down).
- `app-module-project/src` allows only `backend`, `dsl-views`, `dsl-components`, `dsl-forks`, `dsl-scenarios`, `commons`, and no `.md` at its root or in `dsl-views`: its layout notes live in `packages/app-module-project/README.reference.md`.

## CLI development workflow

- Build and test: `npm run build`, `npm test` (the CLI end-to-end tests need the build first). `npm ci` first in a fresh checkout.
- Update the dev app-core (4860, never prod): `app-core-cli install-local packages/app-module-project`; undo with `--revert`.
- Lint: `violations check` must print 0 violations.
- A local `npm test` can end with "THE TEST RUN CHANGED THE REAL CONFIGURATION FOLDER" when another agent uses the `project` registry at the same time: tests passed, CI decides.
