# commands

One file per CLI command, grouped by what the command does. `index.ts` lists them in help order.

- `read/`: commands that only read (list, show, resolve, path).
- `lifecycle/`: add, remove, restore.
- `edit/`: rename, slug, alias, key, label, parent, git.
- `attributes/`: paths, importance and priority, remote.
- `replication/`: status, allow manifest and one-time id adoption and publication of the registry replication.
- `self/`: the CLI and its app-core registration.
- `index.ts`: the `COMMANDS` array, in help order.

A new command goes in the folder matching its category and is added to `index.ts`.
