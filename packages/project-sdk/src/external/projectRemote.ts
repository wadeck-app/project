import { InvalidRemoteError } from '../errors.js';
import { REMOTE_ID_RULE, remoteOf, remoteProblem } from './remoteCheck.js';
import { resolveReference } from '../identity/references.js';
import type { Project, ProjectRemote } from '../types.js';
import { type MutationOptions, updateRegistry } from '../registry/update.js';

// The pure part (rules, reading) lives in remoteCheck.ts so that reading the registry can use it without importing the write path.
export { REMOTE_ID_RULE, remoteOf, remoteProblem };

/**
 * Sets (or with null removes) the remote of a project. The machine is its UUID (stored lowercase), the id the project id on that machine, the
 * name an optional display text that is never used to resolve anything. A refused value writes nothing.
 */
export function setRemote(registryDir: string, ref: string, remote: ProjectRemote | null, options: MutationOptions = {}): Promise<Project> {
  let next: ProjectRemote | undefined;
  if (remote !== null) {
    const normalized = { ...remote, machine: typeof remote.machine === 'string' ? remote.machine.trim().toLowerCase() : remote.machine };
    const problem = remoteProblem(normalized);
    if (problem !== undefined) {
      return Promise.reject(new InvalidRemoteError(`cannot set the remote: ${problem}`, { problem }));
    }
    next = normalized.name === undefined ? { machine: normalized.machine, id: normalized.id } : { machine: normalized.machine, id: normalized.id, name: normalized.name.trim() };
  }
  return updateRegistry(
    registryDir,
    (registry) => {
      const project = resolveReference(registry, ref);
      if (next === undefined) {
        delete project.remote;
      } else {
        project.remote = next;
      }
      return { result: project };
    },
    options,
  );
}
