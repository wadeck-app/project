# app-module

How the CLI ships and registers the project app module (the pages in app-core) next to itself.

- `AppCoreRegistration.ts`: module id app-core knows the module by, and the registration calls toward the running app-core.
- `appModuleStaging.ts`: staged copies of the module under `<registry folder>/app-module/<version>/`.
- `registerAfterUpdate.ts`: re-registers the module after a CLI update when the user had registered it.
- `ownBundle.ts`: name of the bundle this CLI is shipped as, to tell its own launcher override from a leaked one.

Tests sit next to the file they cover.

`appModuleManifest.ts` stays at the `src` root on purpose: it finds the packaged manifest relative to its own folder (bundle, `dist`, `src`), so moving it one level down would break the source-checkout lookup.
