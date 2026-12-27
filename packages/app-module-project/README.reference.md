# app-module-project: reference

Summary and install: [README](README.md).

## API

Base `/api/modules/project`. Bodies are JSON objects; an unknown field is a 400. Errors answer `{ error: <code>, message, hint? }`, where `message` is the SDK message followed by what to do. Mutations answer `{ message, project | removed | restored }`.

| Route | Body / query |
|---|---|
| `GET /projects` | `label` (repeatable, AND), `q` (text) |
| `GET /projects/:ref` | detail, with `options` and `forms` for the page |
| `GET /projects/:ref/related` | see Related |
| `GET /tree`, `GET /deleted` | |
| `GET /importance` | none: `{ count, projects: [{ id, name, favorite, priority }] }` in the importance order, nothing else of the registry (for a consumer that only sorts or filters) |
| `GET /health` | update test of app-core-cli, read-only: `registry` parses and is consistent, `trash` parses, `folders` = one data folder per project. `{ ok, checks[] }` |
| `POST /projects` | `name`, `path?`, `aliases?`, `labels?`, `parent?`, `git?`, `virtual?` (201) |
| `PUT /projects/:ref/name` | `name` |
| `PUT /projects/:ref/slug` | `slug`; **moves the project folder**, asks the app-core PIN (`effect: 'sensitive'`: a client without access token gets 401, 403 until `app-core-cli pin set`) (400 invalid slug, 409 two folders for the project or the OS refuses the move because a tool holds it, nothing changed) |
| `POST` / `DELETE /projects/:ref/aliases` | `alias` |
| `POST` / `DELETE /projects/:ref/labels` | `labels` (list or text) |
| `PUT /projects/:ref/parent`, `DELETE` | `parent` |
| `PUT /projects/:ref/git`, `DELETE` | `git` |
| `PUT /projects/:ref/favorite`, `DELETE` | none (mark / unmark) |
| `PUT /projects/:ref/priority` | `priority` (`high`, `normal`, `low`) |
| `POST /projects/:ref/paths` | `path`, `main?` |
| `DELETE /projects/:ref/paths` | `path`, `newMain?` |
| `PUT /projects/:ref/paths` | `from`, `to` (move) |
| `PUT /projects/:ref/main` | `path` |
| `DELETE /projects/:ref` | `recursive?` (needed with children); goes to the trash |
| `POST /deleted/restore` | `ids` (the selection of the Trash table), `option?` (`tree` = with the descendants) |
| `POST /deleted/:ref/restore` | `recursive?` |

Status: 400 invalid, 403 refused origin, 404 unknown (a removed project says it is in the trash), 409 conflict, 415 wrong content type, 422 invalid registry, 503 lock timeout. `?inlineErrors=true` answers a failed read as 200 with `failed`, `httpStatus`, `errorText`; the pages use it so a failing source does not blank the page (a failed change is never answered as data). A form posts its `ref` field; routes accept and ignore it.

### Security of the routes that change something

app-core listens on the loopback only, but a page of another site open in the same browser can still reach it. Every `POST`, `PUT` and `DELETE` is refused unless:

| Rule | Refusal | Against |
|---|---|---|
| `Content-Type: application/json`, even without a body | 415 | cross-site forms and `text/plain` requests (sent without a preflight) |
| `Host` is `127.0.0.1`, `localhost` or `[::1]` (any port) | 403 | DNS rebinding |
| `Origin`, when present, has the same host as `Host` | 403 | requests from another site |

A client that is not a browser sends no `Origin` and passes if it sends the other two. Read routes are unchanged.

## Slots

### Layout of the project page

`/projects/:project` is organised in tabs (`PageTabs`, the selected one is the URL parameter `tab`, so a tab can be linked and survives a reload): **Overview** (the `project:project-panels` slot), **Statistics** (a table with what each module counts for the project, and the modules that could not answer), **Tasks**, **Board** (the `project:project-board` slot, filled by task), **Flows**, **Queue** (what that module says about the project, from the `related` route: `tabs.<module>` of the response, with the reason when a module has nothing or did not answer), **Settings** (identity with the folder name (slug) form, hierarchy, folders, removal). The tool tabs are fixed (task, flow, queue: the `optionalRequires`); a module outside that list appears only in the overview table and the slot. The statistics are the counts the modules send (`count` + `countLabel`, shown as `countText`): they have different units, so there is no chart; per-state or over-time figures need a contract extension on the `related` response.

### What other modules can add to the project page

