# actor

The receiving side of the replication: `project-actor.cjs` (entry `../project-actor-entry.ts`), run by `machine` as the actor `project`. It writes only on a machine that opted in (`<registry>/replication.json`). Not declared on any machine yet: see `.claude/plans/2027-01-02_replicated-project-registry.md`.

- `protocol.ts`: the lines exchanged with `machine`.
- `runActor.ts`: applies each message and answers `applied`, `refused`, `unavailable` (delivered again) or `failed`.
- `selfCheck.ts`: `--self-check`.
