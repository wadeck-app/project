import * as fs from 'node:fs';
import * as path from 'node:path';
import { adoptIds } from '@wadeck-app/project-sdk';
import type { PlainCommand } from '../../cli-core/command.js';
import { UsageError } from '../../cli-core/errors.js';

const LABEL = 'replication adopt-ids';

/** The (id, name) pairs of a registry.json copied from the reference machine. */
function referenceOf(file: string): { id: string; name: string }[] {
  let value: unknown;
  try {
    value = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    throw new UsageError(`cannot read the reference registry ${file}: ${error instanceof Error ? error.message : String(error)}`, LABEL);
  }
  const projects = (value as { projects?: unknown } | null)?.projects;
  const entries = Array.isArray(projects) ? (projects as { id?: unknown; name?: unknown }[]) : [];
  if (entries.length === 0 || !entries.every((entry) => typeof entry?.id === 'string' && typeof entry.name === 'string')) {
    throw new UsageError(`${file} is not a registry.json with projects: copy registry.json from the reference machine`, LABEL);
  }
  return entries as { id: string; name: string }[];
}

export const replicationAdoptIdsCommand: PlainCommand = {
  name: 'replication adopt-ids',
  summary: 'Once, before replication: give the projects here the ids of a reference registry, matched by name (dry run without --apply)',
  target: 'none',
  args: ['reference-registry.json'],
  options: {
    apply: { type: 'boolean', description: 'Write the change (back up the registry folder and stop task, flow and queue first)' },
  },
  run: async (context, [file]) => {
    const result = await adoptIds(context.registryDir, referenceOf(path.resolve(context.cwd, file!)), { apply: context.options.flag('apply'), lock: context.lock });
    const lines = result.changes.map((change) => `${change.name}: ${change.from} -> ${change.to}${change.folder === undefined ? '' : ' (data folder renamed)'}`);
    if (result.localOnly.length > 0) {
      lines.push(`on this machine only, id kept: ${result.localOnly.join(', ')}`);
    }
    if (result.changes.length === 0) {
      lines.push('every shared project already has the reference id, nothing to change');
    } else if (result.applied) {
      lines.push('done. Check the "when:" conditions of queue subscribers that name an old id, then restart flow workers');
    } else {
      lines.push('dry run, nothing written: back up the registry folder, stop task, flow and queue, then run again with --apply');
    }
    return { json: result, lines, ...(result.applied ? { mutation: `adopt ids: ${result.changes.length} project(s)` } : {}) };
  },
};