The detail page embeds three `ExtensionSlot`s. A contributor lists `"requires": { "project": "*" }` (or `optionalRequires` if it works without this module) and adds an `extensionPoints` entry `{ "kind": "widget", "slot": "project:<slot>", "view": ... }`.

| Slot id | Accepted root `$type` | Use |
|---|---|---|
| `project:project-links` | `ButtonLink`, `IconButton`, `Badge` | Links/buttons about the project, in the header |
| `project:project-panels` | `Section`, `Collapsible`, `Badge`, `ButtonLink` | A section about the project |
| `project:project-board` | `Section`, `Collapsible` | The content of the **Board** tab (task: the board configuration); the tab says so when nothing fills it |

Host context: a contribution is rendered with the data of the detail page. Available: `$route.project` (the address segment: id, name or alias) and `$sources.detail.project.*` (`id`, `name`, `aliases`, `labels`, `git`, `parent`, `paths`, ...; see `GET /projects/:ref`). A `$sources` on the contributed node is ignored by app-core: to show data of your own module, use the Related contract below, or a `dslLib` component. Example fixture: `src/backend/__fixtures__/contributor`.

### What this module adds to the pages of others (`optionalRequires`)

`manifest.json` has `"optionalRequires": { "task": "*", "queue": "*", "flow": "*" }` and **never `requires`**: this module works without any of them. A contribution to a module that is not loaded is **inactive** (`GET /api/modules` gives the module a `warnings` list and the extension point an `inactive` reason; app-core logs it once); it activates when the provider loads, even later, and deactivates when it goes away. Nobody is unloaded either way.

Each contribution is a `ButtonLink` to the page of the project, with no `$sources` of its own (a contributed node cannot declare any):

| Slot | Accepts | Host context used | Shown when | Label |
|---|---|---|---|---|
| `task:project-header` | `ButtonLink`, `IconButton`, `Badge` | `$route.project` (8-hex id) | on a project page of task | "Project" |
| `queue:project-header` | `Badge`, `Link`, `ButtonLink` | `$sources.projectScope` = `{ id, name, found }` | `found` is true | `$sources.projectScope.name` |
| `flow:execution-project-header` | `ButtonLink`, `IconButton`, `Badge`, `Link` | `$sources.execution.projectId` / `.projectLabel` | the execution has a `projectId` (old ones do not: no link) | `projectLabel`, else "Project" |
| `flow:executions-project-header` | same | the URL parameter `project` (`$urlParam.project`) | the parameter is present | "Project" |

All four are `ButtonLink` with `size: sm` and `variant: secondary`, like the header links of the hosts (flow: `size: sm, variant: secondary`; task: `size: sm`): at the default size they were 38 px high next to the hosts' 26 px; they now measure 26 px on the fixture pages that replicate the hosts' small links. `ButtonLink` has no no-wrap prop, so a long label (flow: "agent-fleet (92541e63)") can wrap in a narrow row.

The address is built in the view: `to: "$concat('/modules/project/projects/', $route.project)"`. A prop is an expression only when it starts with `$`: `/modules/project/projects/$route.project` is followed as typed. The project page accepts an id, a name or an alias, so `?project=shop` works as well as `?project=<id>`. `$concat(...)` and `$urlParam.<name>` in a node prop (also in a contributed node) need dsl-renderer / dsl-ui 2026.10.31-306 or later; `$urlParam` and `$concat` are **not** available in the `params` or `url` of `$sources`.

**Minimal versions** (pinned by `packages/project-cli/src/lockfile.test.ts`): `@wadeck-app/app-core-cli` and `@wadeck-app/app-core-sdk` 2026.10.31-145-cc2b3d27 (`optionalRequires`, `--link <moduleId>=<folder>` for optional providers, a shell with `$concat`), `@wadeck-app/dsl-ui` and `@wadeck-app/dsl-renderer` 2026.10.31-306-a2da8f4a.

