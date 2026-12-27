import { type ProjectRemote, describeProject, setRemote } from '@wadeck-app/project-sdk';
import type { TargetCommand } from '../../cli-core/command.js';
import { UsageError } from '../../cli-core/errors.js';
import { forJson } from '../../cli-core/format.js';

export const remoteSetCommand: TargetCommand = {
  name: 'remote set',
  summary: 'Say where the same project lives on another machine: the machine UUID (machine status) and the project id there',
  target: 'ref',
  args: [],
  options: {
    machine: { type: 'string', valueName: 'uuid', description: 'UUID of the machine (36 characters, from `machine status`); a name or an alias can change, the UUID cannot' },
    id: { type: 'string', valueName: 'id', description: 'Project id on that machine (`project show <ref>` there): letters, digits, _ and inner -, 64 characters at most' },
    name: { type: 'string', valueName: 'name', description: 'Name of the machine, for the human reader only (may become stale, never used to find the machine)' },
  },
  run: async (context, { scope }) => {
    const machine = context.options.value('machine');
    const id = context.options.value('id');
    if (machine === undefined || id === undefined) {
      throw new UsageError(`remote set needs ${machine === undefined ? '--machine <uuid>' : '--id <project id on that machine>'}${machine === undefined && id === undefined ? ' and --id <project id on that machine>' : ''}`, 'project remote set');
    }
    const name = context.options.value('name');
    const remote: ProjectRemote = name === undefined ? { machine, id } : { machine, id, name };
    const project = await setRemote(context.registryDir, scope.project.id, remote, { lock: context.lock });
    return {
      json: forJson(project),
      lines: [`${describeProject(project)} is now remote: ${remoteText(project.remote!)}`],
      mutation: `remote set ${project.name} (${project.id}) -> ${project.remote!.machine}/${project.remote!.id}`,
    };
  },
};

export const remoteClearCommand: TargetCommand = {
  name: 'remote clear',
  summary: 'Remove the remote reference of a project',
  target: 'ref',
  args: [],
  options: {},
  run: async (context, { scope }) => {
    if (scope.project.remote === undefined) {
      return { json: forJson(scope.project), lines: [`${describeProject(scope.project)} has no remote, nothing changed`] };
    }
    const project = await setRemote(context.registryDir, scope.project.id, null, { lock: context.lock });
    return { json: forJson(project), lines: [`${describeProject(project)} is no longer remote`], mutation: `remote clear ${project.name} (${project.id})` };
  },
};

/** `thinkcentre (<uuid>), project abc`: the name is a hint, the UUID is what counts. */
export function remoteText(remote: ProjectRemote): string {
  return `${remote.name === undefined ? remote.machine : `${remote.name} (${remote.machine})`}, project ${remote.id}`;
}

/** Short form for a table cell: `thinkcentre/abc`, or the first 8 characters of the UUID without a name. */
export function remoteCell(remote: ProjectRemote | undefined): string {
  return remote === undefined ? '-' : `${remote.name ?? remote.machine.slice(0, 8)}/${remote.id}`;
}
