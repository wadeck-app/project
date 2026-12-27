# @wadeck-app/project-sdk

Zero-dependency SDK for the shared "project" concept of the task, flow and queue CLIs: registry, reference resolution, per-project config/data folders. ESM + CJS, node >= 24. No console output, no `process.exit`: plain functions, plain data, errors thrown.

Every I/O function takes an explicit `registryDir` (no hidden global). `defaultRegistryDir(env, home?)` gives `$XDG_CONFIG_HOME/project`, else `<home>/.config/project` (`home` defaults to `os.homedir()`; pass it in tests).

## Registry layout

```
<registryDir>/
  registry.json            { schemaVersion: 1, projects: Project[] }
  deleted_projects.json    { schemaVersion: 1, projects: (Project & { deletedAt })[] }
  registry.lock            write lock (pid, token, host, createdAt); stale after 30 s without touch
  projects/<id>-<slug>/<tool>/{config,data,cache,logs}/
```

`Project = { id, name, slug?, aliases, parent?, paths: { path, main }[], git?, labels?, createdAt }`. Paths are stored normalized (absolute, forward slashes, uppercase drive letter on Windows).

## Project folder and slug

- `slug`: kebab-case ASCII, 1 to 20 chars (`^[a-z0-9]+(-[a-z0-9]+)*# @wadeck-app/project-sdk

Zero-dependency SDK for the shared "project" concept of the task, flow and queue CLIs: registry, reference resolution, per-project config/data folders. ESM + CJS, node >= 24. No console output, no `process.exit`: plain functions, plain data, errors thrown.

Every I/O function takes an explicit `registryDir` (no hidden global). `defaultRegistryDir(env, home?)` gives `$XDG_CONFIG_HOME/project`, else `<home>/.config/project` (`home` defaults to `os.homedir()`; pass it in tests).

## Registry layout

```
<registryDir>/
  registry.json            { schemaVersion: 1, projects: Project[] }
  deleted_projects.json    { schemaVersion: 1, projects: (Project & { deletedAt })[] }
  registry.lock            write lock (pid, token, host, createdAt); stale after 30 s without touch
  projects/<id>-<slug>/<tool>/{config,data,cache,logs}/
```

`Project = { id, name, slug?, aliases, parent?, paths: { path, main }[], git?, labels?, favorite?, priority?, createdAt }`. `favorite` (true, else absent) and `priority` (`high` or `low`, else absent = normal) are optional and not part of the registry format version (schemaVersion stays 1; an older SDK ignores them and keeps them when it rewrites the file). `compareProjectsByImportance(a, b)` is THE order of every project list (favorites, then high/normal/low, then name without case, then id); `setFavorite(registryDir, ref, boolean)` and `setPriority(registryDir, ref, 'high'|'normal'|'low')` write under the registry lock (`false` and `normal` remove the field; an unknown level is `InvalidPriorityError` naming the accepted ones); `PROJECT_PRIORITIES`, `isProjectPriority`, `priorityOf` (normal by default). No event is raised by a change. (Slug: `validateSlug`, error `InvalidSlugError`). `addProject` stores `slugify(name)` (or `slug` when given); a registry without slugs stays valid.
- `projectDir(registryDir, id)` reads the disk: the one entry of `projects/` equal to `<id>` (legacy layout) or starting with `<id>-`. None: the path to create, `<id>-<slug>` (slug of registry.json, else `slugify(name)`), `<id>` alone when that is empty or the id is not in the registry. Two or more: `ProjectDirAmbiguousError` naming both, merge by hand (a link named `<id>` counts as a second entry). `projectToolDir` and `getConfigLayers` go through it, so they read the disk too (`getConfigLayers` takes the slugs from the registry it is given).
- `renameSlug(registryDir, ref, slug, { lock? })` moves the folder to `<id>-<slug>` under the registry lock and returns `{ project, from, to, moved, unchanged }`. Same slug with a folder already named so: no-op. Folder missing: registry only. OS refusal of the move (`EBUSY`, `EPERM`, `EACCES`, `ENOTEMPTY`, a daemon of task, queue or flow holds files there): `ProjectFolderInUseError`, nothing changed. Registry write failing after the move: folder moved back, `SlugRenameFailedError`. Renaming the project (`renameProject`) never moves the folder; folders of removed projects are not moved.
- A tool built with an SDK older than this layout keeps using `projects/<id>`: stop it and update it before renaming a folder.

## Reference

Full reference (everything below the summary): [docs/reference.md](docs/reference.md).
