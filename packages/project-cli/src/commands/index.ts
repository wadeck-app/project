import type { Command } from '../cli-core/command.js';
import { addCommand } from './lifecycle/add.js';
import { CLI_COMMANDS } from './self/cli.js';
import { aliasAddCommand, aliasRemoveCommand } from './edit/alias.js';
import { gitClearCommand, gitSetCommand } from './edit/git.js';
import { keyClearCommand, keySetCommand } from './edit/key.js';
import { favoriteCommand, priorityCommand, unfavoriteCommand } from './attributes/importance.js';
import { labelAddCommand, labelRemoveCommand } from './edit/label.js';
import { listCommand } from './read/list.js';
import { parentClearCommand, parentSetCommand } from './edit/parent.js';
import { pathCommand } from './read/path.js';
import { remoteClearCommand, remoteSetCommand } from './attributes/remote.js';
import { pathsAddCommand, pathsMainCommand, pathsMoveCommand, pathsRemoveCommand } from './attributes/paths.js';
import { removeCommand } from './lifecycle/remove.js';
import { restoreCommand } from './lifecycle/restore.js';
import { renameCommand } from './edit/rename.js';
import { replicationAdoptIdsCommand } from './replication/adoptIds.js';
import { replicationPublishCommand } from './replication/publish.js';
import { replicationManifestCommand, replicationStatusCommand } from './replication/replication.js';
import { resolveCommand } from './read/resolve.js';
import { showCommand } from './read/show.js';
import { slugCommand } from './edit/slug.js';

/** Order of the help output. */
export const COMMANDS: Command[] = [
  addCommand,
  listCommand,
  showCommand,
  pathCommand,
  resolveCommand,
  renameCommand,
  slugCommand,
  favoriteCommand,
  unfavoriteCommand,
  priorityCommand,
  remoteSetCommand,
  remoteClearCommand,
  aliasAddCommand,
  aliasRemoveCommand,
  parentSetCommand,
  parentClearCommand,
  gitSetCommand,
  gitClearCommand,
  keySetCommand,
  keyClearCommand,
  pathsAddCommand,
  pathsRemoveCommand,
  pathsMoveCommand,
  pathsMainCommand,
  labelAddCommand,
  labelRemoveCommand,
  removeCommand,
  restoreCommand,
  replicationStatusCommand,
  replicationManifestCommand,
  replicationAdoptIdsCommand,
  replicationPublishCommand,
  ...CLI_COMMANDS,
];
