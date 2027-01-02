# PROJ-39: replicated project registry

One project, one id on every machine. `project` becomes a replicated tool like `task` (see `task` repo, `docs/claude/distribute.md` and `actor.md`).

## Data

| Replicated | Per machine |
|---|---|
| id, name, aliases, slug, key, parent, labels, priority, favorite, git, createdAt, soft delete and restore, `virtual`, `formerIds` | paths and main path, `remote` |

- `registry.json` keeps its shape (`schemaVersion` 1, new fields additive).
- `flow` and `queue` compare ids themselves: they must resolve former ids (`findProjectById`) and be released before the migration.
- `virtual: true` marks a project created without a folder, to tell it apart from a project with no folder on this machine yet.

## Writes

- Each mutation of a replicated field is one message `project <op>` applied by every machine's actor `project` (shipped with `project-cli`), in log order. Path and remote writes stay local and direct.
- The sender generates the id and it travels in the message.
- Name, alias and key uniqueness is decided by log order: the later write is refused.
- Every stamp (time, author, ids) comes from the message, never from the applying machine; redelivery is idempotent by state (lessons of `task`).
- Actors have separate queues: a `task` message may arrive before the `project add` it depends on (to settle with `task-owner`).
- Opt-in per machine, off by default, turned on after the migration.
- The machine client is not a dependency of `project-sdk`: operations are pure there; the sender is `project-replication`, the actor is in `project-cli`.
- The sender tries the write on a copy of the registry first (same refusals as a local write).

## `project add`

| Case | Result |
|---|---|
| A known project of the same name has no folder here | the folder is attached to it, same id |
| Same `git`, other name | refused, the message names the project to attach to |
| Unknown | new project, replicated |

## Migration (once per machine, by hand, owner approval)

1. Every machine updated (`project`, `flow`, `queue`), writers stopped, `queue` drained then stopped, no actor message pending, copy of the whole registry folder kept.
2. Canonical id per project, matched by name: the yoga6 id; a project absent from yoga6 keeps its id.
3. Rename `projects/<old>-<slug>`, rewrite `registry.json`, `parent`, `deleted_projects.json` and the references below.
4. Record the old id in `formerIds`: `-p <old>` and old page addresses keep resolving.
5. Task data is renamed, not merged: data that differs between machines is a `task` matter (TASK-135).
6. Projects that exist on one machine only (thinkcentre `todo`, `test-remote`; mac-m2 `flow-probe`) are published once, on their machine, after opt-in: `project replication publish -p <name>` (parent first).
7. `flow` workers and daemons restarted.

Released for former ids: `queue-cli` 2027.1.2-415-fb0dbde3 or later, needed on every machine (yoga6 only so far). It reads rows stored under an old id, so `queue` need not be drained; `when:` conditions naming an old id are still rewritten by hand.

## Inventory of what is keyed by the id

Measured on yoga6 (19 live, 529 deleted projects):

| Place | Use | On id change | Owner |
|---|---|---|---|
| `~/.config/project/projects/<id>-<slug>/` | data and config of every tool | rename | project |
| `registry.json` (`id`, `parent`) | registry | rewrite | project |
| `~/.config/queue/subscribers.yml` | `when: payload.projectId=<id>` (machine-factory) | rewrite, else silently stops matching | queue / subscriber author |
| `~/.config/queue/wal.ndjson`, `history/` | events not yet delivered, past events | see below | queue |
| `~/.config/flow/executions/`, `worker-sources.json` | running and paused flows, worker sources | see below | flow |
| `~/.config/task/actor/*.json`, task files | recorded event payloads | see below | task |
| `machine/log`, tool logs, app-core module cache | history, generated | leave | none |

Answers of the owners:

| Owner | On id change |
|---|---|
| machine | nothing keyed by the id; allow entries use the name |
| queue | rewrite `when:` filters; drain `wal.ndjson` and `dlq.ndjson`; leave history |
| flow | executions, paused snapshots and `worker-sources.json` (a renamed project would run unconfined): fixed in flow through the SDK (FLOW-127), no data rewrite |
| task | `last-project.json`, migration journals and id maps; rename with no pending message |

yoga6 ids do not change. Not measured: midgard2, pc-wfollonier (left out by the user).

## Order of work

1. SDK: operation catalogue (apply a mutation from its data), `virtual`, `formerIds` resolution.
2. `project add` attach rule.
3. Actor and sender, switched off by default.
4. Allow manifest (signature by the owner), then migration, then opt-in.
