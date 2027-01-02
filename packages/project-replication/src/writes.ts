// The write functions of project-sdk, same signatures. Replication off (default): they are the SDK ones. On: the change is tried on a copy,
// sent to every machine, and read back.
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as sdk from '@wadeck-app/project-sdk';
import type { DeletedProject, MutationOptions, Project, ProjectOperation, ProjectPriority, RenameSlugOptions, RenameSlugResult } from '@wadeck-app/project-sdk';
import { preview } from './preview.js';
import { ReplicationError, send, type Distribute } from './send.js';

export function createWrites(distribute?: Distribute) {
  const live = (registryDir: string, id: string): Project => {
    const project = sdk.findProjectById(sdk.loadRegistry(registryDir), id);
    if (project === undefined) {
      throw new ReplicationError(`project ${id} is not in the registry of this machine after the change: run "project list", then "machine distribute status".`);
    }
    return project;
  };

  /** A change of one existing project: its new values come from the preview, its current state from the registry afterwards. */
  async function change(registryDir: string, write: (dir: string) => Promise<Project>, operationOf: (after: Project) => ProjectOperation): Promise<Project> {
    const after = await preview(registryDir, write);
    await send(operationOf(after), distribute);
    return live(registryDir, after.id);
  }

  return {
    async addProject(registryDir: string, input: sdk.AddProjectInput, options: MutationOptions = {}): Promise<Project> {
      // A name already used: attaching the folder to that project is a change of this machine only, and anything else is refused.
      const name = input.name.trim().toLowerCase();
      if (!sdk.isReplicationOn(registryDir) || sdk.loadRegistry(registryDir).projects.some((project) => project.name === name)) {
        return sdk.addProject(registryDir, input, options);
      }
      const added = await preview(registryDir, (dir) => sdk.addProject(dir, input));
      await send(
        {
          op: 'add',
          id: added.id,
          createdAt: added.createdAt,
          virtual: input.path === undefined,
          name: added.name,
          ...(added.slug === undefined ? {} : { slug: added.slug }),
          aliases: added.aliases,
          ...(added.parent === undefined ? {} : { parent: added.parent }),
          ...(added.git === undefined ? {} : { git: added.git }),
          labels: added.labels ?? [],
        },
        distribute,
      );
      return input.path === undefined ? live(registryDir, added.id) : sdk.addPath(registryDir, added.id, input.path, {}, options);
    },

    async renameProject(registryDir: string, ref: string, newName: string, options: MutationOptions = {}): Promise<Project> {
      if (!sdk.isReplicationOn(registryDir)) return sdk.renameProject(registryDir, ref, newName, options);
      return change(registryDir, (dir) => sdk.renameProject(dir, ref, newName), (after) => ({ op: 'rename', id: after.id, name: after.name }));
    },

    async addAlias(registryDir: string, ref: string, alias: string, options: MutationOptions = {}): Promise<Project> {
      if (!sdk.isReplicationOn(registryDir)) return sdk.addAlias(registryDir, ref, alias, options);
      return change(registryDir, (dir) => sdk.addAlias(dir, ref, alias), (after) => ({ op: 'addAlias', id: after.id, alias }));
    },

    async removeAlias(registryDir: string, ref: string, alias: string, options: MutationOptions = {}): Promise<Project> {
      if (!sdk.isReplicationOn(registryDir)) return sdk.removeAlias(registryDir, ref, alias, options);
      // The reference may be the removed alias itself: the preview resolves it before removing.
      return change(registryDir, (dir) => sdk.removeAlias(dir, ref, alias), (after) => ({ op: 'removeAlias', id: after.id, alias }));
    },

    async setParent(registryDir: string, ref: string, parentRef: string | null, options: MutationOptions = {}): Promise<Project> {
      if (!sdk.isReplicationOn(registryDir)) return sdk.setParent(registryDir, ref, parentRef, options);
      return change(registryDir, (dir) => sdk.setParent(dir, ref, parentRef), (after) => ({ op: 'setParent', id: after.id, parent: after.parent ?? null }));
    },

    async setGit(registryDir: string, ref: string, git: string | null, options: MutationOptions = {}): Promise<Project> {
      if (!sdk.isReplicationOn(registryDir)) return sdk.setGit(registryDir, ref, git, options);
      return change(registryDir, (dir) => sdk.setGit(dir, ref, git), (after) => ({ op: 'setGit', id: after.id, git: after.git ?? null }));
    },

    async setKey(registryDir: string, ref: string, key: string | null, options: MutationOptions = {}): Promise<Project> {
      if (!sdk.isReplicationOn(registryDir)) return sdk.setKey(registryDir, ref, key, options);
      return change(registryDir, (dir) => sdk.setKey(dir, ref, key), (after) => ({ op: 'setKey', id: after.id, key: after.key ?? null }));
    },

    async addLabels(registryDir: string, ref: string, labels: string[], options: MutationOptions = {}): Promise<Project> {
      if (!sdk.isReplicationOn(registryDir)) return sdk.addLabels(registryDir, ref, labels, options);
      return change(registryDir, (dir) => sdk.addLabels(dir, ref, labels), (after) => ({ op: 'addLabels', id: after.id, labels }));
    },

    async removeLabels(registryDir: string, ref: string, labels: string[], options: MutationOptions = {}): Promise<Project> {
      if (!sdk.isReplicationOn(registryDir)) return sdk.removeLabels(registryDir, ref, labels, options);
      return change(registryDir, (dir) => sdk.removeLabels(dir, ref, labels), (after) => ({ op: 'removeLabels', id: after.id, labels }));
    },

    async setFavorite(registryDir: string, ref: string, favorite: boolean, options: MutationOptions = {}): Promise<Project> {
      if (!sdk.isReplicationOn(registryDir)) return sdk.setFavorite(registryDir, ref, favorite, options);
      return change(registryDir, (dir) => sdk.setFavorite(dir, ref, favorite), (after) => ({ op: 'setFavorite', id: after.id, favorite }));
    },

    async setPriority(registryDir: string, ref: string, priority: ProjectPriority, options: MutationOptions = {}): Promise<Project> {
      if (!sdk.isReplicationOn(registryDir)) return sdk.setPriority(registryDir, ref, priority, options);
      return change(registryDir, (dir) => sdk.setPriority(dir, ref, priority), (after) => ({ op: 'setPriority', id: after.id, priority }));
    },

    async renameSlug(registryDir: string, ref: string, newSlug: string, options: RenameSlugOptions = {}): Promise<RenameSlugResult> {
      if (!sdk.isReplicationOn(registryDir)) return sdk.renameSlug(registryDir, ref, newSlug, options);
      const { project } = await preview(registryDir, (dir) => sdk.renameSlug(dir, ref, newSlug));
      const before = live(registryDir, project.id);
      // The folders are per machine: read them here, the copy has none.
      const folder = (entry: Project): string => path.join(registryDir, 'projects', entry.slug === undefined ? entry.id : `${entry.id}-${entry.slug}`);
      const from = folder(before);
      const existed = fs.existsSync(from);
      await send({ op: 'setSlug', id: project.id, slug: newSlug }, distribute);
      const after = live(registryDir, project.id);
      const to = folder(after);
      return { project: after, from, to, moved: existed && from !== to, unchanged: from === to && before.slug === after.slug };
    },

    async removeProject(registryDir: string, ref: string, flags: { recursive?: boolean } = {}, options: MutationOptions = {}): Promise<DeletedProject[]> {
      if (!sdk.isReplicationOn(registryDir)) return sdk.removeProject(registryDir, ref, flags, options);
      const removed = await preview(registryDir, (dir) => sdk.removeProject(dir, ref, flags));
      await send({ op: 'remove', id: removed[0]!.id, recursive: flags.recursive === true, deletedAt: removed[0]!.deletedAt }, distribute);
      return removed;
    },

    async restoreProject(registryDir: string, ref: string, options: MutationOptions & { recursive?: boolean } = {}): Promise<Project[]> {
      if (!sdk.isReplicationOn(registryDir)) return sdk.restoreProject(registryDir, ref, options);
      const recursive = options.recursive === true;
      const restored = await preview(registryDir, (dir) => sdk.restoreProject(dir, ref, { recursive }));
      await send({ op: 'restore', id: restored[0]!.id, recursive }, distribute);
      return restored.map((project) => live(registryDir, project.id));
    },
  };
}
