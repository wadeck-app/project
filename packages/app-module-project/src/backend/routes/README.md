# backend/routes

The routes of the module under `/api/modules/project/...`.

- `readRoutes.ts`: reads (project list with filters, detail, tree, deleted ones, options) and `findLive`.
- `writeRoutes.ts`: changes (add, rename, labels, paths, parent, remove, restore, ...), each logged by `present/mutationLog.ts`; the write guard is applied by `http/routeKit.ts`.

`importance.test.ts` covers favorite and priority through the write routes. The shared HTTP pieces are in `../http/`.
