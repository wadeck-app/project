import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

interface Step {
  name?: string;
  uses?: string;
  run?: string;
  env?: Record<string, string>;
  shell?: string;
  if?: string;
  with?: Record<string, string>;
}

interface Job {
  needs?: string | string[];
  'runs-on'?: string;
  permissions?: Record<string, string>;
  outputs?: Record<string, string>;
  strategy?: { matrix: { os: string[] }; 'fail-fast'?: boolean };
  defaults?: { run?: { shell?: string } };
  steps: Step[];
}

const workflow = parse(readFileSync(join(repoRoot, '.github', 'workflows', 'publish.yml'), 'utf8')) as { jobs: Record<string, Job> };

const OS = ['ubuntu-latest', 'windows-latest', 'macos-latest'];

describe('publish.yml', () => {
  it('still builds and tests on the three systems before publishing', () => {
    expect(workflow.jobs['build-and-test']!.strategy!.matrix.os).toEqual(OS);
    // Publish waits for the gate of the matrix, never directly for it: one OS without a runner (macOS, cancelled) must not block the publication.
    expect([workflow.jobs['publish']!.needs].flat()).toEqual(['gate']);
  });

  describe('gate', () => {
    const gate = workflow.jobs['gate'] as unknown as { needs: string[]; if: string; permissions: Record<string, string>; steps: { uses: string; with: Record<string, string> }[] };

    it('follows the build-and-test matrix even when a leg is cancelled, and applies the shared matrix-gate to it', () => {
      expect([gate.needs].flat()).toEqual(['build-and-test']);
      expect(gate.if).toContain('!cancelled()');
      expect(gate.permissions).toEqual({ actions: 'read' });
      expect(gate.steps).toHaveLength(1);
      expect(gate.steps[0]!.uses).toBe('wadeck-app/ci-templates/.github/actions/matrix-gate@main');
      expect(gate.steps[0]!.with).toEqual({ job: 'build-and-test' });
    });
  });

  describe('build-and-test', () => {
    const steps = workflow.jobs['build-and-test']!.steps;
    const named = (text: string): Step => steps.find((s) => s.name?.includes(text))!;

    it('runs the tests in bash with their output kept in a file and the exit code of the tests (pipefail)', () => {
      const run = named('Run tests');
      expect(run.shell).toBe('bash');
      expect(run.run).toContain('set -o pipefail');
      expect(run.run).toContain('npm test 2>&1 | tee "${{ runner.temp }}/tests.log"');
    });

    it('annotates the end of the log when the job fails, right after the tests (a Windows failure is otherwise unreadable)', () => {
      const index = steps.indexOf(named('Annotate the failure of the tests'));
      expect(index).toBe(steps.indexOf(named('Run tests')) + 1);
      expect(steps[index]!.if).toBe('failure()');
      expect(steps[index]!.run).toContain('shared-cli/ci/verify/annotate-failure.mjs');
      expect(steps[index]!.run).toContain('tests.log');
      expect(existsSync(join(repoRoot, 'node_modules', '@wadeck-app', 'shared-cli', 'ci', 'verify', 'annotate-failure.mjs'))).toBe(true);
    });

    it('checks the app-core module (layout, manifest, slots) before the tests', () => {
      const check = named('Check the app-core module');
      expect(check.run).toBe('npm run check');
      expect(steps.indexOf(check)).toBeLessThan(steps.indexOf(named('Run tests')));
    });
  });

  it('publishes the app-module with the CLI: the generated dist package lists app-module/ (the extra is an argument)', () => {
    const generate = workflow.jobs['publish']!.steps.find((s) => s.run?.includes('generate-dist-package.sh'))!;
    expect(generate.run).toContain('generate-dist-package.sh project:app-module/');
  });

  it('publishes ONE plain-JavaScript package: no Go, no platform package, a guard against a native file, the same host list as the shim', () => {
    const steps = workflow.jobs['publish']!.steps;
    expect(steps.find((s) => s.run?.includes('generate-dist-package.sh'))!.env).toEqual({ PLATFORMS: 'win32-x64,darwin-arm64,linux-x64', INJECT_BUNDLE_OVERRIDE: '1' });
    for (const step of steps) {
      expect(step.uses ?? '', step.name).not.toContain('setup-go');
      expect(step.run ?? '', step.name).not.toMatch(/build-launcher|generate-platform-packages|copy-binaries|project-cli-(win32|darwin|linux)/);
    }
    const guard = steps.find((s) => s.name === 'Check the package before publishing it')!;
    // The guard is the shared verify-dist-package.sh, given the computed version: it checks the native files, the dependencies, the stamped version and the shim that ships.
    expect(guard.run).toContain('verify-dist-package.sh packages/project-cli-dist project "${{ steps.version.outputs.version }}"');
    const script = readFileSync(join(repoRoot, 'packages', 'project-cli', 'ci', 'scripts', 'verify-dist-package.sh'), 'utf8');
    expect(script).toContain('4d5a??00|7f454c46');
    expect(script).toContain('optionalDependencies');
    expect(script).toContain('0.0.0');
    expect(script).toContain('bin/${CLI}.js');
    // The guard runs before the publication of the package.
    const publish = steps.find((s) => s.run?.includes('npm publish') && s.name?.includes('main package'))!;
    expect(steps.indexOf(guard)).toBeLessThan(steps.indexOf(publish));
  });

  it('exposes the published version as an output of the publish job', () => {
    expect(workflow.jobs['publish']!.outputs).toEqual({ version: '${{ steps.version.outputs.version }}' });
  });

  describe('verify-install', () => {
    const job = workflow.jobs['verify-install']!;

    it('runs after publish only (it is skipped when publish did not run), on the three systems, without cancelling the others', () => {
      expect([job.needs].flat()).toEqual(['publish']);
      expect(job.strategy!.matrix.os).toEqual(OS);
      expect(job.strategy!['fail-fast']).toBe(false);
      expect(job['runs-on']).toBe('${{ matrix.os }}');
    });

    it('may only read packages (and the repository, for the scripts)', () => {
      expect(job.permissions).toEqual({ contents: 'read', packages: 'read' });
    });

    it('runs the shared scripts of shared-cli with the project hooks, for the published CLI', () => {
      expect(job.env).toMatchObject({ VERIFY_PACKAGE: '@wadeck-app/project-cli', VERIFY_BIN: 'project' });
      expect(job.env!['VERIFY_HOOKS']).toContain('packages/project-cli/ci/verify-hooks.sh');
      expect(existsSync(join(repoRoot, 'packages', 'project-cli', 'ci', 'verify-hooks.sh'))).toBe(true);
      // The shared scripts come from the dependency: they need the install
      expect(job.steps.some((s) => s.run?.startsWith('npm ci'))).toBe(true);
    });

    it('defines every hook of the app-module checks that the shared scripts call', () => {
      const hooks = readFileSync(join(repoRoot, 'packages', 'project-cli', 'ci', 'verify-hooks.sh'), 'utf8');
      for (const hook of ['verify_hook_isolate', 'verify_hook_install', 'verify_hook_after_previous_install', 'verify_hook_after_update', 'verify_hook_after_rollback', 'verify_hook_after_second_update']) {
        expect(hooks, hook).toContain(`${hook}() {`);
      }
    });

    it('installs from GitHub Packages with the token of the workflow, and runs the scripts in bash on every system', () => {
      const node = job.steps.find((s) => s.uses?.startsWith('actions/setup-node'))!;
      expect(node.with).toMatchObject({ 'registry-url': 'https://npm.pkg.github.com', scope: '@wadeck-app' });
      expect(job.defaults?.run?.shell).toBe('bash');
      // The annotation steps only read a local log: they get no token.
      expect(job.env!['NODE_AUTH_TOKEN']).toBe('${{ secrets.GITHUB_TOKEN }}');
    });

    it('keeps the output of each check in a log and annotates the end of it when the check fails', () => {
      for (const [script, log] of [
        ['verify-install.sh', 'verify-install.log'],
        ['verify-update.sh', 'verify-update.log'],
      ] as const) {
        const run = job.steps.find((s) => s.run?.includes(script))!;
        expect(run.run, script).toContain('set -o pipefail');
        expect(run.run, script).toContain(`tee "\${{ runner.temp }}/${log}"`);
        const next = job.steps[job.steps.indexOf(run) + 1]!;
        expect(next.if, script).toBe('failure()');
        expect(next.run, script).toContain('shared-cli/ci/verify/annotate-failure.mjs');
        expect(next.run, script).toContain(log);
      }
    });

    it('verifies the install of the version just published, then the update from the previous one, with scripts that can also be run locally', () => {
      const commands = job.steps.map((s) => s.run ?? '');
      expect(commands.some((c) => c.includes('verify-install.sh') && c.includes('${{ needs.publish.outputs.version }}'))).toBe(true);
      expect(commands.some((c) => c.includes('verify-update.sh') && c.includes('${{ needs.publish.outputs.version }}'))).toBe(true);
      for (const script of ['verify-install.sh', 'verify-update.sh', 'lib.sh', 'previous-version.mjs']) {
        expect(existsSync(join(repoRoot, 'node_modules', '@wadeck-app', 'shared-cli', 'ci', 'verify', script)), script).toBe(true);
      }
    });
  });
});
