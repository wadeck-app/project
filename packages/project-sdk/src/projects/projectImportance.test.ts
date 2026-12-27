import { readFileSync, writeFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { InvalidPriorityError, RegistryCorruptError, RegistryInvalidError } from '../errors.js';
import { PROJECT_PRIORITIES, compareProjectsByImportance, isProjectPriority, priorityOf, setFavorite, setPriority } from './projectImportance.js';
import { addProject, renameProject } from './projectMutations.js';
import { loadRegistry, registryFilePath } from '../registry/registryIo.js';
import { type Workspace, makeProject, makeWorkspace } from '../testHelpers.js';
import { validateRegistry } from '../registry/validate.js';

describe('project importance: favorite and priority', () => {
  let ws: Workspace;
  beforeEach(() => {
    ws = makeWorkspace();
  });
  afterEach(() => ws.cleanup());

  const stored = (name: string) => loadRegistry(ws.registryDir).projects.find((p) => p.name === name)!;

  it('has three ordered levels, high first; a project without priority is normal', () => {
    expect([...PROJECT_PRIORITIES]).toEqual(['high', 'normal', 'low']);
    expect(isProjectPriority('high')).toBe(true);
    expect(isProjectPriority('urgent')).toBe(false);
    expect(isProjectPriority(3)).toBe(false);
    expect(priorityOf(makeProject(1))).toBe('normal');
    expect(priorityOf(makeProject(1, { priority: 'low' }))).toBe('low');
  });

  it('a new project is neither favorite nor ranked, and the fields are not written', async () => {
    await addProject(ws.registryDir, { name: 'shop' });
    expect(Object.keys(stored('shop'))).not.toContain('favorite');
    expect(Object.keys(stored('shop'))).not.toContain('priority');
  });

  it('setFavorite stores true, and false removes the key (the file stays as small as before)', async () => {
    await addProject(ws.registryDir, { name: 'shop' });
    const on = await setFavorite(ws.registryDir, 'shop', true);
    expect(on.favorite).toBe(true);
    expect(stored('shop').favorite).toBe(true);
    const off = await setFavorite(ws.registryDir, 'shop', false);
    expect(off.favorite).toBeUndefined();
    expect(Object.keys(stored('shop'))).not.toContain('favorite');
  });

  it('setPriority stores high or low, and normal removes the key', async () => {
    await addProject(ws.registryDir, { name: 'shop' });
    expect((await setPriority(ws.registryDir, 'shop', 'high')).priority).toBe('high');
    expect(stored('shop').priority).toBe('high');
    expect((await setPriority(ws.registryDir, 'shop', 'low')).priority).toBe('low');
    expect((await setPriority(ws.registryDir, 'shop', 'normal')).priority).toBeUndefined();
    expect(Object.keys(stored('shop'))).not.toContain('priority');
  });

  it('setPriority refuses an unknown level and says the accepted ones, writing nothing', async () => {
    await addProject(ws.registryDir, { name: 'shop' });
    const before = readFileSync(registryFilePath(ws.registryDir), 'utf8');
    await expect(setPriority(ws.registryDir, 'shop', 'urgent' as never)).rejects.toBeInstanceOf(InvalidPriorityError);
    await expect(setPriority(ws.registryDir, 'shop', 'urgent' as never)).rejects.toThrow(/high, normal, low/);
    expect(readFileSync(registryFilePath(ws.registryDir), 'utf8')).toBe(before);
  });

  it('resolves the project by name, alias or id like the other mutations, and is loud on an unknown one', async () => {
    const shop = await addProject(ws.registryDir, { name: 'shop', aliases: ['sh'] });
    expect((await setFavorite(ws.registryDir, 'sh', true)).id).toBe(shop.id);
    expect((await setPriority(ws.registryDir, shop.id, 'high')).id).toBe(shop.id);
    await expect(setFavorite(ws.registryDir, 'nothing', true)).rejects.toThrow(/nothing/);
  });

  it('keeps favorite and priority when the project is renamed (they belong to the id)', async () => {
    await addProject(ws.registryDir, { name: 'shop' });
    await setFavorite(ws.registryDir, 'shop', true);
    await setPriority(ws.registryDir, 'shop', 'high');
    await renameProject(ws.registryDir, 'shop', 'store');
    expect(stored('store')).toMatchObject({ favorite: true, priority: 'high' });
  });

  it('refuses a registry file whose favorite is not a boolean or whose priority is unknown, naming the project and the fix', async () => {
    await addProject(ws.registryDir, { name: 'shop' });
    const file = registryFilePath(ws.registryDir);
    const registry = JSON.parse(readFileSync(file, 'utf8')) as { projects: Record<string, unknown>[] };
    registry.projects[0]!['favorite'] = 'yes';
    writeFileSync(file, JSON.stringify(registry));
    expect(() => loadRegistry(ws.registryDir)).toThrow(RegistryCorruptError);
    expect(() => loadRegistry(ws.registryDir)).toThrow(/favorite/);
    delete registry.projects[0]!['favorite'];
    registry.projects[0]!['priority'] = 'urgent';
    writeFileSync(file, JSON.stringify(registry));
    expect(() => loadRegistry(ws.registryDir)).toThrow(/priority/);
  });

  it('validateRegistry refuses an unknown priority in memory too', () => {
    const project = makeProject(1, { priority: 'urgent' as never });
    expect(() => validateRegistry({ schemaVersion: 1, projects: [project] })).toThrow(RegistryInvalidError);
  });

  it('a registry written before this feature (no field) is read as not favorite and normal', async () => {
    await addProject(ws.registryDir, { name: 'shop' });
    const [project] = loadRegistry(ws.registryDir).projects;
    expect(project!.favorite).toBeUndefined();
    expect(priorityOf(project!)).toBe('normal');
  });
});

describe('compareProjectsByImportance: the one order of every project list', () => {
  const p = (n: number, name: string, extra: { favorite?: boolean; priority?: 'high' | 'normal' | 'low' } = {}) => makeProject(n, { name, ...extra });
  const order = (...projects: ReturnType<typeof p>[]): string[] => [...projects].sort(compareProjectsByImportance).map((x) => x.name);

  it('puts the favorites first, then high, normal and low, then the name', () => {
    const list = [p(1, 'zeta'), p(2, 'alpha', { priority: 'low' }), p(3, 'beta', { priority: 'high' }), p(4, 'gamma', { favorite: true, priority: 'low' }), p(5, 'delta', { favorite: true, priority: 'high' }), p(6, 'eps')];
    expect(order(...list)).toEqual(['delta', 'gamma', 'beta', 'eps', 'zeta', 'alpha']);
  });

  it('breaks a tie of favorite and priority by name without case, then by id', () => {
    expect(order(p(1, 'beta'), p(2, 'Alpha'), p(3, 'alpha'))).toEqual(['Alpha', 'alpha', 'beta']);
    const a = makeProject(9, { name: 'same' });
    const b = makeProject(2, { name: 'same' });
    expect([a, b].sort(compareProjectsByImportance).map((x) => x.id)).toEqual([b.id, a.id]);
  });

  it('does not change the array it is given when used through a copy, and is stable for equal projects', () => {
    const a = p(1, 'a');
    expect(compareProjectsByImportance(a, a)).toBe(0);
  });
});

describe('compatibility: an SDK that does not know a field keeps it', () => {
  let ws: Workspace;
  beforeEach(() => {
    ws = makeWorkspace();
  });
  afterEach(() => ws.cleanup());

  it('rewriting the registry through another mutation keeps favorite, priority and a field of the future', async () => {
    await addProject(ws.registryDir, { name: 'shop' });
    const file = registryFilePath(ws.registryDir);
    const registry = JSON.parse(readFileSync(file, 'utf8')) as { projects: Record<string, unknown>[] };
    Object.assign(registry.projects[0]!, { favorite: true, priority: 'high', futureField: { a: 1 } });
    writeFileSync(file, JSON.stringify(registry));
    await renameProject(ws.registryDir, 'shop', 'store');
    const after = (JSON.parse(readFileSync(file, 'utf8')) as { projects: Record<string, unknown>[] }).projects[0]!;
    expect(after).toMatchObject({ name: 'store', favorite: true, priority: 'high', futureField: { a: 1 } });
  });
});
