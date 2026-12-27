# e2e

Tests that cover the CLI as a whole (built `dist/main.js`, the bundle, the CI hooks, the repository) rather than one source file. They need `npm run build` first.

- `e2e.test.ts`: end-to-end runs of the built CLI (failures, isolation, lock wait, log following, updater stand-ins).
- `isolation.test.ts`: a run never touches the real configuration folder.
- `realConfigIsolation.test.ts`: the test setup that redirects the real configuration folder.
- `nativePaths.test.ts`: paths shown natively to people, stored with forward slashes for scripts and logs.
- `logging.test.ts`: the invocation log written by a real run.
- `packaging.test.ts`: the bundle built by `ci/scripts/bundle.ts`.
- `binShim.template.test.ts`: the launcher shim template of `ci/templates`.
- `verifyHooks.test.ts`: the post-publish hooks `ci/verify-hooks.sh`.
- `workflow.test.ts`: the GitHub workflow files.
- `lockfile.test.ts`: `package-lock.json` consistency.

Paths to `dist/`, `ci/` and the repository root are computed from this folder: keep them in step when moving a test.
