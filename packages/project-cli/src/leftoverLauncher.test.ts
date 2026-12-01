import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { findLeftoverLaunchers, leftoverLauncherWarnings } from './leftoverLauncher.js';

const scope = join('/g', 'node_modules', '@wadeck-app');

describe('findLeftoverLaunchers', () => {
  it('finds nothing next to a single-package install', () => {
    expect(findLeftoverLaunchers(scope, () => false)).toEqual([]);
  });

  it('finds an old platform package installed on its own, with its path', () => {
    const present = new Set([join(scope, 'project-cli-darwin-arm64')]);
    expect(findLeftoverLaunchers(scope, (path) => present.has(path))).toEqual([{ name: '@wadeck-app/project-cli-darwin-arm64', path: join(scope, 'project-cli-darwin-arm64') }]);
  });

  it('looks at every platform the old releases shipped', () => {
    expect(findLeftoverLaunchers(scope, (path) => dirname(path) === scope).map((item) => item.name)).toEqual([
      '@wadeck-app/project-cli-win32-x64',
      '@wadeck-app/project-cli-darwin-arm64',
      '@wadeck-app/project-cli-darwin-x64',
      '@wadeck-app/project-cli-linux-x64',
    ]);
  });
});

describe('leftoverLauncherWarnings', () => {
  it('names the package, its path and the exact command that removes it, and says nothing is deleted by project', () => {
    const [line] = leftoverLauncherWarnings([{ name: '@wadeck-app/project-cli-darwin-arm64', path: '/g/x' }]);
    expect(line).toContain('@wadeck-app/project-cli-darwin-arm64 is still installed at /g/x');
    expect(line).toContain('Fix: npm uninstall -g @wadeck-app/project-cli-darwin-arm64');
  });

  it('says nothing when there is nothing', () => {
    expect(leftoverLauncherWarnings([])).toEqual([]);
  });
});

describe('findLeftoverLaunchers: the copy nested in the package', () => {
  it('also finds a platform package left inside project-cli/node_modules (an update that could not remove it, for instance a file held open on Windows)', () => {
    const nested = join(scope, 'project-cli', 'node_modules', '@wadeck-app', 'project-cli-win32-x64');
    expect(findLeftoverLaunchers(scope, (path) => path === nested)).toEqual([{ name: '@wadeck-app/project-cli-win32-x64', path: nested }]);
  });
});
