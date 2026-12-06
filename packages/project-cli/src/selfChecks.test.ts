import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { selfChecks } from './selfChecks.js';
import { removeTempDir } from './testHelpers.js';

const scratch = mkdtempSync(join(tmpdir(), 'project-selfcheck-scope-'));
afterAll(() => removeTempDir(scratch));

describe('selfChecks', () => {
  it('has named checks that all pass on a working install, without touching the real registry', async () => {
    const results = await Promise.all(selfChecks().map((check) => check()));
    expect(results.map((r) => r.name)).toEqual(['Version', 'Registry (temp)', 'Reference resolution (temp)', 'Launcher']);
    expect(results.filter((r) => !r.ok)).toEqual([]);
  });

  it('Launcher: ok and quiet when no old platform package is installed next to the package', async () => {
    const warnings: string[] = [];
    const scope = join(scratch, 'clean', 'node_modules', '@wadeck-app');
    mkdirSync(scope, { recursive: true });
    const launcher = selfChecks({ scopeDir: scope, warn: (line) => warnings.push(line) }).at(-1)!;
    expect(await launcher()).toMatchObject({ name: 'Launcher', ok: true, detail: 'no native launcher installed' });
    expect(warnings).toEqual([]);
  });

  it('Launcher: still ok when an old platform package stays on disk, but warns with the command that removes it (nothing is deleted)', async () => {
    const warnings: string[] = [];
    const scope = join(scratch, 'old', 'node_modules', '@wadeck-app');
    mkdirSync(join(scope, 'project-cli-linux-x64'), { recursive: true });
    const launcher = selfChecks({ scopeDir: scope, warn: (line) => warnings.push(line) }).at(-1)!;
    const result = await launcher();
    expect(result).toMatchObject({ name: 'Launcher', ok: true });
    expect(result.detail).toContain('1 old native launcher package');
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('npm uninstall -g @wadeck-app/project-cli-linux-x64');
  });
});

describe('selfChecks: Launcher outside an installed package', () => {
  it('says it did not look (no silent "none found") when the bundle is not installed under node_modules/@wadeck-app', async () => {
    const launcher = selfChecks({ scopeDir: join(scratch, 'somewhere', 'dist'), warn: () => undefined }).at(-1)!;
    const result = await launcher();
    expect(result.ok).toBe(true);
    expect(result.detail).toContain('skipped');
    expect(result.detail).toContain('not installed under node_modules/@wadeck-app');
  });
});

describe('selfChecks: Launcher finds a platform package left nested in the package', () => {
  it('warns about @wadeck-app/project-cli-win32-x64 left inside project-cli/node_modules (an update that could not remove it) with the uninstall command', async () => {
    const warnings: string[] = [];
    const scope = join(scratch, 'nested', 'node_modules', '@wadeck-app');
    mkdirSync(join(scope, 'project-cli', 'node_modules', '@wadeck-app', 'project-cli-win32-x64'), { recursive: true });
    const result = await selfChecks({ scopeDir: scope, warn: (line) => warnings.push(line) }).at(-1)!();
    expect(result).toMatchObject({ name: 'Launcher', ok: true });
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('npm uninstall -g @wadeck-app/project-cli-win32-x64');
    expect(warnings[0]).toContain(join('project-cli', 'node_modules'));
  });
});
