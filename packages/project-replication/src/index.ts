import { createWrites } from './writes.js';

export { ReplicationError, send, type Distribute } from './send.js';
export { createWrites } from './writes.js';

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
