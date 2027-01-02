// One-time migration of PROJ-39: gives the projects of this machine the ids of a reference registry, matched by name.
import * as fs from 'node:fs';
import * as path from 'node:path';
import { IdAdoptionError } from '../errors.js';
import { isIdLike } from '../identity/ids.js';
import { isReplicationOn } from '../operations/replication.js';
import { withRegistryLock, type LockOptions } from '../registry/lock.js';
import { loadDeleted, loadRegistry, saveDeleted, saveRegistry } from '../registry/registryIo.js';
import { resolveProjectDir } from '../registry/toolDirs.js';
import { validateRegistry } from '../registry/validate.js';
import type { Project } from '../types.js';

export interface IdChange {
  name: string;
  from: string;
  to: string;
  /** The data folder that is renamed; undefined when the project has none. */
  folder?: { from: string; to: string };
}

export interface AdoptIdsResult {
  changes: IdChange[];
  /** Names that exist here only: they keep their id. */
  localOnly: string[];
  /** False for a dry run: nothing was written. */
  applied: boolean;
}

export interface AdoptIdsOptions {
  apply?: boolean;
  lock?: LockOptions;
}

function plan(registryDir: string, projects: Project[], deletedIds: Set<string>, reference: { id: string; name: string }[]): { changes: IdChange[]; localOnly: string[] } {
  const wanted = new Map(reference.map((entry) => [entry.name, entry.id]));
  const used = new Set([...deletedIds, ...projects.flatMap((p) => [p.id, ...(p.formerIds ?? [])])]);
  const changes: IdChange[] = [];
  const localOnly: string[] = [];
  for (const project of projects) {
    const id = wanted.get(project.name);
    if (id === undefined) {
      localOnly.push(project.name);
      continue;
    }
    if (id === project.id) {
      continue;
    }
    if (!isIdLike(id)) {
      throw new IdAdoptionError(`the reference gives project '${project.name}' the id '${id}', which is not a project id; check the reference file`);
    }
    if (used.has(id)) {
      throw new IdAdoptionError(`project '${project.name}' should take the id ${id}, which this machine already uses for another project (live, removed or former); settle that one by hand first`);
    }
    used.add(id);
    const from = resolveProjectDir(registryDir, project.id, project);
    const folder = fs.existsSync(from) ? { from, to: path.join(registryDir, 'projects', id + path.basename(from).slice(project.id.length)) } : undefined;
    changes.push({ name: project.name, from: project.id, to: id, ...(folder === undefined ? {} : { folder }) });
  }
  return { changes, localOnly };
}

/**
 * Renames the ids (registry, parents, removed projects, data folders) and records each old id in `formerIds`. Without `apply`, only says
 * what it would do. Refused while replication is on: this is a change of one machine, made before it joins. When a folder cannot be renamed
 * (a program has it open), the folders already renamed are put back and nothing is written.
 */
export function adoptIds(registryDir: string, reference: { id: string; name: string }[], options: AdoptIdsOptions = {}): Promise<AdoptIdsResult> {
  return withRegistryLock(
    registryDir,
    (lock) => {
      if (isReplicationOn(registryDir)) {
        throw new IdAdoptionError('replication is on: ids are migrated before a machine joins; turn it off first');
      }
      const registry = loadRegistry(registryDir);
      const deleted = loadDeleted(registryDir);
      const { changes, localOnly } = plan(registryDir, registry.projects, new Set(deleted.projects.map((p) => p.id)), reference);
      if (options.apply !== true || changes.length === 0) {
        return { changes, localOnly, applied: false };
      }

      const ids = new Map(changes.map((change) => [change.from, change.to]));
      const reparent = (project: Project): void => {
        const parent = project.parent === undefined ? undefined : ids.get(project.parent);
        if (parent !== undefined) {
          project.parent = parent;
        }
      };
      for (const project of registry.projects) {
        reparent(project);
        const id = ids.get(project.id);
        if (id !== undefined) {
          project.formerIds = [...(project.formerIds ?? []), project.id];
          project.id = id;
        }
      }
      deleted.projects.forEach(reparent);
      validateRegistry(registry, { checkPaths: [] });

      const renamed: { from: string; to: string }[] = [];
      try {
        for (const { folder } of changes) {
          if (folder !== undefined) {
            fs.renameSync(folder.from, folder.to);
            renamed.push(folder);
          }
        }
      } catch (error) {
        for (const folder of renamed.reverse()) {
          fs.renameSync(folder.to, folder.from);
        }
        const reason = error instanceof Error ? error.message : String(error);
        throw new IdAdoptionError(`a data folder cannot be renamed, nothing was changed: ${reason}. Stop the programs that use it (tasks, flows, daemons) and run again`);
      }
      saveDeleted(registryDir, deleted, lock);
      saveRegistry(registryDir, registry, lock);
      return { changes, localOnly, applied: true };
    },
    options.lock,
  );
}
