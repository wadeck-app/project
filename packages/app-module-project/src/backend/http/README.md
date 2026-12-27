# backend/http

The HTTP layer shared by every route: request shape, body parsing, errors, write guard and the answer types.

- `routeKit.ts`: the parts of a request the routes read, and how a route is declared.
- `request.ts`: query parameters (given at most once, empty means absent).
- `body.ts`: declarative body fields (`string`, `string?`, `strings?`, `boolean?`, `ignored?`) and their validation.
- `httpError.ts`: `RequestError` and the translation of SDK errors into status, message and fix.
- `writeGuard.ts`: refuses writes that do not come from the local machine.
- `responses.ts`: the answers the views read, one type per route (re-exported by `commons/dsl-types.ts`).

Tests sit next to the file they cover.
