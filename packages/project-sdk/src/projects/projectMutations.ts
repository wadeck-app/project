import { InvalidIdError, InvalidLabelError, LabelTakenError } from '../errors.js';
import { generateId } from '../identity/ids.js';
import { assertLabelsFree, normalizeLabel } from '../labels/labels.js';
import { assertPathFree } from '../paths/pathOwnership.js';
import { assertDirectory, pathKey } from '../paths/paths.js';
import { MAX_PROJECT_LABELS, assertLabelCount, normalizeLabelSet } from '../labels/projectLabels.js';
import { resolveReference } from '../identity/references.js';
import { loadDeleted } from '../registry/registryIo.js';
import type { Project, Registry } from '../types.js';
import { slugify, validateSlug } from '../identity/slug.js';
import { type MutationOptions, updateRegistry } from '../registry/update.js';
import { describeProject, projectRef } from './projects.js';

export interface AddProjectInput {
  name: string;
  /** Folder-name part, validated (see validateSlug). Default: slugify(name), none when that is empty. */
  slug?: string;
  aliases?: string[];
  /** First path of the project, registered as its main path. Must exist and be a directory. */
  path?: string;
  /** Reference (name, alias or id) of the parent project. */
  parent?: string;
  git?: string;
  /** Labels of the project (see parseLabel), normalized and deduplicated. */
  labels?: string[];
}

/**
 * The project that `input` designates and that has no folder on this machine (`virtual: false`, no path): the folder is attached to it,
 * so a project keeps one id on every machine. Undefined when `input` describes a new project.
 */
function projectToAttach(registry: Registry, input: AddProjectInput, name: string): Project | undefined {
  if (input.path === undefined) {
    return undefined;
  }
  const waiting = registry.projects.filter((p) => p.virtual === false && p.paths.length === 0);
  const found = waiting.find((p) => p.name === name);
  if (found === undefined) {
    const sameGit = input.git === undefined ? undefined : waiting.find((p) => p.git === input.git);
    if (sameGit !== undefined) {
      throw new LabelTakenError(
        `the project ${describeProject(sameGit)} has the same git value and no folder on this machine; add this folder to it with: project add <dir> --name ${sameGit.name}`,
        { label: sameGit.name, kind: 'name', owner: projectRef(sameGit) },
      );
    }
    return undefined;
  }
  const extra = [
    ...(input.aliases?.length ? ['aliases'] : []),
    ...(input.labels?.length ? ['labels'] : []),
    ...(['slug', 'parent', 'git'] as const).filter((key) => input[key] !== undefined),
  ];
  if (extra.length > 0) {
    throw new LabelTakenError(
      `the project ${describeProject(found)} already exists without a folder on this machine; adding a folder to it cannot also set ${extra.join(', ')}: run project add without them, then change them with their own command`,
      { label: name, kind: 'name', owner: projectRef(found) },
    );
  }
  return found;
}

/** Values decided by the machine that created the project, so every machine writes the same entry. */
export interface ImposedProject {
  id: string;
  createdAt: string;
  virtual: boolean;
}

export interface AddProjectOptions extends MutationOptions {
  imposed?: ImposedProject;
}

