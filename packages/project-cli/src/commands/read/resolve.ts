import { describeProject, toNativePath } from '@wadeck-app/project-sdk';
import type { TargetCommand } from '../../cli-core/command.js';
import { labelList } from '../../cli-core/format.js';

export const resolveCommand: TargetCommand = {
  name: 'resolve',
  summary: 'Show which project is in scope and why (--project, environment variable or current folder)',
  target: 'flag',
  args: [],
  options: {},
  run: (context, { scope }) => {
    const { project, path, pathVia, source, via } = scope;
    return {
      json: { id: project.id, name: project.name, labels: project.labels ?? [], source, via, path, pathVia, registryDir: context.registryDir },
      lines: [
        `project: ${describeProject(project)}`,
        `labels: ${labelList(project)}`,
        `source: ${via}`,
        `path: ${path === undefined ? 'none (virtual project)' : `${toNativePath(path)} (${pathVia})`}`,
        `registry: ${context.registryDir}`,
      ],
    };
  },
};
