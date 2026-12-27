// Logic of the bin shim (ci/templates/bin-shim.js.tmpl) with every side effect injected, so every platform runs on any host.
//
// The project CLI is ONE plain-JavaScript package: no Go launcher, no platform package (a company MDM flags an unsigned executable).
// These tests pin: node runs the bundle for EVERY command, the args travel as an array, a failure is never silent, an unsupported host
// runs nothing, and the shim carries no trace of a native launcher.
import { readFileSync } from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TEMPLATE = path.join(__dirname, '..', '..', 'ci', 'templates', 'bin-shim.js.tmpl');
const PLATFORMS = 'win32-x64,darwin-arm64,linux-x64';

interface Call {
  bin: string;
  args: string[];
  opts: { stdio: string; windowsHide: boolean; env: NodeJS.ProcessEnv };
}

interface Deps {
  platform: string;
  arch: string;
  args: string[];
  env: NodeJS.ProcessEnv;
  nodePath: string;
  bundlePath: string;
  exists: (p: string) => boolean;
  execFile: (bin: string, args: string[], opts: Call['opts']) => void;
  stderr: { write: (s: string) => unknown };
}

/** Renders the template as generate-dist-package.sh does and loads it WITHOUT running its entry point. */
function loadRun(): (deps: Deps) => number {
  const source = readFileSync(TEMPLATE, 'utf8')
    .replaceAll('{{CLI_NAME}}', 'project')
    .replaceAll('{{PKG_NAME}}', '@wadeck-app/project-cli')
    .replaceAll('{{PLATFORMS}}', PLATFORMS)
    .replaceAll('{{INJECT_BUNDLE_OVERRIDE}}', 'true')
    .replace(/^#!.*\n/, '');
  const mod: { exports: { run?: (deps: Deps) => number } } = { exports: {} };
  // require.main is undefined here, so `require.main === module` is false: the shim does not run itself.
  new Function('module', 'exports', 'require', '__dirname', source)(mod, mod.exports, () => undefined, '/pkg/bin');
  if (mod.exports.run === undefined) throw new Error('the rendered shim does not export run()');
  return mod.exports.run;
}

function setup(over: Partial<Deps> = {}) {
  const calls: Call[] = [];
  const err: string[] = [];
  const deps: Deps = {
    platform: 'linux',
    arch: 'x64',
    args: ['list'],
    env: { PATH: '/usr/bin' },
    nodePath: '/usr/local/bin/node',
    bundlePath: '/pkg/project.cjs',
    exists: () => true,
    execFile: (bin, args, opts) => {
      calls.push({ bin, args, opts });
    },
    stderr: { write: (s) => err.push(s) },
    ...over,
  };
  return { deps, calls, err: () => err.join('') };
}

describe('bin shim of the project CLI', () => {
  it.each([
    ['win32', 'x64'],
    ['darwin', 'arm64'],
    ['linux', 'x64'],
  ])('%s-%s: runs node on the bundle with the args as an array, whatever the command', (platform, arch) => {
    const run = loadRun();
    for (const args of [['list'], ['cli', 'update'], ['start'], ['show', 'my project', '--json']]) {
      const t = setup({ platform, arch, args });
      expect(run(t.deps)).toBe(0);
      expect(t.calls).toHaveLength(1);
      expect(t.calls[0]!.bin).toBe('/usr/local/bin/node');
      expect(t.calls[0]!.args).toEqual(['/pkg/project.cjs', ...args]);
    }
  });

  it('tells the bundle its own path with LAUNCHER_BUNDLE_OVERRIDE, replacing the one a parent CLI leaked, and keeps the rest of the environment', () => {
    const run = loadRun();
    const t = setup({ env: { PATH: '/usr/bin', LAUNCHER_BUNDLE_OVERRIDE: '/elsewhere/queue.cjs' } });
    run(t.deps);
    expect(t.calls[0]!.opts.env.LAUNCHER_BUNDLE_OVERRIDE).toBe('/pkg/project.cjs');
    expect(t.calls[0]!.opts.env.PATH).toBe('/usr/bin');
    expect(t.calls[0]!.opts.windowsHide).toBe(true);
  });

  it('inherits stdio by default; --cli-background / --cli-foreground select it and are stripped (last wins)', () => {
    const run = loadRun();
    const plain = setup();
    run(plain.deps);
    expect(plain.calls[0]!.opts.stdio).toBe('inherit');
    const background = setup({ args: ['list', '--cli-background'] });
    run(background.deps);
    expect(background.calls[0]!.opts.stdio).toBe('ignore');
    expect(background.calls[0]!.args).toEqual(['/pkg/project.cjs', 'list']);
    const last = setup({ args: ['--cli-background', 'list', '--cli-foreground'] });
    run(last.deps);
    expect(last.calls[0]!.opts.stdio).toBe('inherit');
  });

  it('exits with the exit code of the bundle', () => {
    const run = loadRun();
    const t = setup({
      execFile: () => {
        throw Object.assign(new Error('failed'), { status: 3 });
      },
    });
    expect(run(t.deps)).toBe(3);
  });

  it('never fails silently when node cannot run: says the code, the bundle and the fix, exit 1', () => {
    const run = loadRun();
    const t = setup({
      execFile: () => {
        throw Object.assign(new Error('spawn node ENOENT'), { code: 'ENOENT', status: null });
      },
    });
    expect(run(t.deps)).toBe(1);
    expect(t.err()).toContain('ENOENT');
    expect(t.err()).toContain('/pkg/project.cjs');
    expect(t.err()).toContain('npm install -g @wadeck-app/project-cli');
  });

  it('reports a command killed by a signal, exit 1', () => {
    const run = loadRun();
    const t = setup({
      execFile: () => {
        throw Object.assign(new Error('killed'), { status: null, signal: 'SIGKILL' });
      },
    });
    expect(run(t.deps)).toBe(1);
    expect(t.err()).toContain('SIGKILL');
  });

  it('bundle missing: names the file, says incomplete, gives the reinstall command, runs nothing', () => {
    const run = loadRun();
    const t = setup({ exists: () => false });
    expect(run(t.deps)).toBe(1);
    expect(t.err()).toContain('/pkg/project.cjs');
    expect(t.err()).toContain('incomplete');
    expect(t.err()).toContain('npm install -g @wadeck-app/project-cli');
    expect(t.calls).toHaveLength(0);
  });

  it.each([
    ['darwin', 'x64'],
    ['linux', 'arm64'],
    ['win32', 'arm64'],
    ['freebsd', 'x64'],
  ])('%s-%s: refused before anything runs, with the supported list', (platform, arch) => {
    const run = loadRun();
    const t = setup({ platform, arch, exists: () => false });
    expect(run(t.deps)).toBe(1);
    expect(t.err()).toContain(`unsupported platform ${platform}-${arch}`);
    expect(t.err()).toContain(PLATFORMS.split(',').join(', '));
    expect(t.calls).toHaveLength(0);
  });

  it('carries no trace of a native launcher or of a platform package', () => {
    const source = readFileSync(TEMPLATE, 'utf8');
    // Executable code only: the header comments say "NO native file, NO per-platform package" on purpose.
    const code = source.split('\n').filter((line) => !line.trimStart().startsWith('//')).join('\n');
    expect(code).not.toMatch(/\.exe\b|require\.resolve|-cli-\{\{|optionalDependencies/);
  });
});