/** Registers a project, or attaches the folder to the same-named project that has none on this machine. A project without path is "virtual". Its slug is `input.slug` or slugify(name) (omitted when empty). */
export function addProject(registryDir: string, input: AddProjectInput, options: AddProjectOptions = {}): Promise<Project> {
  const { imposed, ...mutation } = options;
  return updateRegistry(
    registryDir,
    (registry) => {
      const name = normalizeLabel(input.name, 'name');
      const existing = projectToAttach(registry, input, name);
      if (existing !== undefined) {
        const attached = assertPathFree(registry, input.path!);
        assertDirectory(attached);
        existing.paths = [{ path: attached, main: true }];
        return { result: existing, pathsToCheck: [pathKey(attached)] };
      }
      if (input.slug !== undefined) {
        validateSlug(input.slug);
      }
      const slug = input.slug ?? slugify(name);
      const aliases = (input.aliases ?? []).map((alias) => normalizeLabel(alias, 'alias'));
      assertLabelsFree(registry, [{ label: name, kind: 'name' }, ...aliases.map((label) => ({ label, kind: 'alias' as const }))]);
      const parent = input.parent === undefined ? undefined : resolveReference(registry, input.parent);
      const labels = normalizeLabelSet(input.labels ?? []);
      assertLabelCount(labels, labels[MAX_PROJECT_LABELS] ?? '');
      let path: string | undefined;
      if (input.path !== undefined) {
        path = assertPathFree(registry, input.path);
        assertDirectory(path);
      }
      const takenIds = new Set([...registry.projects, ...loadDeleted(registryDir).projects].flatMap((p) => [p.id, ...(p.formerIds ?? [])]));
      if (imposed !== undefined && takenIds.has(imposed.id)) {
        throw new InvalidIdError(`the id ${imposed.id} is already used by a live or deleted project of this registry; nothing was written`);
      }
      const id = imposed?.id ?? generateId((candidate) => takenIds.has(candidate));
      const project: Project = {
        id,
        name,
        ...(slug === '' ? {} : { slug }),
        aliases,
        ...(parent === undefined ? {} : { parent: parent.id }),
        paths: path === undefined ? [] : [{ path, main: true }],
        labels,
        ...(input.git === undefined ? {} : { git: input.git }),
        virtual: imposed?.virtual ?? path === undefined,
        createdAt: imposed?.createdAt ?? new Date().toISOString(),
      };
      registry.projects.push(project);
      return { result: project, pathsToCheck: path === undefined ? [] : [pathKey(path)] };
    },
    mutation,
  );
}

/** Changes the name; id, aliases and paths are kept. */
export function renameProject(registryDir: string, ref: string, newName: string, options: MutationOptions = {}): Promise<Project> {
  return updateRegistry(
    registryDir,
    (registry) => {
      const project = resolveReference(registry, ref);
      const name = normalizeLabel(newName, 'name');
      assertLabelsFree(registry, [{ label: name, kind: 'name' }]);
      project.name = name;
      return { result: project };
    },
    options,
  );
}

export function addAlias(registryDir: string, ref: string, alias: string, options: MutationOptions = {}): Promise<Project> {
  return updateRegistry(
    registryDir,
    (registry) => {
      const project = resolveReference(registry, ref);
      const label = normalizeLabel(alias, 'alias');
      assertLabelsFree(registry, [{ label, kind: 'alias' }]);
      project.aliases.push(label);
      return { result: project };
    },
    options,
  );
}

export function removeAlias(registryDir: string, ref: string, alias: string, options: MutationOptions = {}): Promise<Project> {
  return updateRegistry(
    registryDir,
    (registry) => {
      const project = resolveReference(registry, ref);
      const label = alias.trim().toLowerCase();
      if (!project.aliases.includes(label)) {
        const known = project.aliases.length > 0 ? project.aliases.join(', ') : 'none';
        throw new InvalidLabelError(`project ${describeProject(project)} has no alias '${alias}' (its aliases: ${known}); nothing was changed`);
      }
      project.aliases = project.aliases.filter((a) => a !== label);
      return { result: project };
    },
    options,
  );
}

/** Sets the parent (inheritance link) or clears it with null. Cycles are refused by the write validation. */
export function setParent(registryDir: string, ref: string, parentRef: string | null, options: MutationOptions = {}): Promise<Project> {
  return updateRegistry(
    registryDir,
    (registry) => {
      const project = resolveReference(registry, ref);
      if (parentRef === null) {
        delete project.parent;
      } else {
        project.parent = resolveReference(registry, parentRef).id;
      }
      return { result: project };
    },
    options,
  );
}

/** Sets the optional git field (one free string, not validated) or clears it with null. */
export function setGit(registryDir: string, ref: string, value: string | null, options: MutationOptions = {}): Promise<Project> {
  return updateRegistry(
    registryDir,
    (registry) => {
      const project = resolveReference(registry, ref);
      if (value === null) {
        delete project.git;
      } else {
        project.git = value;
      }
      return { result: project };
    },
    options,
  );
}
