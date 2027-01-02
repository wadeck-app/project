# operations

Changes of the replicated part of the registry as data, for the replication between machines.

- `operation.ts`: `ProjectOperation`, one change with every value the sender decided (ids, dates).
- `applyOperation.ts`: writes one operation through the normal write functions; a second delivery changes nothing.

Tests sit next to the file they cover.
