import { describeProject, priorityOf } from '@wadeck-app/project-sdk';
import { setFavorite, setPriority } from '@wadeck-app/project-replication';
import type { ProjectPriority } from '@wadeck-app/project-sdk';
import type { TargetCommand } from '../../cli-core/command.js';
import { forJson } from '../../cli-core/format.js';

export const favoriteCommand: TargetCommand = {
  name: 'favorite',
  summary: 'Mark a project as favorite: it comes first in every list of projects (tasks, board, tree, selects)',
  target: 'ref',
  args: [],
  options: {},
  run: async (context, { scope }) => {
    if (scope.project.favorite === true) {
      return { json: forJson(scope.project), lines: [`${describeProject(scope.project)} is already a favorite, nothing changed`] };
    }
    const project = await setFavorite(context.registryDir, scope.project.id, true, { lock: context.lock });
    return { json: forJson(project), lines: [`${describeProject(project)} is now a favorite`], mutation: `favorite ${project.name} (${project.id})` };
  },
};

export const unfavoriteCommand: TargetCommand = {
  name: 'unfavorite',
  summary: 'Remove the favorite mark of a project',
  target: 'ref',
  args: [],
  options: {},
  run: async (context, { scope }) => {
    if (scope.project.favorite !== true) {
      return { json: forJson(scope.project), lines: [`${describeProject(scope.project)} is not a favorite, nothing changed`] };
    }
    const project = await setFavorite(context.registryDir, scope.project.id, false, { lock: context.lock });
    return { json: forJson(project), lines: [`${describeProject(project)} is no longer a favorite`], mutation: `unfavorite ${project.name} (${project.id})` };
  },
};

export const priorityCommand: TargetCommand = {
  name: 'priority',
  summary: 'Set the priority of a project: high, normal or low (after the favorites, high comes first in every list of projects)',
  target: 'ref',
  args: ['priority'],
  options: {},
  run: async (context, { scope }, [value]) => {
    const before = priorityOf(scope.project);
    // The SDK refuses anything but high, normal and low, and says them; nothing is written then.
    const project = await setPriority(context.registryDir, scope.project.id, value as ProjectPriority, { lock: context.lock });
    const after = priorityOf(project);
    if (before === after) {
      return { json: forJson(project), lines: [`priority of ${describeProject(project)} is already ${after}, nothing changed`] };
    }
    return { json: forJson(project), lines: [`priority of ${describeProject(project)}: ${before} -> ${after}`], mutation: `priority ${project.name} (${project.id}) ${before} -> ${after}` };
  },
};
