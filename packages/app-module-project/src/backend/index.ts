import type { ModuleContext } from '@wadeck-app/app-core-sdk';
import { registerHealthRoute } from './health.js';
import { registerReadRoutes } from './routes/readRoutes.js';
import { registerRelatedRoute } from './related/relatedRoute.js';
import { createRouteKit } from './http/routeKit.js';
import { registerWriteRoutes } from './routes/writeRoutes.js';

/**
 * backendEntryPath target declared by app-core-cli: called once at module load with the module context.
 * Routes become /api/modules/project/<subPath> and are removed automatically on unload.
 */
export default function (ctx: ModuleContext): void {
  const kit = createRouteKit(ctx);
  registerReadRoutes(kit);
  registerWriteRoutes(kit);
  registerRelatedRoute(kit);
  registerHealthRoute(kit);
}
