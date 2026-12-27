# backend/testing

Test kits and the tests that span the whole module. Nothing here is shipped.

- `testKit.ts`: a module context that records the routes, `call` runs one like app-core's router; temp registry world.
- `serverKit.ts`: helpers for tests that run a real app-core (`app-core-cli dev`) in a temp config folder on a free port.
- `fakeAppCore.ts`: a fake app-core: installed modules and what each answers on the related route.
- `vitest.setup.ts`: this module's own sandbox on top of the shared one (registry folder for `app-core-cli dev`).
- `sandbox.test.ts`: tests and routes only write in the temp registry.
- `views.test.ts`: `manifest.json`, the YAML views, the trash restore action.
- `contributions.test.ts`: independence from task, queue and flow, and the widgets the module contributes.
- `menuHighlight.test.ts`: a page of the module always highlights a menu entry; SDK page paths equal the manifest ones.
- `optional.integration.test.ts`: contributions to task, queue and flow when the providers are absent or go away.
- `realServer.integration.test.ts`: the packaged module through a real app-core server.

Fixtures are in `../__fixtures__/`.
