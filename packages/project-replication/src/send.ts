// Sends one operation to the actor `project` of every machine and judges the answer. The only file that uses the machine client.
import { distribute, type DistributeResult } from '@wadeck-app/machine-distribute-client';
import { ACTOR_NAME, ProjectError, encodeOperation, type ProjectOperation } from '@wadeck-app/project-sdk';

export type Distribute = (command: string, options: { stdin: string; actor: string }) => Promise<Pick<DistributeResult, 'id' | 'complete' | 'machines'>>;

/** The change was not (or not provably) written on this machine and the others. The message says which case and what to do. */
export class ReplicationError extends ProjectError {
  constructor(message: string) {
    super('REPLICATION', message);
  }
}

const oneLine = (text: string): string => text.replace(/\p{Cc}+/gu, ' ').slice(0, 500);

/**
 * Resolves once this machine and every awake machine applied the change; asleep ones apply it when they wake. Anything else is an error:
 * a success is never assumed.
 */
export async function send(operation: ProjectOperation, call: Distribute = distribute): Promise<void> {
  const message = encodeOperation(operation);
  let answer: Awaited<ReturnType<Distribute>>;
  try {
    answer = await call(message.command, { stdin: message.stdin, actor: ACTOR_NAME });
  } catch (error) {
    const { fix, id } = (error ?? {}) as { fix?: string; id?: string };
    const reason = error instanceof Error ? error.message : String(error);
    const outcome = id === undefined ? 'Nothing was written.' : `The change was submitted (${id}): read "machine distribute result ${id}" before doing it again.`;
    throw new ReplicationError(`the change could not be replicated: ${reason}. ${outcome} ${fix ?? 'Run: machine status.'}`);
  }

  const judged = answer.machines.filter((machine) => machine.state !== 'pending-delivered-on-wake' && machine.state !== 'ignored');
  const problems = judged.filter((machine) => machine.state !== 'applied');
  if (problems.length > 0) {
    const details = problems.map((machine) => `${machine.machine}: ${machine.state}${machine.reason === undefined ? '' : ` (${oneLine(machine.reason)})`}`).join('; ');
    throw new ReplicationError(`the change was not applied everywhere (message ${answer.id}): ${details}. Read: machine distribute result ${answer.id}`);
  }
  const self = answer.machines.find((machine) => machine.self === true);
  if (!answer.complete || self?.state !== 'applied') {
    throw new ReplicationError(`no proof that this machine applied the change (message ${answer.id}). Read: machine distribute result ${answer.id}`);
  }
}
