// Applies the replicated operations to the registry of this machine: lines in, one message at a time (claim, apply, answer).
import * as readline from 'node:readline';
import {
  ProjectError,
  applyOperation,
  decodeOperation,
  isKnownOperation,
  isReplicationOn,
  parseOperationCommand,
  replicationFilePath,
} from '@wadeck-app/project-sdk';
import { type AnswerResult, claimLine, doneLine, parseDelivery } from './protocol.js';

const REASON_MAX = 500;

/** Errors that say nothing about the operation: the registry of this machine cannot be used now, the message is delivered again. */
const UNAVAILABLE_CODES = new Set(['LOCK_TIMEOUT', 'LOCK_LOST', 'REGISTRY_CORRUPT', 'REGISTRY_INVALID', 'UNSUPPORTED_SCHEMA_VERSION', 'REPLICATION_CONFIG']);

export interface ActorDeps {
  input: NodeJS.ReadableStream;
  /** Writes one protocol line; resolves once it left the process. */
  write: (line: string) => Promise<void>;
  /** One diagnostic line (stderr). */
  log: (line: string) => void;
  registryDir: string;
}

interface Answer {
  result: AnswerResult;
  reason: string;
}

function classify(error: unknown): Answer {
  const reason = error instanceof Error ? error.message : String(error);
  if (!(error instanceof ProjectError) || error.code === 'ATOMIC_WRITE') {
    return { result: 'failed', reason };
  }
  return { result: UNAVAILABLE_CODES.has(error.code) ? 'unavailable' : 'refused', reason };
}

async function apply(registryDir: string, command: string, stdin: string): Promise<Answer> {
  // Fail closed: nothing is written on a machine that did not opt in, and the message waits there.
  if (!isReplicationOn(registryDir)) {
    return { result: 'unavailable', reason: `replication is off on this machine: write {"enabled": true} in ${replicationFilePath(registryDir)}` };
  }
  const parsed = parseOperationCommand(command);
  if (parsed === undefined) {
    return { result: 'refused', reason: 'the command must be: project <operation> -v <schema>' };
  }
  if (!isKnownOperation(parsed)) {
    return { result: 'unavailable', reason: `${parsed.op} schema ${parsed.schema} is unknown here: update project on this machine (project cli update)` };
  }
  await applyOperation(registryDir, decodeOperation(parsed.op, stdin));
  return { result: 'applied', reason: '' };
}

export async function runActor(deps: ActorDeps): Promise<void> {
  const oneLine = (text: string): string => text.replace(/\p{Cc}+/gu, ' ').slice(0, REASON_MAX);
  for await (const line of readline.createInterface({ input: deps.input, crlfDelay: Infinity })) {
    if (line.trim() === '') {
      continue;
    }
    const parsed = parseDelivery(line);
    if (!parsed.ok) {
      deps.log(`error unreadable message${parsed.id === undefined ? '' : ` id=${parsed.id}`}: ${parsed.reason}`);
      if (parsed.id !== undefined) {
        await deps.write(claimLine(parsed.id));
        await deps.write(doneLine(parsed.id, 'unavailable', oneLine(parsed.reason)));
      }
      continue;
    }
    const { id, command, stdin } = parsed.delivery;
    await deps.write(claimLine(id));
    let answer: Answer;
    try {
      answer = await apply(deps.registryDir, command, stdin);
    } catch (error) {
      answer = classify(error);
    }
    const reason = oneLine(answer.reason);
    deps.log(`${answer.result === 'applied' ? 'info' : 'warn'} id=${id} command=${oneLine(command)} result=${answer.result} ${reason}`);
    await deps.write(doneLine(id, answer.result, reason));
  }
}
