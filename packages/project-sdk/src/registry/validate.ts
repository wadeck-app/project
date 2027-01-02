import { remoteProblem } from '../external/remoteCheck.js';
import { getChain } from '../identity/chain.js';
import { InvalidPathError, RegistryInvalidError } from '../errors.js';
import { isIdLike } from '../identity/ids.js';
import { type LabelKind, normalizeLabel } from '../labels/labels.js';
import { assertDirectory, normalizePath, pathKey, toNativePath } from '../paths/paths.js';
import type { Project, Registry } from '../types.js';
import { describeProject } from '../projects/projects.js';
import { validateProjectLabels } from '../labels/projectLabels.js';
import { realPathKey } from '../paths/realPath.js';
import { PROJECT_PRIORITIES, isProjectPriority } from '../projects/projectPriority.js';
import { validateKey } from '../identity/projectKey.js';
import { validateSlug } from '../identity/slug.js';

export interface ValidateOptions {
  /** default false. true: every registered path must exist as a directory; an array: only the paths with these keys (see pathKey). */
  checkPaths?: boolean | readonly string[];
}

function describe(project: Project): string {
  return `project ${describeProject(project)}`;
}

function checkLabel(project: Project, kind: LabelKind, label: string): void {
  let normalized: string;
  try {
    normalized = normalizeLabel(label, kind);
  } catch (error) {
    throw new RegistryInvalidError(`${describe(project)}: ${(error as Error).message}; rename it with the project command`);
  }
  if (normalized !== label) {
    throw new RegistryInvalidError(`${describe(project)}: ${kind} '${label}' must be stored lowercase and trimmed ('${normalized}'); rename it with the project command`);
  }
}

function checkIdentity(project: Project): void {
  if (!isIdLike(project.id)) {
    throw new RegistryInvalidError(
      `${describe(project)} has id '${project.id}', which is not 8 lowercase hex characters; ids are generated and immutable, restore the entry from a backup`,
    );
  }
  for (const former of project.formerIds ?? []) {
    if (!isIdLike(former)) {
      throw new RegistryInvalidError(`${describe(project)} has the former id '${former}', which is not 8 lowercase hex characters; remove it from 'formerIds'`);
    }
  }
  checkLabel(project, 'name', project.name);
  project.aliases.forEach((alias) => checkLabel(project, 'alias', alias));
  validateProjectLabels(project);
  if (project.favorite !== undefined && typeof project.favorite !== 'boolean') {
    throw new RegistryInvalidError(`${describe(project)}: favorite must be true or false; set it with the project favorite command`);
  }
  if (project.priority !== undefined && !isProjectPriority(project.priority)) {
    throw new RegistryInvalidError(`${describe(project)}: priority '${String(project.priority)}' is not one of ${PROJECT_PRIORITIES.join(', ')}; set it with the project priority command`);
  }
  if (project.remote !== undefined) {
    const problem = remoteProblem(project.remote);
    if (problem !== undefined) {
      throw new RegistryInvalidError(`${describe(project)}: remote is not valid: ${problem}; fix it with 'project remote set' or drop it with 'project remote clear'`);
    }
  }
  if (project.key !== undefined) {
    try {
      validateKey(project.key);
    } catch (error) {
      throw new RegistryInvalidError(`${describe(project)}: ${(error as Error).message}; set a valid one with 'project key set' or drop it with 'project key clear'`);
    }
  }
  if (project.slug !== undefined) {
    try {
      validateSlug(project.slug);
    } catch (error) {
      throw new RegistryInvalidError(`${describe(project)}: ${(error as Error).message}; set a valid one with the project slug command`);
    }
  }
}

function checkLabelsUnique(projects: Project[]): void {
  const owners = new Map<string, Project>();
  for (const project of projects) {
    for (const label of [project.id, ...(project.formerIds ?? []), project.name, ...project.aliases]) {
      const owner = owners.get(label);
      if (owner !== undefined) {
        const where = owner === project ? `twice in ${describe(project)}` : `by ${describe(owner)} and by ${describe(project)}`;
        throw new RegistryInvalidError(`'${label}' is used ${where}; names, aliases and ids must be unique across projects (case-insensitive), rename or remove one of them`);
      }
      owners.set(label, project);
    }
  }
}

function checkKeysUnique(projects: Project[]): void {
  const owners = new Map<string, Project>();
  for (const project of projects) {
    if (project.key === undefined) {
      continue;
    }
    const owner = owners.get(project.key);
    if (owner !== undefined) {
      throw new RegistryInvalidError(`'${project.key}' is the key of both ${describe(owner)} and ${describe(project)}; keys are unique across projects, change one with 'project key set' or drop it with 'project key clear'`);
    }
    owners.set(project.key, project);
  }
}

function checkMain(project: Project): void {
  if (project.paths.length === 0) {
    return;
  }
  const mains = project.paths.filter((p) => p.main).length;
  if (mains !== 1) {
    throw new RegistryInvalidError(`${describe(project)} must have exactly one main path when it has paths, but has ${mains}; choose the main path with the project command`);
  }
}

function checkExists(project: Project, path: string): void {
  try {
    assertDirectory(path);
  } catch (error) {
    throw new InvalidPathError(`${describe(project)}: ${(error as Error).message}; or move the path with the project command`, error instanceof InvalidPathError ? error.path : undefined);
  }
}

function checkPaths(projects: Project[], toCheck: boolean | readonly string[]): void {
  const owners = new Map<string, Project>();
  // Real folders already seen: only a path being checked is compared through links, so an old duplicate never blocks an unrelated write.
  const realOwners = new Map<string, { project: Project; path: string; checked: boolean }>();
  const compareReal = toCheck === true || (toCheck !== false && toCheck.length > 0);
  for (const project of projects) {
    checkMain(project);
    for (const entry of project.paths) {
      if (normalizePath(entry.path) !== entry.path) {
        throw new RegistryInvalidError(`path '${entry.path}' of ${describe(project)} is not normalized (expected '${normalizePath(entry.path)}'); fix the entry`);
      }
      const key = pathKey(entry.path);
      const owner = owners.get(key);
      if (owner !== undefined) {
        throw new RegistryInvalidError(
          `path '${toNativePath(entry.path)}' is registered by ${describe(owner)} and by ${describe(project)}; a path belongs to exactly one project, remove it from one of them`,
        );
      }
      owners.set(key, project);
      const checked = toCheck === true || (toCheck !== false && toCheck.includes(key));
      if (checked) {
        checkExists(project, entry.path);
      }
      const real = compareReal ? realPathKey(entry.path) : undefined;
      if (real !== undefined) {
        const other = realOwners.get(real);
        if (other !== undefined && (checked || other.checked)) {
          throw new RegistryInvalidError(
            `paths '${toNativePath(other.path)}' (${describe(other.project)}) and '${toNativePath(entry.path)}' (${describe(project)}) are the same folder reached through a link, junction or short name; ` +
              'a path belongs to exactly one project, remove one of them',
          );
        }
        realOwners.set(real, { project, path: entry.path, checked });
      }
    }
  }
}

/** Full validation run before every write; throws an error naming the entry and the fix. Never run on read. */
export function validateRegistry(registry: Registry, options: ValidateOptions = {}): void {
  registry.projects.forEach(checkIdentity);
  checkLabelsUnique(registry.projects);
  checkKeysUnique(registry.projects);
  checkPaths(registry.projects, options.checkPaths ?? false);
  for (const project of registry.projects) {
    getChain(registry, project);
  }
}
