import { type ToolDirKind, normalizePath, projectToolDir } from '@wadeck-app/project-sdk';
import type { TargetCommand } from '../../cli-core/command.js';
import { UsageError } from '../../cli-core/errors.js';
import { projectFolder } from '../../cli-core/format.js';

const KINDS: readonly ToolDirKind[] = ['config', 'data', 'cache', 'logs'];
const LABEL = 'project path';

export const pathCommand: TargetCommand = {
  name: 'path',
  summary: 'Print the folder of a project in the registry (<registry>/projects/<id>-<slug>), or with --tool and --kind the folder of one tool in it',
  target: 'ref',
  args: [],
  options: {
    tool: { type: 'string', valueName: 'tool', description: "Print the folder of this tool instead (for example 'flow', 'task', 'queue'); needs --kind" },
    kind: { type: 'string', valueName: 'kind', description: 'With --tool: config, data, cache or logs' },
    ensure: { type: 'boolean', description: 'With --tool: create the folder when it does not exist yet (nothing is created without it)' },
  },
  run: (context, { scope }) => {
    const tool = context.options.value('tool');
    const kind = context.options.value('kind');
    const ensure = context.options.flag('ensure');
    if (tool === undefined) {
      if (kind !== undefined || ensure) {
        throw new UsageError(`${kind !== undefined ? '--kind' : '--ensure'} applies to a tool folder: add --tool <tool> (for example --tool flow --kind config), or drop it`, LABEL);
      }
      const path = projectFolder(context.registryDir, scope.project);
      return { json: { path }, lines: [path] };
    }
    if (kind === undefined) {
      throw new UsageError(`--tool ${tool} needs --kind: config, data, cache or logs (for example --tool ${tool} --kind config)`, LABEL);
    }
    if (!KINDS.includes(kind as ToolDirKind)) {
      throw new UsageError(`--kind '${kind}' is invalid: expected config, data, cache or logs`, LABEL);
    }
    // An invalid tool name is refused by the SDK with the rule (^[a-z][a-z0-9-]*$).
    const path = normalizePath(projectToolDir(context.registryDir, scope.project.id, tool, kind as ToolDirKind, { ensure }));
    return { json: { path, tool, kind }, lines: [path] };
  },
};
