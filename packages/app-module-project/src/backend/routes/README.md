# backend/routes

The routes of the module under `/api/modules/project/...`.

- `readRoutes.ts`: reads (project list with filters, detail, tree, deleted ones, options).
- `writeRoutes.ts`: changes (add, rename, labels, paths, parent, remove, restore, ...), each guarded by `http/writeGuard.ts` and logged by `present/mutationLog.ts`.

`importance.test.ts` covers favorite and priority through the write routes. The shared HTTP pieces are in `../http/`.
