import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { bashCommand, removeTempDir } from '../testHelpers.js';

const slashes = (path: string): string => path.replace(/\\/g, '/');
const hooks = slashes(join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'ci', 'verify-hooks.sh'));

describe('ci/verify-hooks.sh (hooks of the shared shared-cli ci/verify scripts)', () => {
  let work: string;
  beforeEach(() => {
    work = mkdtempSync(join(tmpdir(), 'project-cli-verifyhooks-'));
  });
  afterEach(() => removeTempDir(work));

  const bash = (script: string) =>
    spawnSync(bashCommand(), ['-c', `free_port() { echo 4242; }; source ${hooks}; ${script}`], { encoding: 'utf8', env: { ...process.env, VERIFY_ROOT: slashes(work) } });

  it('verify_hook_isolate gives app-core a config folder of its own in the temp root and a port: a registration must never reach the real app-core', () => {
    const result = bash('verify_hook_isolate >/dev/null; echo "$APP_CORE_CONFIG_DIR"; echo "$APP_CORE_PORT"');
    expect(result.status, result.stderr).toBe(0);
    const [dir, port] = result.stdout.trim().split(/\r?\n/);
    expect(slashes(dir!).toLowerCase()).toContain(slashes(work).toLowerCase());
    expect(existsSync(dir!)).toBe(true);
    expect(port).toBe('4242');
  });

  it('after the previous install, tells whether the previous updater re-registers and whether it ships the module (a package without them: both 0)', () => {
    const result = bash(`npm() { echo ${slashes(work)}; }; installed_package_dir() { echo ${slashes(work)}/pkg; }; mkdir -p ${slashes(work)}/pkg; : > ${slashes(work)}/pkg/project-updater.cjs; PREVIOUS=x; verify_hook_after_previous_install >/dev/null; echo "$PREVIOUS_RE_REGISTERS $PREVIOUS_SHIPS_APP_MODULE"`);
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout.trim()).toBe('0 0');
  });
});
