# app-module

How the CLI ships and registers the project app module (the pages in app-core) next to itself.

- `AppCoreRegistration.ts`: module id app-core knows the module by, and the registration calls toward the running app-core.
- `appModuleManifest.ts`: where the packaged `manifest.json` of the module can be (bundle layout, sibling package).
- `appModuleStaging.ts`: staged copies of the module under `<registry folder>/app-module/<version>/`.
- `registerAfterUpdate.ts`: re-registers the module after a CLI update when the user had registered it.
- `ownBundle.ts`: name of the bundle this CLI is shipped as, to tell its own launcher override from a leaked one.

Tests sit next to the file they cover.
