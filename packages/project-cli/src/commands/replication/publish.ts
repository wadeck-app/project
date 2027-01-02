import { describeProject } from '@wadeck-app/project-sdk';
import { publishProject } from '@wadeck-app/project-replication';
import type { TargetCommand } from '../../cli-core/command.js';
import { forJson } from '../../cli-core/format.js';

export const replicationPublishCommand: TargetCommand = {
  name: 'replication publish',
  summary: 'Send a project that only this machine has to the others (once, after the migration; publish its parent first)',
  target: 'explicit',
  args: [],
  options: {},
  run: async (context, { scope }) => {
    const project = await publishProject(context.registryDir, scope.project.id);
    return { json: forJson(project), lines: [`published ${describeProject(project)}`], mutation: `publish ${describeProject(project)}` };
  },
};
