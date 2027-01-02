import { describeProject } from '@wadeck-app/project-sdk';
import { setKey } from '@wadeck-app/project-replication';
import type { TargetCommand } from '../../cli-core/command.js';
import { forJson } from '../../cli-core/format.js';

export const keySetCommand: TargetCommand = {
  name: 'key set',
  summary: 'Set the key of a project (Jira-style, e.g. TASK): 2 to 10 uppercase letters or digits, starting with a letter, unique across projects',
  target: 'ref',
  args: ['key'],
  options: {},
  run: async (context, { scope }, [key]) => {
    const project = await setKey(context.registryDir, scope.project.id, key!, { lock: context.lock });
    return { json: forJson(project), lines: [`key of ${describeProject(project)} is now ${key}`], mutation: `key set on ${describeProject(project)}` };
  },
};

export const keyClearCommand: TargetCommand = {
  name: 'key clear',
  summary: 'Remove the key of a project (the ids other tools already issued with it are not touched by the registry)',
  target: 'ref',
  args: [],
  options: {},
  run: async (context, { scope }) => {
    if (scope.project.key === undefined) {
      return { json: forJson(scope.project), lines: [`${describeProject(scope.project)} has no key, nothing changed`] };
    }
    const project = await setKey(context.registryDir, scope.project.id, null, { lock: context.lock });
    return { json: forJson(project), lines: [`key of ${describeProject(project)} was cleared`], mutation: `key clear on ${describeProject(project)}` };
  },
};
