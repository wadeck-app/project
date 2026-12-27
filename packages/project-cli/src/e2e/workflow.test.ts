import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');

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

const workflows = join(repoRoot, '.github', 'workflows');
const workflow = parse(readFileSync(join(workflows, 'publish.yml'), 'utf8')) as { name: string; jobs: Record<string, Job> };
const crossOs = parse(readFileSync(join(workflows, 'cross-os.yml'), 'utf8')) as { name: string; on: Record<string, unknown>; permissions: Record<string, string>; jobs: Record<string, Job & { if?: string }> };

const ADVISORY_OS = ['windows-latest', 'macos-latest'];

describe('publish.yml', () => {
  it('builds, tests and publishes on ubuntu only: no OS matrix, no gate, publish waits for the tests only', () => {
    const tests = workflow.jobs['build-and-test']!;
    expect(tests['runs-on']).toBe('ubuntu-latest');
    expect(tests.strategy).toBeUndefined();
    expect(workflow.jobs['gate']).toBeUndefined();
    expect([workflow.jobs['publish']!.needs].flat()).toEqual(['build-and-test']);
    for (const [name, job] of Object.entries(workflow.jobs)) {
      expect(job['runs-on'], name).toBe('ubuntu-latest');
    }
  });

  it('hands the published version to cross-os.yml in an artifact (a workflow_run cannot read job outputs)', () => {
    const job = workflow.jobs['publish-version']!;
    expect([job.needs].flat()).toEqual(['publish']);
    expect(job.steps.some((s) => s.run?.includes('needs.publish.outputs.version'))).toBe(true);
    expect(job.steps.find((s) => s.uses?.startsWith('actions/upload-artifact'))!.with).toMatchObject({ name: 'published-version' });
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

    it('runs after publish only (it is skipped when publish did not run), on ubuntu', () => {
      expect([job.needs].flat()).toEqual(['publish']);
      expect(job.strategy).toBeUndefined();
      expect(job['runs-on']).toBe('ubuntu-latest');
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

describe('cross-os.yml', () => {
  it('has its own name, apart from the main workflow in the Actions list', () => {
    expect(crossOs.name).toBe('Cross-OS (advisory)');
    expect(crossOs.name).not.toBe(workflow.name);
  });

  it('runs the tests on push and pull request, and the post-publish checks when the main workflow completes', () => {
    expect(Object.keys(crossOs.on).sort()).toEqual(['pull_request', 'push', 'workflow_run']);
    expect(crossOs.on['workflow_run']).toEqual({ workflows: [workflow.name], types: ['completed'] });
  });

  it('never publishes: read-only token, no publish step, nothing in the main workflow needs it', () => {
    expect(crossOs.permissions).toEqual({ contents: 'read', packages: 'read' });
    for (const job of Object.values(crossOs.jobs)) {
      for (const step of job.steps) expect(step.run ?? '').not.toContain('npm publish');
    }
    expect(JSON.stringify(workflow.jobs)).not.toContain('cross-os');
  });

  it('runs the tests on Windows and macOS, as the main workflow did before the split', () => {
    const job = crossOs.jobs['tests']!;
    expect(job.strategy!.matrix.os).toEqual(ADVISORY_OS);
    expect(job.strategy!['fail-fast']).toBe(false);
    expect(job.if).toBe("github.event_name != 'workflow_run'");
    const commands = job.steps.map((s) => s.run ?? '');
    for (const c of ['npm run build', 'npm run check']) expect(commands).toContain(c);
    expect(commands.some((c) => c.includes('npm test 2>&1 | tee'))).toBe(true);
  });

  it('verifies the install and the update of the version just published on Windows and macOS, only after a successful publication run', () => {
    const job = crossOs.jobs['verify-install']!;
    expect(job.strategy!.matrix.os).toEqual(ADVISORY_OS);
    expect(job.strategy!['fail-fast']).toBe(false);
    expect(job.if).toContain("github.event_name == 'workflow_run'");
    expect(job.if).toContain("conclusion == 'success'");
    expect(job.if).toContain("event != 'pull_request'");
    expect(job.env).toMatchObject({ VERIFY_PACKAGE: '@wadeck-app/project-cli', VERIFY_BIN: 'project' });
    const download = job.steps.find((s) => s.uses?.startsWith('actions/download-artifact'))!;
    expect(download.with).toMatchObject({ name: 'published-version', 'run-id': '${{ github.event.workflow_run.id }}' });
    const commands = job.steps.map((s) => s.run ?? '');
    expect(commands.some((c) => c.includes('verify-install.sh'))).toBe(true);
    expect(commands.some((c) => c.includes('verify-update.sh'))).toBe(true);
  });
});
