import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bashCommand, isolatedCliEnv, removeTempDir, significantStderr } from '../testHelpers.js';

const packageDir = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const repoRoot = join(packageDir, '..', '..');
const bundleDir = join(packageDir, 'dist-bundle');
const tsx = join(repoRoot, 'node_modules', '.bin', process.platform === 'win32' ? 'tsx.cmd' : 'tsx');
const STAMP = '2099.1.2-003-deadbeef';

interface Outcome {
  status: number | null;
  stdout: string;
  stderr: string;
}

function runBundleScript(env: NodeJS.ProcessEnv): Outcome {
  const { BUNDLE_VERSION: _inherited, ...rest } = process.env;
  const result = spawnSync(tsx, ['ci/scripts/bundle.ts'], { cwd: packageDir, env: { ...rest, ...env }, encoding: 'utf8', shell: process.platform === 'win32' });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

// Every bundle run schedules a background update after its command: it must never see the real config folder or the real global npm,
// and "autoUpdate: false" (written by isolatedCliEnv) keeps it from ever installing anything.
const sandbox = mkdtempSync(join(tmpdir(), 'project-cli-dist-env-'));
const isolatedEnv = isolatedCliEnv(sandbox);
afterAll(() => removeTempDir(sandbox));

/** Every file under a folder, relative and with forward slashes, sorted. */
function filesUnder(dir: string, prefix = ''): string[] {
  return readdirSync(dir, { withFileTypes: true })
    .flatMap((entry) => (entry.isDirectory() ? filesUnder(join(dir, entry.name), `${prefix}${entry.name}/`) : [`${prefix}${entry.name}`]))
    .sort();
}

/** Paths compared the way Windows does: separators and case do not matter. */
const samePath = (path: string): string => path.split(String.fromCharCode(92)).join('/').toLowerCase();

async function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as { port: number };
      server.close(() => resolve(port));
    });
  });
}

function node(script: string, args: string[]): Outcome {
  const result = spawnSync(process.execPath, [script, ...args], { encoding: 'utf8', env: { ...process.env, ...isolatedEnv } });
  return { status: result.status, stdout: result.stdout.trim(), stderr: result.stderr.trim() };
}

// The steps below build and use the same dist-bundle folder: they run in order, in this file only.
describe('the bundle (ci/scripts/bundle.ts)', () => {
  it('refuses to build without BUNDLE_VERSION, and says so', () => {
    const missing = runBundleScript({});
    expect(missing.status).not.toBe(0);
    expect(missing.stderr).toContain('BUNDLE_VERSION');
    expect(missing.stderr).toContain('refusing to build');
    const empty = runBundleScript({ BUNDLE_VERSION: '' });
    expect(empty.status).not.toBe(0);
    expect(empty.stderr).toContain('refusing to build');
  });

  it('builds project.cjs and project-updater.cjs stamped with the version', () => {
    const built = runBundleScript({ BUNDLE_VERSION: STAMP });
    // npm prints its own warnings on the runner (setup-node writes an npmrc with an unknown key): only real errors count.
    // The packaging of the app-module prints one "optional module ... was not found" warning per provider that is not installed (task, queue,
    // flow are never dependencies of this repository): expected, and not an error.
    // The four views contributed to a slot of another module (task, queue, flow) get one "typed binding check, not judged" note each: their $sources
    // are those of the host page, declared in the module that owns the slot (information, not a finding; any other typed-binding warning stays an error).
    const CONTRIBUTIONS = ['task-project-link', 'queue-project-link', 'flow-execution-project-link', 'flow-executions-project-link'];
    const lines = significantStderr(built.stderr).split('\n');
    const notJudged = lines.filter((line) => line.startsWith('warning: typed binding check, not judged: '));
    const contributed = notJudged.filter((line) => line.includes('is contributed to the slot'));
    expect(contributed.map((line) => /\.\/src\/dsl-views\/([\w-]+)\.yaml is contributed to the slot/.exec(line)?.[1]).sort()).toEqual([...CONTRIBUTIONS].sort());
    // A binding the check cannot compare to a prop type (an expression such as $concat(...) or $ctx.x, or a node inside a map it does not walk) is reported as "binding-unchecked": information, not a finding. A wrongly typed binding is another warning and stays an error.
    const unchecked = notJudged.filter((line) => line.startsWith('warning: typed binding check, not judged: [pageTypesGenerator] binding-unchecked: '));
    const unexpected = lines.filter((line) => !line.startsWith('warning: optional module ') && !contributed.includes(line) && !unchecked.includes(line));
    expect(unexpected.join('\n')).toBe('');
    expect(built.status).toBe(0);
    expect(existsSync(join(bundleDir, 'project.cjs'))).toBe(true);
    expect(existsSync(join(bundleDir, 'project-updater.cjs'))).toBe(true);
  });

  it('packages the app-module next to the bundles: a registrable manifest stamped with the same version, and its backend', () => {
    const manifestFile = join(bundleDir, 'app-module', 'manifest.json');
    expect(existsSync(manifestFile), 'dist-bundle/app-module/manifest.json: bundle.ts must run the bundle of app-module-project').toBe(true);
    const manifest = JSON.parse(readFileSync(manifestFile, 'utf8')) as { id: string; version: string; backendEntryPath: string };
    expect(manifest).toMatchObject({ id: 'project', version: STAMP });
    expect(existsSync(join(bundleDir, 'app-module', manifest.backendEntryPath))).toBe(true);
  });

  it('keeps the updater bundle under 500 KB', () => {
    expect(statSync(join(bundleDir, 'project-updater.cjs')).size).toBeLessThan(500 * 1024);
  });

  it('does not put the CLI runtime in the updater: it registers with the app-core SDK, nothing of the commands', () => {
    const updater = readFileSync(join(bundleDir, 'project-updater.cjs'), 'utf8');
    expect(updater).toContain('registerModule');
    expect(updater).not.toContain('paths remove');
  });

  it('carries the capability marker the install check greps for in the updater of the previous version', () => {
    expect(readFileSync(join(bundleDir, 'project-updater.cjs'), 'utf8')).toContain('reregister-on-update:v1');
  });

  it('bundles the updater that journals an install and repairs an interrupted one (shared-updater 2026.10.25-019 or later)', () => {
    const updater = readFileSync(join(bundleDir, 'project-updater.cjs'), 'utf8');
    expect(updater, 'the repair of an interrupted "npm install -g" is missing: the lockfile pins an old shared-updater').toContain('repairInterruptedInstall');
    expect(updater).toContain("'applying'");
  });

  it('prints the stamped version, whatever the package.json says', () => {
    expect(node(join(bundleDir, 'project.cjs'), ['--version'])).toMatchObject({ status: 0, stdout: STAMP });
  });

  it('passes its own self-check, which is what the updater runs on a new install', () => {
    const result = node(join(bundleDir, 'project.cjs'), ['cli', 'self-check']);
    expect(result.status, result.stderr).toBe(0);
    expect(result.stderr).toContain('[ok]');
    // The checks work in temporary registries: the registry of the user is not created.
    expect(existsSync(join(sandbox, 'xdg', 'project', 'registry.json'))).toBe(false);
  });
});

