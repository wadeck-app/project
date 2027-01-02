import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { LabelTakenError, applyOperation, decodeOperation, loadRegistry, parseOperationCommand, replicationFilePath, type ProjectOperation } from '@wadeck-app/project-sdk';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ReplicationError, type Distribute } from './send.js';
import { createWrites } from './writes.js';

describe('replicated writes', () => {
  let root: string;
  let here: string;
  let there: string;
  let folder: string;
  let sent: string[];

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'project-replication-'));
    here = path.join(root, 'here');
    there = path.join(root, 'there');
    folder = path.join(root, 'shop');
    for (const dir of [here, there, folder]) fs.mkdirSync(dir);
    sent = [];
  });

  afterEach(() => fs.rmSync(root, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 }));

  const optIn = () => fs.writeFileSync(replicationFilePath(here), '{"enabled":true}');
  const machine = (name: string, state: string, self = false) => ({ machine: name, uuid: name, state, code: 'ok', divergent: false, self });

  /** Two machines: both apply the message, as their actors would. */
  const distribute: Distribute = async (command, { stdin }) => {
    const { op } = parseOperationCommand(command)!;
    sent.push(op);
    const operation = decodeOperation(op as ProjectOperation['op'], stdin);
    await applyOperation(here, operation);
    await applyOperation(there, operation);
    return { id: 'message-1', complete: true, machines: [machine('here', 'applied', true), machine('there', 'applied'), machine('asleep', 'pending-delivered-on-wake')] as never };
  };

  it('writes locally and sends nothing while replication is off', async () => {
    const writes = createWrites(distribute);
    await writes.addProject(here, { name: 'shop', path: folder });
    await writes.setKey(here, 'shop', 'SHOP');
    expect(sent).toEqual([]);
    expect(loadRegistry(there).projects).toEqual([]);
  });

  it('writes the same project on both machines, its folder on this one only', async () => {
    optIn();
    const writes = createWrites(distribute);
    const added = await writes.addProject(here, { name: 'Shop', path: folder, aliases: ['s'] });
    await writes.setKey(here, 's', 'SHOP');
    await writes.setFavorite(here, 'shop', true);
    await writes.renameSlug(here, 'shop', 'the-shop');
    await writes.removeProject(here, 'shop');
    const restored = await writes.restoreProject(here, 'shop');

    expect(sent).toEqual(['add', 'setKey', 'setFavorite', 'setSlug', 'remove', 'restore']);
    expect(added.paths).toHaveLength(1);
    expect(restored[0]).toMatchObject({ id: added.id, name: 'shop', key: 'SHOP', favorite: true, slug: 'the-shop' });
    expect(restored[0]!.paths).toHaveLength(1);
    expect(loadRegistry(there).projects).toEqual([expect.objectContaining({ id: added.id, name: 'shop', key: 'SHOP', favorite: true, paths: [] })]);
  });

  it('refuses as a local write would, before sending', async () => {
    optIn();
    const writes = createWrites(distribute);
    await writes.addProject(here, { name: 'shop' });
    await writes.addProject(here, { name: 'other' });
    sent = [];
    await expect(writes.renameProject(here, 'other', 'shop')).rejects.toThrow(LabelTakenError);
    expect(sent).toEqual([]);
  });

  it('is an error when a machine refuses, when this one did not apply, or when the daemon cannot be asked', async () => {
    optIn();
    const answers = [
      [machine('here', 'applied', true), { ...machine('there', 'refused'), reason: 'name taken' }],
      [machine('here', 'pending-delivered-on-wake', true)],
    ];
    for (const machines of answers) {
      const writes = createWrites(async () => ({ id: 'message-1', complete: true, machines: machines as never }));
      await expect(writes.addProject(here, { name: 'shop' })).rejects.toThrow(ReplicationError);
    }
    const down = createWrites(async () => {
      throw Object.assign(new Error('the daemon is not running'), { fix: 'Run: machine start.' });
    });
    await expect(down.addProject(here, { name: 'shop' })).rejects.toThrow('Nothing was written');
  });
});
