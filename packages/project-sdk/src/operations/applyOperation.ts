import { findProjectById } from '../identity/references.js';
import { setKey } from '../identity/projectKey.js';
import { renameSlug } from '../identity/projectSlug.js';
import { addLabels, removeLabels } from '../labels/labelMutations.js';
import { normalizeLabelSet } from '../labels/projectLabels.js';
import { removeProject } from '../lifecycle/removal.js';
import { restoreProject } from '../lifecycle/restore.js';
import { setFavorite, setPriority } from '../projects/projectImportance.js';
import { addAlias, addProject, removeAlias, renameProject, setGit, setParent } from '../projects/projectMutations.js';
import type { MutationOptions } from '../registry/update.js';
import { loadRegistry } from '../registry/registryIo.js';
import type { ProjectOperation } from './operation.js';

/**
 * Applies one operation to the registry of this machine, through the same write functions as a local change. Applying it again changes
 * nothing (a message can be delivered twice); a refusal of the write function (name taken, unknown project...) is thrown as it is.
 */
export async function applyOperation(registryDir: string, operation: ProjectOperation, options: MutationOptions = {}): Promise<void> {
  const project = findProjectById(loadRegistry(registryDir), operation.id);
  switch (operation.op) {
    case 'add': {
      if (project !== undefined) {
        return;
      }
      const { op: _op, id, createdAt, virtual, ...input } = operation;
      await addProject(registryDir, input, { ...options, imposed: { id, createdAt, virtual } });
      return;
    }
    case 'rename':
      if (project?.name !== operation.name.trim().toLowerCase()) {
        await renameProject(registryDir, operation.id, operation.name, options);
      }
      return;
    case 'addAlias':
      if (project?.aliases.includes(operation.alias.trim().toLowerCase()) !== true) {
        await addAlias(registryDir, operation.id, operation.alias, options);
      }
      return;
    case 'removeAlias':
      if (project === undefined || project.aliases.includes(operation.alias.trim().toLowerCase())) {
        await removeAlias(registryDir, operation.id, operation.alias, options);
      }
      return;
    case 'setParent':
      await setParent(registryDir, operation.id, operation.parent, options);
      return;
    case 'setGit':
      await setGit(registryDir, operation.id, operation.git, options);
      return;
    case 'setKey':
      await setKey(registryDir, operation.id, operation.key, options);
      return;
    case 'setSlug':
      await renameSlug(registryDir, operation.id, operation.slug, options);
      return;
    case 'addLabels':
      await addLabels(registryDir, operation.id, operation.labels, options);
      return;
    case 'removeLabels': {
      const present = normalizeLabelSet(operation.labels).filter((label) => project?.labels?.includes(label));
      if (project === undefined || present.length > 0) {
        await removeLabels(registryDir, operation.id, project === undefined ? operation.labels : present, options);
      }
      return;
    }
    case 'setFavorite':
      await setFavorite(registryDir, operation.id, operation.favorite, options);
      return;
    case 'setPriority':
      await setPriority(registryDir, operation.id, operation.priority, options);
      return;
    case 'remove':
      // Not live any more: already removed.
      if (project !== undefined) {
        await removeProject(registryDir, operation.id, { recursive: operation.recursive, deletedAt: operation.deletedAt }, options);
      }
      return;
    case 'restore':
      if (project === undefined) {
        await restoreProject(registryDir, operation.id, { ...options, recursive: operation.recursive });
      }
      return;
  }
}
