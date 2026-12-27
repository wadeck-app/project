# backend

The server side of the module: routes under `/api/modules/project/`.

- `index.ts`: entry, called once at load with the module context; registers every route.
- `appCore.ts`: base URL of the app-core this module runs in (port rules of the SDK).
- `health.ts`: the health route and its checks (registry readable and valid).
- `http/`: request, body, errors, write guard, answer types.
- `routes/`: read and write routes.
- `present/`: rows, counts, options for the views; mutation log.
- `related/`: asking the other modules what they hold about a project.
- `testing/`: test kits and whole-module tests.
- `__fixtures__/`: stand-ins of other modules used by `testing/`.
