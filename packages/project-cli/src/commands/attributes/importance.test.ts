import { type Project, loadRegistry } from '@wadeck-app/project-sdk';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { type Harness, makeHarness } from '../../testHelpers.js';

describe('favorite and priority commands', () => {
  let h: Harness;
  let shop: string;

  beforeEach(async () => {
    h = makeHarness();
    shop = h.dir('shop');
    const result = await h.cli(['add', shop, '--alias', 'sh']);
    expect(result.err, 'setup: add shop').not.toContain('error:');
  });
  afterEach(() => h.cleanup());

  const project = (): Project => loadRegistry(h.registryDir).projects.find((p) => p.name === 'shop')!;

  it('favorite marks the project, says it, and is a no-op message when it already is', async () => {
    const first = await h.cli(['favorite', 'shop']);
    expect(first.code).toBe(0);
    expect(first.out).toBe(`${'shop'} (${project().id}) is now a favorite`);
    expect(project().favorite).toBe(true);
    const again = await h.cli(['favorite', 'shop']);
    expect(again.out).toBe(`shop (${project().id}) is already a favorite, nothing changed`);
  });

  it('unfavorite removes the mark, and says so when there was none', async () => {
    await h.cli(['favorite', 'shop']);
    const result = await h.cli(['unfavorite', 'sh']);
    expect(result.out).toBe(`shop (${project().id}) is no longer a favorite`);
    expect(project().favorite).toBeUndefined();
    expect((await h.cli(['unfavorite', 'shop'])).out).toBe(`shop (${project().id}) is not a favorite, nothing changed`);
  });

  it('acts on the project of the cwd when no reference is given', async () => {
    const result = await h.cli(['favorite'], { cwd: shop });
    expect(result.code).toBe(0);
    expect(project().favorite).toBe(true);
  });

  it('priority sets high or low, normal removes it, and prints the change', async () => {
    expect((await h.cli(['priority', 'shop', 'high'])).out).toBe(`priority of shop (${project().id}): normal -> high`);
    expect(project().priority).toBe('high');
    expect((await h.cli(['priority', 'shop', 'low'])).out).toBe(`priority of shop (${project().id}): high -> low`);
    expect((await h.cli(['priority', 'shop', 'normal'])).out).toBe(`priority of shop (${project().id}): low -> normal`);
    expect(project().priority).toBeUndefined();
    expect((await h.cli(['priority', 'shop', 'normal'])).out).toBe(`priority of shop (${project().id}) is already normal, nothing changed`);
  });

  it('refuses an unknown priority with the accepted values, exit code 2 or more, nothing written', async () => {
    const result = await h.cli(['priority', 'shop', 'urgent']);
    expect(result.code).not.toBe(0);
    expect(result.err).toMatch(/high, normal, low/);
    expect(project().priority).toBeUndefined();
  });

  it('show prints both, and the JSON carries them', async () => {
    await h.cli(['favorite', 'shop']);
    await h.cli(['priority', 'shop', 'high']);
    const text = (await h.cli(['show', 'shop'])).out;
    expect(text).toContain('  favorite: yes');
    expect(text).toContain('  priority: high');
    expect(JSON.parse((await h.cli(['show', 'shop', '--json'])).out)).toMatchObject({ favorite: true, priority: 'high' });
  });

  it('show says no and normal for a project that has neither', async () => {
    const text = (await h.cli(['show', 'shop'])).out;
    expect(text).toContain('  favorite: no');
    expect(text).toContain('  priority: normal');
  });

  it('list marks the favorites and shows the priority, in the order of the registry (the CLI does not reorder)', async () => {
    await h.cli(['add', h.dir('blog')]);
    await h.cli(['favorite', 'blog']);
    await h.cli(['priority', 'blog', 'high']);
    const out = (await h.cli(['list'])).out.split('\n');
    expect(out[0]).toMatch(/FAV\s+PRIORITY/);
    const row = (name: string) => out.find((line) => line.trim().split(/\s+/)[1] === name)!;
    expect(row('blog')).toMatch(/\*\s+high/);
    expect(row('shop')).not.toMatch(/\*/);
    expect(out.findIndex((l) => l.includes('shop'))).toBeLessThan(out.findIndex((l) => l.includes('blog')));
  });
});
