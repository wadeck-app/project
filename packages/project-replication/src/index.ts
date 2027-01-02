import { createWrites } from './writes.js';

export { ReplicationError, send, type Distribute } from './send.js';
export { publishProject } from './publish.js';
export { createWrites } from './writes.js';
export { allowManifest, type AllowManifest } from './manifest.js';

export const {
  addProject,
  renameProject,
  addAlias,
  removeAlias,
  setParent,
  setGit,
  setKey,
  addLabels,
  removeLabels,
  setFavorite,
  setPriority,
  renameSlug,
  removeProject,
  restoreProject,
} = createWrites();
