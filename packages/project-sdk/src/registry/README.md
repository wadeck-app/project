# registry

How the registry is stored and changed on disk: location, reading, validated locked writes, per-project tool folders and config layers.

- `registryDir.ts`: default registry directory (`$XDG_CONFIG_HOME/project`, else `<home>/.config/project`).
- `registryIo.ts`: load/save `registry.json` and `deleted_projects.json` (schemaVersion, no lock on read).
- `atomicWrite.ts`: partial-write-proof file write (temp file, fsync, rename, Windows retry).
- `lock.ts`: the registry lock file (exclusive create, stale detection, wait).
- `update.ts`: the only write path: lock, load, change, validate, atomic write.
- `validate.ts`: full validation run before every write.
- `toolDirs.ts`: the folder of a project under `projects/` and the per-tool sub-folders.
- `config.ts`: global and per-project config layers and their scope rules.

Tests (`*.test.ts`) sit next to the file they cover.
