import { type Project, loadRegistry } from '@wadeck-app/project-sdk';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { type Harness, makeHarness } from '../../testHelpers.js';

const UUID = '3f2b8c1e-5d4a-4e7b-9a10-0c6d2f8e1a77';

describe('remote commands', () => {
  let h: Harness;

  beforeEach(async () => {
    h = makeHarness();
    const result = await h.cli(['add', '--virtual', '--name', 'todo']);
    expect(result.err, 'setup: add todo').not.toContain('error:');
  });
  afterEach(() => h.cleanup());

  const todo = (): Project => loadRegistry(h.registryDir).projects.find((p) => p.name === 'todo')!;

  it('remote set stores machine, id and the display name, and says so', async () => {
    const result = await h.cli(['remote', 'set', 'todo', '--machine', UUID, '--id', '3b2a9c01', '--name', 'thinkcentre']);
    expect(result.code).toBe(0);
    expect(result.out).toBe(`todo (${todo().id}) is now remote: thinkcentre (${UUID}), project 3b2a9c01`);
    expect(todo().remote).toEqual({ machine: UUID, id: '3b2a9c01', name: 'thinkcentre' });
  });

  it('remote set refuses a machine that is not a UUID with the way out, and writes nothing', async () => {
    const result = await h.cli(['remote', 'set', 'todo', '--machine', 'thinkcentre', '--id', 'abc']);
    expect(result.code).not.toBe(0);
    expect(result.err).toContain('machine status');
    expect(todo().remote).toBeUndefined();
  });

  it('remote set needs --machine and --id', async () => {
    const noId = await h.cli(['remote', 'set', 'todo', '--machine', UUID]);
    expect(noId.code).not.toBe(0);
    expect(noId.err).toContain('--id');
    const noMachine = await h.cli(['remote', 'set', 'todo', '--id', 'abc']);
    expect(noMachine.code).not.toBe(0);
    expect(noMachine.err).toContain('--machine');
  });

  it('remote clear removes it, and says so when there was none', async () => {
    expect((await h.cli(['remote', 'clear', 'todo'])).out).toBe(`todo (${todo().id}) has no remote, nothing changed`);
    await h.cli(['remote', 'set', 'todo', '--machine', UUID, '--id', 'abc']);
    expect((await h.cli(['remote', 'clear', 'todo'])).out).toBe(`todo (${todo().id}) is no longer remote`);
    expect(todo().remote).toBeUndefined();
  });

  it('show prints the remote (name is only a hint) and carries it in JSON; list has a REMOTE column', async () => {
    expect((await h.cli(['show', 'todo'])).out).toContain('  remote: none');
    await h.cli(['remote', 'set', 'todo', '--machine', UUID, '--id', 'abc', '--name', 'thinkcentre']);
    expect((await h.cli(['show', 'todo'])).out).toContain(`  remote: thinkcentre (${UUID}), project abc`);
    expect(JSON.parse((await h.cli(['show', 'todo', '--json'])).out).remote).toEqual({ machine: UUID, id: 'abc', name: 'thinkcentre' });
    const list = (await h.cli(['list'])).out.split('\n');
    expect(list[0]).toContain('REMOTE');
    expect(list.find((line) => line.includes('todo'))).toContain('thinkcentre/abc');
  });

  it('list shows the first characters of the uuid when there is no display name', async () => {
    await h.cli(['remote', 'set', 'todo', '--machine', UUID, '--id', 'abc']);
    expect((await h.cli(['list'])).out).toContain('3f2b8c1e/abc');
  });
});
