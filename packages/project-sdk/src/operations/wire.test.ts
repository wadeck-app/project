import { describe, expect, it } from 'vitest';
import { InvalidOperationError } from '../errors.js';
import type { ProjectOperation } from './operation.js';
import { decodeOperation, encodeOperation, isKnownOperation, parseOperationCommand } from './wire.js';

const id = 'abcdef01';
const operations: ProjectOperation[] = [
  { op: 'add', id, createdAt: '2027-01-02T00:00:00.000Z', virtual: false, name: 'shop', aliases: ['s'], labels: [] },
  { op: 'setParent', id, parent: null },
  { op: 'setKey', id, key: 'SHOP' },
  { op: 'setFavorite', id, favorite: false },
  { op: 'setPriority', id, priority: 'low' },
  { op: 'remove', id, recursive: true, deletedAt: '2027-01-02T00:00:00.000Z' },
];

describe('operation messages', () => {
  it('reads back what was written', () => {
    for (const operation of operations) {
      const message = encodeOperation(operation);
      const command = parseOperationCommand(message.command)!;
      expect(isKnownOperation(command)).toBe(true);
      expect(decodeOperation(operation.op, message.stdin)).toEqual(operation);
    }
  });

  it('refuses a missing, unknown or badly shaped field', () => {
    for (const payload of ['x', '[]', '{"id":"a"}', '{"id":"a","name":"b","extra":"c"}', '{"id":"a","name":1}']) {
      expect(() => decodeOperation('rename', payload), payload).toThrow(InvalidOperationError);
    }
  });

  it('does not know a newer schema, another operation or another command', () => {
    expect(isKnownOperation({ op: 'rename', schema: 2 })).toBe(false);
    expect(isKnownOperation({ op: 'toString', schema: 1 })).toBe(false);
    expect(parseOperationCommand('task rename -v 1')).toBeUndefined();
  });
});
