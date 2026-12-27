import { InvalidPriorityError } from '../errors.js';
import { PROJECT_PRIORITIES, type ProjectPriority, compareProjectsByImportance, isProjectPriority, priorityOf } from './projectPriority.js';
import { resolveReference } from '../identity/references.js';
import type { Project } from '../types.js';
import { type MutationOptions, updateRegistry } from '../registry/update.js';

// The pure part (levels, order) lives in projectPriority.ts so that reading the registry can use it without importing the write path.
export { PROJECT_PRIORITIES, type ProjectPriority, compareProjectsByImportance, isProjectPriority, priorityOf };

/** Marks a project as favorite, or not. `false` removes the field (the registry stays as it was before favorites). */
export function setFavorite(registryDir: string, ref: string, favorite: boolean, options: MutationOptions = {}): Promise<Project> {
  return updateRegistry(
    registryDir,
    (registry) => {
      const project = resolveReference(registry, ref);
      if (favorite) {
        project.favorite = true;
      } else {
        delete project.favorite;
      }
      return { result: project };
    },
    options,
  );
}

/** Sets the priority of a project. `normal` removes the field. Any other value than high, normal or low is refused before anything is written. */
export function setPriority(registryDir: string, ref: string, priority: ProjectPriority, options: MutationOptions = {}): Promise<Project> {
  if (!isProjectPriority(priority)) {
    return Promise.reject(
      new InvalidPriorityError(`'${String(priority)}' is not a priority: use one of ${PROJECT_PRIORITIES.join(', ')} (normal is the one of a project that has none)`, { priority: String(priority) }),
    );
  }
  return updateRegistry(
    registryDir,
    (registry) => {
      const project = resolveReference(registry, ref);
      if (priority === 'normal') {
        delete project.priority;
      } else {
        project.priority = priority;
      }
      return { result: project };
    },
    options,
  );
}
