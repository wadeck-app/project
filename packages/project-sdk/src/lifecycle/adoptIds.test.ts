import * as fs from 'node:fs';
import * as path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { IdAdoptionError } from '../errors.js';
import { findProjectById } from '../identity/references.js';
import { replicationFilePath } from '../operations/replication.js';
import { addProject } from '../projects/projectMutations.js';
import { loadRegistry } from '../registry/registryIo.js';
import { projectToolDir } from '../registry/toolDirs.js';
import { makeWorkspace, type Workspace } from '../testHelpers.js';
import { adoptIds } from './adoptIds.js';

describe('adoptIds', () => {
  let ws: Workspace;
  let parent: string;
  let child: string;
  let data: string;

  beforeEach(async () => {
    ws = makeWorkspace();
    parent = (await addProject(ws.registryDir, { name: 'shop' })).id;
    child = (await addProject(ws.registryDir, { name: 'shop-web', parent: 'shop' })).id;
    data = projectToolDir(ws.registryDir, parent, 'task', 'data', { ensure: true });
    fs.writeFileSync(path.join(data, 'task.json'), 'x');
  });

  afterEach(() => ws.cleanup());

  const reference = [
    { id: 'aaaaaaaa', name: 'shop' },
    { id: 'bbbbbbbb', name: 'absent' },
  ];

  it('only reports without apply', async () => {
    const result = await adoptIds(ws.registryDir, reference);
    expect(result).toMatchObject({ applied: false, localOnly: ['shop-web'], changes: [{ name: 'shop', from: parent, to: 'aaaaaaaa' }] });
    expect(loadRegistry(ws.registryDir).projects[0]!.id).toBe(parent);
    expect(fs.existsSync(data)).toBe(true);
  });

  it('renames the id, the parent links and the data folder, and keeps the old id', async () => {
    await adoptIds(ws.registryDir, reference, { apply: true });
    const registry = loadRegistry(ws.registryDir);
    expect(findProjectById(registry, parent)).toMatchObject({ id: 'aaaaaaaa', formerIds: [parent] });
    expect(findProjectById(registry, child)!.parent).toBe('aaaaaaaa');
    expect(fs.readFileSync(path.join(projectToolDir(ws.registryDir, 'aaaaaaaa', 'task', 'data'), 'task.json'), 'utf8')).toBe('x');
    expect(fs.existsSync(data)).toBe(false);
    expect((await adoptIds(ws.registryDir, reference, { apply: true })).changes).toEqual([]);
  });

  it('refuses an id already used here, and a machine that already replicates', async () => {
    await expect(adoptIds(ws.registryDir, [{ id: child, name: 'shop' }], { apply: true })).rejects.toThrow(IdAdoptionError);
    fs.writeFileSync(replicationFilePath(ws.registryDir), '{"enabled":true}');
    await expect(adoptIds(ws.registryDir, reference, { apply: true })).rejects.toThrow(IdAdoptionError);
    expect(loadRegistry(ws.registryDir).projects[0]!.id).toBe(parent);
  });
});
