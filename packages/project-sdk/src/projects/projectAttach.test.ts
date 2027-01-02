import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LabelTakenError } from '../errors.js';
import { removePath } from '../paths/pathMutations.js';
import { makeWorkspace, type Workspace } from '../testHelpers.js';
import { addProject } from './projectMutations.js';
import { loadRegistry } from '../registry/registryIo.js';

describe('addProject on a project with no folder on this machine', () => {
  let ws: Workspace;

  beforeEach(() => {
    ws = makeWorkspace();
  });

  afterEach(() => ws.cleanup());

  /** A project as another machine creates it: it has folders, none here. */
  async function elsewhere(git?: string): Promise<string> {
    const project = await addProject(ws.registryDir, { name: 'shop', path: ws.dir('first'), ...(git === undefined ? {} : { git }) });
    await removePath(ws.registryDir, project.id, ws.dir('first'));
    return project.id;
  }

  it('attaches the folder and keeps the id', async () => {
    const id = await elsewhere();
    const attached = await addProject(ws.registryDir, { name: 'shop', path: ws.dir('second') });
    expect(attached.id).toBe(id);
    expect(attached.paths).toEqual([{ path: ws.dir('second'), main: true }]);
    expect(loadRegistry(ws.registryDir).projects).toHaveLength(1);
  });

  it('refuses another name with the same git value, naming the project to use', async () => {
    await elsewhere('git@host:shop');
    await expect(addProject(ws.registryDir, { name: 'store', path: ws.dir('second'), git: 'git@host:shop' })).rejects.toThrow('--name shop');
  });

  it('refuses to change attributes while attaching', async () => {
    await elsewhere();
    await expect(addProject(ws.registryDir, { name: 'shop', path: ws.dir('second'), labels: ['web'] })).rejects.toThrow('cannot also set labels');
  });

  it('never attaches to a project created without a folder', async () => {
    await addProject(ws.registryDir, { name: 'base' });
    await expect(addProject(ws.registryDir, { name: 'base', path: ws.dir('second') })).rejects.toBeInstanceOf(LabelTakenError);
  });
});
