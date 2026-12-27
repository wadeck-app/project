# commands/read

Commands that only read the registry.

- `list.ts`: lists the registered projects (filters, deleted ones, labels).
- `show.ts`: one project: aliases, parent chain, paths, git, tool folders.
- `resolve.ts`: which project is in scope and why.
- `path.ts`: folder of a project in the registry, or of one of its tools.

`read.test.ts` covers these four.
