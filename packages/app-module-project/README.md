# app-module-project

app-core module `project`: pages to browse and change the shared project registry (`<XDG_CONFIG_HOME or ~/.config>/project`). It is the only UI that writes the registry, always through `@wadeck-app/project-sdk` (lock, atomic write, validation), so every change is as safe as one made with the `project` command. Each change is also logged in the daily log of the registry folder.

It is shipped inside the `project` CLI package. The first registration in app-core is explicit: run `project cli register` once (see `packages/project-cli/README.md`); updates then keep it current, `project cli unregister` removes it.

Scripts: `npm run check` (layout and manifest), `BUNDLE_VERSION=<v> npm run bundle` (packages into `dist-module`), `npm test`.

## Pages

| Menu | Path | Content |
|---|---|---|
| Projects | `/projects` | Table (id, name, aliases, parent, labels, main path, virtual marker), label-selector filter, text filter, add form |
| Tree | `/tree` | Hierarchy, children indented under their parent |
| Trash | `/deleted` | Removed projects, restore form |
| (route) | `/projects/:project` | Detail of one project (`:project` = id, name or alias) and all its changes |

The label filter takes the syntax of `project list --label` (`key::value`, wildcard `state::*`); an invalid selector is shown on the page. The page UI takes one selector; the API accepts several.

## Reference

Full reference (everything below the summary): [README.reference.md](README.reference.md).
