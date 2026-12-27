import { describeProject, getChain, listProjectTools, priorityOf, toNativePath } from '@wadeck-app/project-sdk';
import type { TargetCommand } from '../../cli-core/command.js';
import { forJson, labelList, pathLines, projectFolder } from '../../cli-core/format.js';
import { remoteText } from '../attributes/remote.js';

export const showCommand: TargetCommand = {
  name: 'show',
  summary: 'Show a project: aliases, parent chain, paths, git and where its tool folders live',
  target: 'ref',
  args: [],
  options: {},
  run: (context, { registry, scope }) => {
    const { project } = scope;
    const chain = getChain(registry, project);
    const folder = projectFolder(context.registryDir, project);
    const tools = listProjectTools(context.registryDir, project.id);
    return {
      json: { ...forJson(project), chain: chain.map(({ id, name }) => ({ id, name })), folder, tools },
      lines: [
        describeProject(project),
        `  slug: ${project.slug ?? 'none'}`,
        `  key: ${project.key ?? 'none'}`,
        `  aliases: ${project.aliases.join(', ') || 'none'}`,
        `  labels: ${labelList(project)}`,
        `  favorite: ${project.favorite === true ? 'yes' : 'no'}`,
        `  priority: ${priorityOf(project)}`,
        `  parent chain: ${chain.length > 1 ? chain.map((p) => p.name).join(' > ') : 'none'}`,
        '  paths:',
        ...pathLines(project, '    '),
        `  git: ${project.git ?? 'none'}`,
        `  remote: ${project.remote === undefined ? 'none' : remoteText(project.remote)}`,
        `  folder: ${toNativePath(folder)}`,
        `  tools: ${tools.length === 0 ? 'none yet' : tools.map((t) => `${t.tool} (${t.kinds.join(', ')})`).join(', ')}`,
      ],
    };
  },
};
