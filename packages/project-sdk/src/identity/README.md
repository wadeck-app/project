# identity

How a project is named, referred to and found: ids, slugs, keys, parent chain, `--project` resolution, and where an action comes from.

- `ids.ts`: shape of a project id (8 lowercase hex chars).
- `qualifiedId.ts`: `<project>/<id>`, how a tool refers to an id of another project.
- `slug.ts`: folder-name form of a project name.
- `projectSlug.ts`: sets the slug of a project and moves its folder.
- `projectKey.ts`: validation of the project key (`TASK`, `SHOP2`).
- `chain.ts`: ancestors of a project, root first (fails on a dangling parent or a cycle).
- `references.ts`: resolves a `--project` reference (name, alias, id, unique id prefix) with suggestions.
- `resolution.ts`: the project owning a folder (deepest registered path) and the scope of a call.
- `projectOption.ts`: takes `-p` / `--project` out of CLI arguments the same way for every tool.
- `origin.ts`: where a cross-project action comes from, as recorded in history and events.

Tests sit next to the file they cover (`chainTree.test.ts` covers the tree built from chains).