describe('project cli register with the bundle, app-core not running', () => {
  it('stages the app-module in the registry folder and leaves it for the next start of app-core: outcome deferred, exit 0, and says so', async () => {
    const appCoreConfig = join(sandbox, 'app-core');
    mkdirSync(appCoreConfig, { recursive: true });
    const env = { ...isolatedEnv, APP_CORE_CONFIG_DIR: appCoreConfig, APP_CORE_PORT: String(await freePort()) };
    const result = spawnSync(process.execPath, [join(bundleDir, 'project.cjs'), 'cli', 'register', '--json'], { encoding: 'utf8', env });
    expect(result.status, result.stderr).toBe(0);
    expect(JSON.parse(result.stdout)).toMatchObject({ ok: true, status: 'deferred' });
    const staged = join(sandbox, 'xdg', 'project', 'app-module', STAMP, 'manifest.json');
    expect(existsSync(staged), 'the staged copy must outlive the npm folder').toBe(true);
    const pickup = JSON.parse(readFileSync(join(appCoreConfig, 'modules', 'project.json'), 'utf8')) as { source: { path: string } };
    expect(samePath(pickup.source.path)).toBe(samePath(staged));
  });

  it('unregister with app-core not running removes the pending registration, exit 0', async () => {
    const env = { ...isolatedEnv, APP_CORE_CONFIG_DIR: join(sandbox, 'app-core'), APP_CORE_PORT: String(await freePort()) };
    const result = spawnSync(process.execPath, [join(bundleDir, 'project.cjs'), 'cli', 'unregister', '--json'], { encoding: 'utf8', env });
    expect(result.status, result.stderr).toBe(0);
    expect(JSON.parse(result.stdout)).toMatchObject({ ok: true, status: 'cleared' });
    expect(existsSync(join(sandbox, 'app-core', 'modules', 'project.json'))).toBe(false);
  });
});

