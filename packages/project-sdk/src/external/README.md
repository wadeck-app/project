# external

What a project says about, or receives from, things outside the registry: the same project on another machine and the contract of the "related" panels of other modules.

- `projectRemote.ts`: sets or removes the remote of a project (machine UUID, project id there, display name).
- `remoteCheck.ts`: validation of a remote reference (UUID shape, id rule, name).
- `related.ts`: the contract a module answers on `GET /api/modules/<id>/related/project/<projectId>` (build, parse, assert).

Tests sit next to the file they cover.
