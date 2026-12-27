import { InvalidRemoteError } from '../errors.js';
import type { Project, ProjectRemote } from '../types.js';

// Pure part of the remote reference (no write path), so that reading the registry can validate it without a cycle with update.ts.

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/** Letters, digits, `_` and inner `-`, 64 characters at most: it travels as a command argument (machine allow entries, task remote transport). */
const REMOTE_ID_PATTERN = /^[A-Za-z0-9_](?:[A-Za-z0-9_-]{0,62}[A-Za-z0-9_])?$/;

export const REMOTE_ID_RULE = 'letters, digits, _ and inner - (64 characters at most)';

/** What is wrong with a remote value, or undefined when it is valid. The way out is part of the message. */
export function remoteProblem(value: unknown): string | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return "must be { machine, id } (set it with 'project remote set <ref> --machine <uuid> --id <id>')";
  }
  const { machine, id, name } = value as Record<string, unknown>;
  if (typeof machine !== 'string' || !UUID_PATTERN.test(machine)) {
    return `machine '${String(machine)}' is not a machine UUID (36 characters, lowercase); the name of a machine can change, the UUID cannot: copy it from 'machine status'`;
  }
  if (typeof id !== 'string' || !REMOTE_ID_PATTERN.test(id)) {
    return `id '${String(id)}' is not valid: ${REMOTE_ID_RULE}; it is the project id on that machine ('project show <ref>' there)`;
  }
  if (name !== undefined && (typeof name !== 'string' || name.trim() === '')) {
    return 'name must be a non-empty text when given (display only, never used to find the machine)';
  }
  return undefined;
}

/** The remote of a project: where the same project lives on another machine. Undefined when it has none; InvalidRemoteError when the stored value is malformed (never a guess). */
export function remoteOf(project: Pick<Project, 'remote'>): ProjectRemote | undefined {
  if (project.remote === undefined) {
    return undefined;
  }
  const problem = remoteProblem(project.remote);
  if (problem !== undefined) {
    throw new InvalidRemoteError(`remote of the project: ${problem}`, { problem });
  }
  return project.remote;
}