describe('the generated package (ci/scripts/generate-dist-package.sh, copy-bundles.sh): ONE package, no native file', () => {
  let root: string;

  function bash(script: string, args: string[] = []): Outcome {
    // PLATFORMS as in publish.yml: Windows, Apple silicon and Linux x64
    const result = spawnSync(bashCommand(), [join(packageDir, 'ci', 'scripts', script).replace(/\\/g, '/'), ...args], { cwd: root, encoding: 'utf8', env: { ...process.env, PLATFORMS: 'win32-x64,darwin-arm64,linux-x64', INJECT_BUNDLE_OVERRIDE: '1' } });
    return { status: result.status, stdout: result.stdout, stderr: result.stderr };
  }

  function packageJson(name: string): Record<string, unknown> {
    return JSON.parse(readFileSync(join(root, 'packages', name, 'package.json'), 'utf8')) as Record<string, unknown>;
  }

  beforeAll(() => {
    for (const required of [join(bundleDir, 'project.cjs'), join(bundleDir, 'project-updater.cjs')]) {
      if (!existsSync(required)) {
        throw new Error(`${required} is missing: the bundle step above must have built it`);
      }
    }
    // A fake repository root: the scripts work on paths relative to it, as in CI.
    root = mkdtempSync(join(tmpdir(), 'project-cli-dist-'));
    const cli = join(root, 'packages', 'project-cli');
    mkdirSync(cli, { recursive: true });
    cpSync(bundleDir, join(cli, 'dist-bundle'), { recursive: true });
    cpSync(join(packageDir, 'README.md'), join(cli, 'README.md'));
  });

  afterAll(() => removeTempDir(root));

  it('generates the dist package under the published name, with no platform package and no optionalDependencies', () => {
    // The extra after ':' puts the app-module folder in the files of the dist package.
    const generated = bash('generate-dist-package.sh', ['project:app-module/']);
    expect(generated.status, generated.stderr).toBe(0);
    expect(packageJson('project-cli-dist')).toMatchObject({ name: '@wadeck-app/project-cli', bin: { project: './bin/project.js' } });
    expect(packageJson('project-cli-dist')).toMatchObject({ engines: { node: '>=24' } });
    expect(packageJson('project-cli-dist')).not.toHaveProperty('optionalDependencies');
    expect(packageJson('project-cli-dist')).not.toHaveProperty('dependencies');
    expect(packageJson('project-cli-dist')).not.toHaveProperty('private', true);
    expect((packageJson('project-cli-dist') as { files: string[] }).files).toContain('app-module/');
    // Nothing else is generated: no <cli>-cli-<platform> folder.
    expect(readdirSync(join(root, 'packages')).sort()).toEqual(['project-cli', 'project-cli-dist']);
  });

  it('generates a shim that starts with a node shebang, names the bundle and bakes in the platform list', () => {
    const shim = readFileSync(join(root, 'packages', 'project-cli-dist', 'bin', 'project.js'), 'utf8');
    expect(shim.split('\n')[0]).toBe('#!/usr/bin/env node');
    expect(shim).toContain("'win32-x64,darwin-arm64,linux-x64'.split(',')");
    expect(shim).toContain("'project.cjs'");
    expect(shim).toContain("'true' === 'true'");
    expect(shim).not.toContain('{{');
  });

  it('copies the bundles, the app-module and the README into the package', () => {
    const copied = bash('copy-bundles.sh');
    expect(copied.status, copied.stderr).toBe(0);
    expect(filesUnder(join(root, 'packages', 'project-cli-dist', 'app-module'))).toEqual(filesUnder(join(bundleDir, 'app-module')));
  });

  it('publishes exactly the shim, the two bundles, the app-module, the README and the manifest in the dist package', () => {
    const dist = join(root, 'packages', 'project-cli-dist');
    const output = execFileSync('npm', ['pack', '--dry-run', '--json'], { cwd: dist, encoding: 'utf8', shell: process.platform === 'win32', stdio: ['ignore', 'pipe', 'pipe'] });
    const files = (JSON.parse(output) as { files: { path: string }[] }[])[0]!.files.map((f) => f.path).sort();
    const appModule = filesUnder(join(bundleDir, 'app-module')).map((file) => `app-module/${file}`);
    expect(appModule).toContain('app-module/manifest.json');
    expect(files).toEqual(['README.md', 'bin/project.js', 'package.json', 'project-updater.cjs', 'project.cjs', ...appModule].sort());
    // No native file, by name or by magic bytes (PE "MZ", ELF, Mach-O): a company MDM flags an unsigned executable.
    expect(files.filter((file) => /\.(exe|node|dll|dylib|so|a|lib)$/.test(file))).toEqual([]);
    for (const file of files) {
      const magic = readFileSync(join(dist, file)).subarray(0, 4).toString('hex');
      expect(magic, file).not.toMatch(/^(4d5a..00|7f454c46|feedface|feedfacf|cefaedfe|cffaedfe|cafebabe|bebafeca)$/);
    }
  });

  it('runs from the generated layout and prints the stamped version', () => {
    const result = node(join(root, 'packages', 'project-cli-dist', 'project.cjs'), ['--version']);
    expect(result).toMatchObject({ status: 0, stdout: STAMP });
  });
});
