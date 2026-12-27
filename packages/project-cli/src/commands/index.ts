import type { Command } from '../cli-core/command.js';
import { addCommand } from './add.js';
import { CLI_COMMANDS } from './cli.js';
import { aliasAddCommand, aliasRemoveCommand } from './alias.js';
import { gitClearCommand, gitSetCommand } from './git.js';
import { keyClearCommand, keySetCommand } from './key.js';
import { favoriteCommand, priorityCommand, unfavoriteCommand } from './importance.js';
import { labelAddCommand, labelRemoveCommand } from './label.js';
import { listCommand } from './list.js';
import { parentClearCommand, parentSetCommand } from './parent.js';
import { pathCommand } from './path.js';
import { remoteClearCommand, remoteSetCommand } from './remote.js';
import { pathsAddCommand, pathsMainCommand, pathsMoveCommand, pathsRemoveCommand } from './paths.js';
import { removeCommand } from './remove.js';
import { restoreCommand } from './restore.js';
import { renameCommand } from './rename.js';
import { resolveCommand } from './resolve.js';
import { showCommand } from './show.js';
import { slugCommand } from './slug.js';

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
  ...CLI_COMMANDS,
];
