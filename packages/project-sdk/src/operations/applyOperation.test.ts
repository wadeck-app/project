import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { loadDeleted, loadRegistry } from '../registry/registryIo.js';
import { makeWorkspace, type Workspace } from '../testHelpers.js';
import { applyOperation } from './applyOperation.js';
import type { ProjectOperation } from './operation.js';

const ID = 'abcdef01';
const add: ProjectOperation = { op: 'add', id: ID, createdAt: '2027-01-02T00:00:00.000Z', virtual: false, name: 'shop', aliases: [], labels: [] };

describe('applyOperation', () => {
  let ws: Workspace;

  beforeEach(() => {
    ws = makeWorkspace();
  });

  afterEach(() => ws.cleanup());

  const shop = () => loadRegistry(ws.registryDir).projects[0]!;

  it('writes the id, date and virtual flag of the message, without any folder', async () => {
    await applyOperation(ws.registryDir, add);
    expect(shop()).toMatchObject({ id: ID, createdAt: '2027-01-02T00:00:00.000Z', virtual: false, paths: [] });
  });

  it('applies every kind of change, and a second delivery of each changes nothing', async () => {
    const operations: ProjectOperation[] = [
      add,
      { op: 'rename', id: ID, name: 'store' },
      { op: 'addAlias', id: ID, alias: 'st' },
      { op: 'addAlias', id: ID, alias: 'tmp' },
      { op: 'removeAlias', id: ID, alias: 'tmp' },
      { op: 'setGit', id: ID, git: 'git@host:shop' },
      { op: 'setKey', id: ID, key: 'SHOP' },
      { op: 'addLabels', id: ID, labels: ['web', 'old'] },
      { op: 'removeLabels', id: ID, labels: ['old'] },
      { op: 'setFavorite', id: ID, favorite: true },
      { op: 'setPriority', id: ID, priority: 'high' },
      { op: 'setSlug', id: ID, slug: 'the-store' },
    ];
    for (const operation of operations) {
      await applyOperation(ws.registryDir, operation);
      const once = shop();
      await applyOperation(ws.registryDir, operation);
      expect(shop(), operation.op).toEqual(once);
    }
    expect(shop()).toMatchObject({ name: 'store', aliases: ['st'], git: 'git@host:shop', key: 'SHOP', labels: ['web'], favorite: true, priority: 'high', slug: 'the-store' });
  });

  it('removes with the date of the message and restores, each twice', async () => {
    await applyOperation(ws.registryDir, add);
    const remove: ProjectOperation = { op: 'remove', id: ID, recursive: false, deletedAt: '2027-01-02T01:00:00.000Z' };
    await applyOperation(ws.registryDir, remove);
    await applyOperation(ws.registryDir, remove);
    expect(loadDeleted(ws.registryDir).projects.map((p) => p.deletedAt)).toEqual(['2027-01-02T01:00:00.000Z']);
    const restore: ProjectOperation = { op: 'restore', id: ID, recursive: false };
    await applyOperation(ws.registryDir, restore);
    await applyOperation(ws.registryDir, restore);
    expect(loadRegistry(ws.registryDir).projects).toHaveLength(1);
  });

  it('refuses a change of a project this registry does not have', async () => {
    await expect(applyOperation(ws.registryDir, { op: 'setKey', id: ID, key: 'SHOP' })).rejects.toThrow(ID);
  });
});