**Independence is guarded**: `src/backend/contributions.test.ts` fails if `manifest.json` gets a `requires`, if `optionalRequires` is not exactly task/queue/flow, if a widget targets a module that is not in `optionalRequires`, if `package.json` lists a provider, or if a link is not built from the host context shown above. `src/backend/optional.integration.test.ts` loads the module in a real app-core without any provider (it loads, warns, works), then loads fixtures of the providers one by one (each activates its contributions; `src/backend/__fixtures__/providers` replicate the slots and the host context of the real pages) and removes one (it deactivates, nothing is unloaded). `app-core-cli check` / `package` print one warning per provider they cannot find and exit 0; `--link task=<folder>` (the folder holds the provider's `dist-module`) validates the root `$type`s against the real slots, which the test does for the fixtures and for the real built modules of task, queue and flow when their repositories are next to this one.

## Related

The contract lives in `@wadeck-app/project-sdk` (`RelatedPanel`, `parseRelatedResponse`, `buildRelatedResponse`, `assertRelatedResponse`, `isModuleUrl`; see its README). A module that has something to say about a project answers `GET /api/modules/<its id>/related/project/<projectId>` (`projectId` = 8-hex id):

```json
{ "title": "Tasks", "count": 3, "countLabel": "open", "truncated": true, "items": [{ "label": "Fix it", "url": "/modules/task/tasks/p/1a2b3c4d/xyz", "subtitle": "open" }], "moreUrl": "/modules/task/tasks/p/1a2b3c4d" }
```

Unknown fields are ignored; a wrong type of a known field, or a `url` / `moreUrl` that is not a `/modules/...` page (external, `//host`, scheme), makes the panel invalid.

| Status the module answers | Meaning | Effect |
|---|---|---|
| 200 | Data | Panel shown, with the count column below and a "partial list" note when `truncated` |
| 404 | No such route | Module left out, not asked again for 60 s |
| 409 | Not applicable to this project (e.g. a virtual project) | Module left out, not asked again for 60 s |
| Other, timeout (2 s), invalid shape | Failure | Warning shown with the module name, asked again at the next request |

In the Related table each panel has a **See all** link (column `seeAllText`) to the provider's `moreUrl`, a `/modules/` page already validated by the SDK; a provider without `moreUrl` gets an empty cell, no link.

| Provider sends | Count column shows |
|---|---|
| `count` and `countLabel` | "{count} {countLabel}", e.g. "3 open" |
| `countLabel` only | "{number of items} {countLabel}" |
| no `countLabel` | the number of items: "{n} items", or "{n} recent items" when `moreUrl` is present ("1 item" / "none" at the edges) |

A `count` without a `countLabel` is **never displayed**, even when it equals the number of items: flow and queue send what needs attention as `count` and recent history as `items`, so a bare number next to a list is ambiguous. `countLabel` stays optional in the SDK contract.

The 60 s memory is in the process, keyed by module id and project id. `GET /projects/:ref/related` asks in parallel only the installed modules that declare `project` in their `requires` or `optionalRequires`, plus the ones this module depends on (its own `optionalRequires`: task, queue, flow); a module that declares nothing is never asked, so it cannot time out on the page (the list comes from `GET /api/modules` of the same server, on `APP_CORE_PORT`, else the port app-core wrote, else 4850). It answers `{ projectId, hasPanels, panels, summary, rows, warnings, emptyText? }`; `panels` is sorted by module id and `warnings` entries are `{ module, text }`, never hidden.

## Verified and not verified

Tests cover every route, validation, concurrency, restore, label selector, the protection of the write routes, corrupted-registry safety, the view keys against the installed dsl-ui, and a real app-core server with a packaged contributor (slots accepted, `related` through the real server, foreign Host/Origin refused). The pages were also driven in a browser by hand (list, filter, detail, add, rename error, remove with confirmation, restore, contributed widgets); that is not automated.

## Source layout

The app-core module "project": the pages of the shared registry (projects, tree, trash, project tabs). The layout of `src` is fixed by `app-core-cli check`: only the folders below.

- `backend/`: routes under `/api/modules/project/`, entry `backend/index.ts`.
- `dsl-views/`: the YAML views (pages, project tabs, contributions to other modules).
- `dsl-scenarios/`: static data to judge the pages without a load.
- `commons/`: types and fixtures shared by views and scenarios.

### dsl-views

The YAML views of the module, declared in `manifest.json`. Every source answers 200 with `errorText` on failure.

Pages (nav):
- `projects-page.yaml`: Projects, filters and the add form.
- `tree-page.yaml`: Tree, the hierarchy of the projects.
- `deleted-page.yaml`: Trash and restore.

Tabs of the project page (`/projects/:project/...`):
- `project-page.yaml`: Overview (links, warnings, parent, contributed panels).
- `project-statistics.yaml`: what each module counts for the project.
- `project-tasks.yaml`, `project-board.yaml`, `project-flows.yaml`, `project-queue.yaml`: tabs fed by the related contract or a slot of the task, flow and queue modules.
- `project-settings.yaml`: every change of the registry entry.

Contributions to other modules' slots:
- `task-project-link.yaml`, `queue-project-link.yaml`: project link in the task and queue headers.
- `flow-execution-project-link.yaml`, `flow-executions-project-link.yaml`: project link on a flow execution and on the executions list.
