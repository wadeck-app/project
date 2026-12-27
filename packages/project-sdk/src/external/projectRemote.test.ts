import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { InvalidRemoteError, RegistryCorruptError, RegistryInvalidError } from '../errors.js';
import { addProject, renameProject } from '../projects/projectMutations.js';
import { remoteOf, setRemote } from './projectRemote.js';
import { loadRegistry, registryFilePath } from '../registry/registryIo.js';
import { type Workspace, makeProject, makeWorkspace } from '../testHelpers.js';
import { validateRegistry } from '../registry/validate.js';

const UUID = '3f2b8c1e-5d4a-4e7b-9a10-0c6d2f8e1a77';

describe('project remote: the same project on another machine', () => {
  let ws: Workspace;
  beforeEach(() => {
    ws = makeWorkspace();
  });
  afterEach(() => ws.cleanup());

  const stored = (name: string) => loadRegistry(ws.registryDir).projects.find((p) => p.name === name)!;

  it('a project without remote reads as undefined and nothing is written', async () => {
    await addProject(ws.registryDir, { name: 'todo' });
    expect(remoteOf(stored('todo'))).toBeUndefined();
    expect(Object.keys(stored('todo'))).not.toContain('remote');
  });

  it('sets machine (uuid) and id, with an optional display name, and reads them back', async () => {
    await addProject(ws.registryDir, { name: 'todo' });
    const project = await setRemote(ws.registryDir, 'todo', { machine: UUID, id: '3b2a9c01', name: 'thinkcentre' });
    expect(project.remote).toEqual({ machine: UUID, id: '3b2a9c01', name: 'thinkcentre' });
    expect(remoteOf(stored('todo'))).toEqual({ machine: UUID, id: '3b2a9c01', name: 'thinkcentre' });
  });

  it('stores the uuid lowercase and trimmed, and omits an absent name', async () => {
    await addProject(ws.registryDir, { name: 'todo' });
    await setRemote(ws.registryDir, 'todo', { machine: ` ${UUID.toUpperCase()} `, id: 'box_1' });
    expect(stored('todo').remote).toEqual({ machine: UUID, id: 'box_1' });
  });

  it('null clears the remote and removes the field', async () => {
    await addProject(ws.registryDir, { name: 'todo' });
    await setRemote(ws.registryDir, 'todo', { machine: UUID, id: 'abc' });
    await setRemote(ws.registryDir, 'todo', null);
    expect(Object.keys(stored('todo'))).not.toContain('remote');
  });

  it('refuses a machine that is not a uuid and points to machine status, nothing written', async () => {
    await addProject(ws.registryDir, { name: 'todo' });
    const before = readFileSync(registryFilePath(ws.registryDir), 'utf8');
    const error = await setRemote(ws.registryDir, 'todo', { machine: 'thinkcentre', id: 'abc' }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(InvalidRemoteError);
    expect((error as Error).message).toContain('machine');
    expect((error as Error).message).toContain('machine status');
    expect(readFileSync(registryFilePath(ws.registryDir), 'utf8')).toBe(before);
  });

  it.each(['', 'a b', '-abc', 'abc-', 'a;b', 'a.b', 'x'.repeat(65)])('refuses the id %j (letters, digits, _ and inner -, 64 characters at most)', async (id) => {
    await addProject(ws.registryDir, { name: 'todo' });
    await expect(setRemote(ws.registryDir, 'todo', { machine: UUID, id })).rejects.toBeInstanceOf(InvalidRemoteError);
  });

  it('accepts a 64 character id and an id with an inner dash', async () => {
    await addProject(ws.registryDir, { name: 'todo' });
    await expect(setRemote(ws.registryDir, 'todo', { machine: UUID, id: 'a'.repeat(64) })).resolves.toBeDefined();
    await expect(setRemote(ws.registryDir, 'todo', { machine: UUID, id: 'box-1' })).resolves.toBeDefined();
  });

  it('remoteOf throws a named error for a malformed value (never undefined, never a guess)', () => {
    const bad = makeProject(1, { remote: { machine: 'nope', id: 'abc' } });
    expect(() => remoteOf(bad)).toThrow(InvalidRemoteError);
  });

  it('a rewrite keeps the remote and an unknown field next to it', async () => {
    await addProject(ws.registryDir, { name: 'todo' });
    await setRemote(ws.registryDir, 'todo', { machine: UUID, id: 'abc' });
    const file = registryFilePath(ws.registryDir);
    const registry = JSON.parse(readFileSync(file, 'utf8'));
    registry.projects[0].remote.futureField = 1;
    writeFileSync(file, JSON.stringify(registry));
    await renameProject(ws.registryDir, 'todo', 'todo2');
    expect(JSON.parse(readFileSync(file, 'utf8')).projects[0].remote).toMatchObject({ machine: UUID, id: 'abc', futureField: 1 });
  });

  it('loading a registry whose remote is malformed fails loudly with the field and the way out', () => {
    mkdirSync(ws.registryDir, { recursive: true });
    const file = registryFilePath(ws.registryDir);
    writeFileSync(file, JSON.stringify({ schemaVersion: 1, projects: [{ ...makeProject(1), remote: { machine: 'nope', id: 'abc' } }] }));
    expect(() => loadRegistry(ws.registryDir)).toThrow(RegistryCorruptError);
    expect(() => loadRegistry(ws.registryDir)).toThrow(/remote/);
  });

  it('validateRegistry names the field, machine status and the command', () => {
    const registry = { schemaVersion: 1 as const, projects: [makeProject(1, { remote: { machine: 'nope', id: 'abc' } })] };
    expect(() => validateRegistry(registry)).toThrow(RegistryInvalidError);
    expect(() => validateRegistry(registry)).toThrow(/remote.*machine status.*project remote set/s);
  });
});
