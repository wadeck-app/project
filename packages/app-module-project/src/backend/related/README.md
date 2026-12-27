# backend/related

The Related and tool tabs of the project page: asking the other modules what they hold about a project.

- `related.ts`: asks each installed module that depends on project (`GET /api/modules/<id>/related/project/<projectId>`), with a timeout per module and a cache of the modules that answered 404/409.
- `relatedRoute.ts`: the route of the module that returns the panels (and the tools that get a tab).

Tests sit next to the file they cover.
