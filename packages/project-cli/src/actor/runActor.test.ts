import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { Readable } from 'node:stream';
import { encodeOperation, loadRegistry, replicationFilePath, type ProjectOperation } from '@wadeck-app/project-sdk';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { runActor } from './runActor.js';
import { checkActor } from './selfCheck.js';

const add: ProjectOperation = { op: 'add', id: 'abcdef01', createdAt: '2027-01-02T00:00:00.000Z', virtual: true, name: 'shop', aliases: [], labels: [] };

describe('project actor', () => {
  let root: string;
  let registryDir: string;

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'project-actor-'));
    registryDir = path.join(root, 'registry');
    fs.mkdirSync(registryDir);
  });

  afterEach(() => fs.rmSync(root, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 }));

  const optIn = () => fs.writeFileSync(replicationFilePath(registryDir), '{"enabled":true}');

  /** Delivers the lines and returns the answers (the claim lines left out). */
  async function deliver(...lines: string[]): Promise<{ done: string; result: string; reason: string }[]> {
    const written: string[] = [];
    await runActor({ input: Readable.from(lines.map((line) => `${line}\n`)), write: async (line) => void written.push(line), log: () => {}, registryDir });
    return written.map((line) => JSON.parse(line)).filter((answer) => 'done' in answer);
  }

  const message = (id: string, command: string, stdin: string) => JSON.stringify({ v: 1, id, command, stdin });
  const operation = (id: string, value: ProjectOperation) => {
    const { command, stdin } = encodeOperation(value);
    return message(id, command, stdin);
  };

  it('writes nothing until the machine opts in', async () => {
    const [answer] = await deliver(operation('m1', add));
    expect(answer).toMatchObject({ done: 'm1', result: 'unavailable' });
    expect(loadRegistry(registryDir).projects).toEqual([]);
  });

  it('applies the messages in order, and again without change', async () => {
    optIn();
    const lines = [operation('m1', add), operation('m2', { op: 'setKey', id: add.id, key: 'SHOP' })];
    expect((await deliver(...lines, ...lines)).map((answer) => answer.result)).toEqual(['applied', 'applied', 'applied', 'applied']);
    expect(loadRegistry(registryDir).projects).toEqual([expect.objectContaining({ id: add.id, name: 'shop', key: 'SHOP' })]);
  });

  it('answers each kind of problem with its result', async () => {
    optIn();
    const answers = await deliver(
      operation('m1', add),
      operation('m2', { ...add, id: 'abcdef02' }),
      message('m3', 'project rename -v 2', '{}'),
      message('m4', 'project rename -v 1', '{}'),
      message('m5', 'task create', '{}'),
      JSON.stringify({ v: 2, id: 'm6' }),
    );
    expect(answers.map((answer) => [answer.done, answer.result])).toEqual([
      ['m1', 'applied'],
      ['m2', 'refused'],
      ['m3', 'unavailable'],
      ['m4', 'refused'],
      ['m5', 'refused'],
      ['m6', 'unavailable'],
    ]);
  });

  it('keeps the message waiting when the registry cannot be read', async () => {
    optIn();
    fs.writeFileSync(path.join(registryDir, 'registry.json'), '{');
    expect((await deliver(operation('m1', add)))[0]).toMatchObject({ result: 'unavailable' });
    expect(checkActor(registryDir).ok).toBe(false);
  });
});
