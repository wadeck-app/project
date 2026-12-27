import { addProject, loadRegistry, setFavorite, setPriority } from '@wadeck-app/project-sdk';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { type World, makeModule, makeWorld } from '../testing/testKit.js';

let world: World;
beforeEach(() => {
  world = makeWorld();
});
afterEach(() => world.cleanup());

const find = (name: string) => loadRegistry(world.registryDir).projects.find((p) => p.name === name)!;

describe('favorite and priority routes', () => {
  it('PUT /projects/:ref/favorite marks the project, DELETE removes the mark, both with no body (a row action sends none)', async () => {
    await addProject(world.registryDir, { name: 'shop' });
    const module = makeModule();
    const on = await module.call('PUT', '/projects/shop/favorite');
    expect(on.status).toBe(200);
    expect(on.body.message).toBe('shop is now a favorite.');
    // violations-suppress: shared/no-emoji U+2605 is the typographic favorite marker of the tables
    expect(on.body.project).toMatchObject({ name: 'shop', favorite: true, favoriteText: '★' });
    expect(find('shop').favorite).toBe(true);
    const off = await module.call('DELETE', '/projects/shop/favorite');
    expect(off.body.message).toBe('shop is no longer a favorite.');
    expect(off.body.project).toMatchObject({ favorite: false, favoriteText: '' });
    expect(find('shop').favorite).toBeUndefined();
  });

  it('PUT /projects/:ref/priority sets high, low or normal, and answers the row with its text', async () => {
    await addProject(world.registryDir, { name: 'shop' });
    const module = makeModule();
    const high = await module.call('PUT', '/projects/shop/priority', { body: { priority: 'high' } });
    expect(high.body.message).toBe('Priority of shop: high.');
    expect(high.body.project).toMatchObject({ priority: 'high', priorityText: 'high' });
    expect((await module.call('PUT', '/projects/shop/priority', { body: { priority: 'normal' } })).body.project).toMatchObject({ priority: 'normal', priorityText: '-' });
    expect(find('shop').priority).toBeUndefined();
  });

  it('refuses an unknown priority with the accepted ones (400), a missing field and an unknown field, writing nothing', async () => {
    await addProject(world.registryDir, { name: 'shop' });
    const module = makeModule();
    const wrong = await module.call('PUT', '/projects/shop/priority', { body: { priority: 'urgent' } });
    expect(wrong.status).toBe(400);
    expect(wrong.body.message).toMatch(/high, normal, low/);
    expect((await module.call('PUT', '/projects/shop/priority', { body: {} })).status).toBe(400);
    expect((await module.call('PUT', '/projects/shop/priority', { body: { priority: 'high', extra: 1 } })).status).toBe(400);
    expect(find('shop').priority).toBeUndefined();
  });

  it('404 with the usual message for an unknown project', async () => {
    expect((await makeModule().call('PUT', '/projects/ghost/favorite')).status).toBe(404);
  });

  it('is part of the write guard (JSON content type required)', async () => {
    await addProject(world.registryDir, { name: 'shop' });
    const answer = await makeModule().call('PUT', '/projects/shop/favorite', { headers: { 'content-type': undefined } });
    expect(answer.status).toBe(415);
  });
});

describe('the lists show favorites first (the order of the SDK)', () => {
  it('GET /projects: favorites, then high, normal, low, then the name; the rows carry the fields', async () => {
    await addProject(world.registryDir, { name: 'zeta' });
    await addProject(world.registryDir, { name: 'alpha' });
    await addProject(world.registryDir, { name: 'beta' });
    await addProject(world.registryDir, { name: 'gamma' });
    await setFavorite(world.registryDir, 'zeta', true);
    await setPriority(world.registryDir, 'beta', 'high');
    await setPriority(world.registryDir, 'alpha', 'low');
    const { body } = await makeModule().call('GET', '/projects');
    expect(body.projects.map((p: { name: string }) => p.name)).toEqual(['zeta', 'beta', 'gamma', 'alpha']);
    // violations-suppress: shared/no-emoji U+2605 is the typographic favorite marker of the tables
    expect(body.projects[0]).toMatchObject({ favorite: true, favoriteText: '★', priority: 'normal', priorityText: '-' });
    expect(body.projects[1]).toMatchObject({ favorite: false, favoriteText: '', priority: 'high', priorityText: 'high' });
  });

  it('the parent choices of the forms use the same order', async () => {
    await addProject(world.registryDir, { name: 'zeta' });
    await addProject(world.registryDir, { name: 'alpha' });
    await setFavorite(world.registryDir, 'zeta', true);
    const { body } = await makeModule().call('GET', '/projects');
    expect(body.parentOptions.map((o: { label: string }) => o.label)).toEqual(['zeta', 'alpha']);
  });

  it('GET /projects/:ref carries favorite, priority, their text lines and the options of the priority select', async () => {
    const shop = await addProject(world.registryDir, { name: 'shop' });
    await setFavorite(world.registryDir, 'shop', true);
    await setPriority(world.registryDir, 'shop', 'low');
    const { body } = await makeModule().call('GET', `/projects/${shop.id}`);
    expect(body.project).toMatchObject({ favorite: true, priority: 'low', favoriteLine: 'Favorite: yes', priorityLine: 'Priority: low' });
    expect(body.options.priorities).toEqual([
      { value: 'high', label: 'high' },
      { value: 'normal', label: 'normal' },
      { value: 'low', label: 'low' },
    ]);
    expect(body.forms.priority).toEqual({ ref: shop.id, priority: 'low' });
  });
});

describe('GET /importance: only what orders the projects, by id', () => {
  it('answers the importance order without the rest of the registry (no paths, labels or git)', async () => {
    const plain = await addProject(world.registryDir, { name: 'plain', path: world.folder('plain') });
    const star = await addProject(world.registryDir, { name: 'star', path: world.folder('star') });
    await setFavorite(world.registryDir, star.id, true);
    await setPriority(world.registryDir, plain.id, 'low');
    const { status, body } = await makeModule().call('GET', '/importance');
    expect(status).toBe(200);
    expect(body.projects).toEqual([
      { id: star.id, name: 'star', favorite: true, priority: 'normal' },
      { id: plain.id, name: 'plain', favorite: false, priority: 'low' },
    ]);
    expect(body.count).toBe(2);
  });

  it('is empty for a registry that does not exist yet', async () => {
    expect((await makeModule().call('GET', '/importance')).body).toMatchObject({ count: 0, projects: [] });
  });
});
