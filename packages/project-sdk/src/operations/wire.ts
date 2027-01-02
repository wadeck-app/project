import { InvalidOperationError } from '../errors.js';
import type { ProjectOperation } from './operation.js';

/** The name of the actor that applies the operations: one queue per actor on each machine. */
export const ACTOR_NAME = 'project';
/** Schema of the messages this version writes and the newest it reads. */
export const OPERATION_SCHEMA = 1;

/**
 * How each field travels. The payload must stay describable by a closed allow entry (`stdin.fields` of `machine`): texts, enums and lists
 * of objects only, so a flag is the text "true"/"false", null is the empty text, and a list of texts is a list of {"value"}.
 */
export type WireFieldKind = 'text' | 'nullable' | 'optional' | 'flag' | 'list' | 'priority';

export const WIRE_FIELDS: Record<ProjectOperation['op'], Record<string, WireFieldKind>> = {
  add: { id: 'text', createdAt: 'text', virtual: 'flag', name: 'text', slug: 'optional', aliases: 'list', parent: 'optional', git: 'optional', labels: 'list' },
  rename: { id: 'text', name: 'text' },
  addAlias: { id: 'text', alias: 'text' },
  removeAlias: { id: 'text', alias: 'text' },
  setParent: { id: 'text', parent: 'nullable' },
  setGit: { id: 'text', git: 'nullable' },
  setKey: { id: 'text', key: 'nullable' },
  setSlug: { id: 'text', slug: 'text' },
  addLabels: { id: 'text', labels: 'list' },
  removeLabels: { id: 'text', labels: 'list' },
  setFavorite: { id: 'text', favorite: 'flag' },
  setPriority: { id: 'text', priority: 'priority' },
  remove: { id: 'text', recursive: 'flag', deletedAt: 'text' },
  restore: { id: 'text', recursive: 'flag' },
};

export interface OperationMessage {
  command: string;
  stdin: string;
}

export function encodeOperation(operation: ProjectOperation): OperationMessage {
  const values = operation as unknown as Record<string, unknown>;
  const wire: Record<string, unknown> = {};
  for (const [name, kind] of Object.entries(WIRE_FIELDS[operation.op])) {
    const value = values[name];
    if (value === undefined) {
      continue;
    }
    if (kind === 'list') {
      wire[name] = (value as string[]).map((item) => ({ value: item }));
    } else if (kind === 'flag') {
      wire[name] = String(value);
    } else {
      wire[name] = value ?? '';
    }
  }
  return { command: `${ACTOR_NAME} ${operation.op} -v ${OPERATION_SCHEMA}`, stdin: JSON.stringify(wire) };
}

/** The command line of a message, or undefined when it is not one of ours. The operation may be unknown to this version. */
export function parseOperationCommand(command: string): { op: string; schema: number } | undefined {
  const match = /^project ([A-Za-z]{1,64}) -v ([1-9]\d{0,2})$/.exec(command);
  return match === null ? undefined : { op: match[1]!, schema: Number(match[2]) };
}

/** True when this version can read a message with this command line. */
export function isKnownOperation(command: { op: string; schema: number }): command is { op: ProjectOperation['op']; schema: number } {
  return Object.hasOwn(WIRE_FIELDS, command.op) && command.schema <= OPERATION_SCHEMA;
}

const PRIORITIES = new Set(['high', 'normal', 'low']);

function decodeValue(kind: WireFieldKind, value: unknown): { value: unknown } | undefined {
  if (kind === 'list') {
    if (!Array.isArray(value)) {
      return undefined;
    }
    const items = value.map((item) => (item as { value?: unknown } | null)?.value);
    return items.every((item) => typeof item === 'string') ? { value: items } : undefined;
  }
  if (typeof value !== 'string') {
    return undefined;
  }
  if (kind === 'flag') {
    return value === 'true' || value === 'false' ? { value: value === 'true' } : undefined;
  }
  if (kind === 'priority') {
    return PRIORITIES.has(value) ? { value } : undefined;
  }
  return { value: kind === 'nullable' && value === '' ? null : value };
}

/** Rebuilds the operation of a message. Refuses a field that is missing, unknown or of the wrong shape. */
export function decodeOperation(op: ProjectOperation['op'], stdin: string): ProjectOperation {
  let wire: unknown;
  try {
    wire = JSON.parse(stdin);
  } catch {
    throw new InvalidOperationError(op, 'the payload is not JSON');
  }
  if (typeof wire !== 'object' || wire === null || Array.isArray(wire)) {
    throw new InvalidOperationError(op, 'the payload is not an object');
  }
  const fields = WIRE_FIELDS[op];
  const unknown = Object.keys(wire).filter((name) => !Object.hasOwn(fields, name));
  if (unknown.length > 0) {
    throw new InvalidOperationError(op, `unknown field(s): ${unknown.join(', ')}`);
  }
  const operation: Record<string, unknown> = { op };
  for (const [name, kind] of Object.entries(fields)) {
    const value = (wire as Record<string, unknown>)[name];
    if (value === undefined && kind === 'optional') {
      continue;
    }
    const decoded = decodeValue(kind, value);
    if (decoded === undefined) {
      throw new InvalidOperationError(op, `the field "${name}" is missing or has the wrong shape`);
    }
    operation[name] = decoded.value;
  }
  return operation as unknown as ProjectOperation;
}
