# PROJ-39: replicated project registry

One project, one id on every machine. `project` becomes a replicated tool like `task` (see `task` repo, `docs/claude/distribute.md` and `actor.md`).

## Data

| Replicated | Per machine |
|---|---|
| id, name, aliases, slug, key, parent, labels, priority, favorite, git, createdAt, soft delete and restore, `virtual`, `formerIds` | paths and main path, `remote` |

- `registry.json` keeps its shape (`schemaVersion` 1, new fields additive): readers (`task`, `flow`, `queue`) change nothing.
- `virtual: true` marks a project created without a folder, to tell it apart from a project with no folder on this machine yet.

## Writes

- Each mutation of a replicated field is one message `project <op>` applied by every machine's actor `project` (shipped with `project-cli`), in log order. Path and remote writes stay local and direct.
- The sender generates the id and it travels in the message.
- Name, alias and key uniqueness is decided by log order: the later write is refused.
- Opt-in per machine, off by default, turned on after the migration.
- The machine client is not a dependency of `project-sdk`: operations are pure there, the sender and actor live outside it.

## `project add`

| Case | Result |
|---|---|
| A known project of the same name has no folder here | the folder is attached to it, same id |
| Same `git`, other name | refused, the message names the project to attach to |
| Unknown | new project, replicated |

## Migration (once per machine, by hand, owner approval)

1. Every machine updated, writers stopped, copy of the whole registry folder kept.
2. Canonical id per project, matched by name: the yoga6 id; a project absent from yoga6 keeps its id.
3. Rename `projects/<old>-<slug>`, rewrite `registry.json`, `parent`, `deleted_projects.json` and the references below.
4. Record the old id in `formerIds`: `-p <old>` and old page addresses keep resolving.
5. Task data is renamed, not merged: data that differs between machines is a `task` matter (TASK-135).

## Inventory of what is keyed by the id

Measured on yoga6 (19 live, 529 deleted projects):

| Place | Use | On id change | Owner |
|---|---|---|---|
| `~/.config/project/projects/<id>-<slug>/` | data and config of every tool | rename | project |
| `registry.json` (`id`, `parent`) | registry | rewrite | project |
| `~/.config/queue/subscribers.yml` | `when: payload.projectId=<id>` (machine-factory) | rewrite, else silently stops matching | queue / subscriber author |
| `~/.config/queue/wal.ndjson`, `history/` | events not yet delivered, past events | to confirm | queue |
| `~/.config/flow/executions/`, `worker-sources.json` | running and paused flows, worker sources | to confirm | flow |
| `~/.config/task/actor/*.json`, task files | recorded event payloads | history, to confirm | task |
| `machine/log`, tool logs, app-core module cache | history, generated | leave | none |

Not measured: mac-m2, thinkcentre, midgard2, pc-wfollonier; sandbox source options and allow entries (machine).

## Order of work

1. SDK: operation catalogue (apply a mutation from its data), `virtual`, `formerIds` resolution.
2. `project add` attach rule.
3. Actor and sender, switched off by default.
4. Allow manifest (signature by the owner), then migration, then opt-in.
