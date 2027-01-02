# operations

Changes of the replicated part of the registry as data, for the replication between machines.

- `operation.ts`: `ProjectOperation`, one change with every value the sender decided (ids, dates).
- `applyOperation.ts`: writes one operation through the normal write functions; a second delivery changes nothing.
- `wire.ts`: the message of an operation (`project <op> -v 1` + JSON on stdin), in both directions.
- `replication.ts`: the opt-in of this machine (`<registry>/replication.json`).

Tests sit next to the file they cover.
