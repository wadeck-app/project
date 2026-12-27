import { InvalidIdError } from '../errors.js';
import { isIdLike } from '../identity/ids.js';

/** Id of the project module in app-core. The pages below are the ones of its manifest.json (a test of the module keeps them equal). */
export const PROJECT_MODULE_ID = 'project';

/** The pages of the project module as app-core serves them (`/modules/<module id>/<page path>`): link to them, never hard-code them. */
export const PROJECT_PAGE_PATHS = {
  list: '/modules/project/projects',
  tree: '/modules/project/tree',
  deleted: '/modules/project/deleted',
} as const;

/** The page of one project (where it is edited), from its id. A name or an alias is refused: it would make a link to nowhere. */
export function projectPagePath(projectId: string): string {
  if (!isIdLike(projectId)) {
    throw new InvalidIdError(`'${projectId}' is not a project id (8 lowercase hex characters); resolve the project first and pass its id`);
  }
  return `${PROJECT_PAGE_PATHS.list}/${projectId}`;
}
