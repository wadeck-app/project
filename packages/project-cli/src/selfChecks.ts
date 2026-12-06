import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { addAlias, addProject, loadRegistry, resolveReference } from '@wadeck-app/project-sdk';
import { type SelfCheckResult, leftoverPlatformPackageWarnings, scanLeftoverPlatformPackages, unreadableLeftoverWarnings } from '@wadeck-app/shared-cli';
import { ownBundlePath } from './ownBundle.js';
import { currentVersion } from './version.js';

type Check = () => Promise<SelfCheckResult>;

/** Runs `body`; any error becomes a failed result carrying the reason, never an escaped exception. */
function check(name: string, body: () => void | Promise<void>): Check {
  return async () => {
    try {
      await body();
      return { name, ok: true };
    } catch (error) {
      return { name, ok: false, detail: error instanceof Error ? error.message : String(error) };
    }
  };
}

/** Runs `body` against an empty registry in a temporary folder: a self-check never touches the real registry. */
async function inTempRegistry(body: (registryDir: string) => Promise<void>): Promise<void> {
  const root = mkdtempSync(join(tmpdir(), 'project-self-check-'));
  try {
    await body(join(root, 'registry'));
  } finally {
    rmSync(root, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 });
  }
}

export interface SelfCheckOptions {
  /** `<node_modules>/@wadeck-app`, where the old platform packages of an older global install would sit. Default: the one this bundle is installed in. */
  scopeDir?: string;
  /** Where the warnings go (default: stderr, as `[warn] launcher - ...`). */
  warn?: (line: string) => void;
}

/** The checks `project cli self-check` runs; the updater runs them on the freshly installed version before keeping it. */
export function selfChecks(options: SelfCheckOptions = {}): Check[] {
  // The bundle sits in <node_modules>/@wadeck-app/project-cli: the scope is two levels up.
  const scopeDir = options.scopeDir ?? dirname(dirname(ownBundlePath()));
  const warn = options.warn ?? ((line: string) => void process.stderr.write(`[warn] launcher - ${line}\n`));
  return [
    check('Version', () => {
      if (currentVersion() === '') {
        throw new Error('the version of the bundle is empty');
      }
    }),
    check('Registry (temp)', () =>
      inTempRegistry(async (registryDir) => {
        await addProject(registryDir, { name: 'self-check' });
        const projects = loadRegistry(registryDir).projects;
        if (projects.length !== 1 || projects[0]!.name !== 'self-check') {
          throw new Error(`expected the project that was just added, found ${JSON.stringify(projects.map((p) => p.name))}`);
        }
      }),
    ),
    check('Reference resolution (temp)', () =>
      inTempRegistry(async (registryDir) => {
        const added = await addProject(registryDir, { name: 'self-check' });
        await addAlias(registryDir, 'self-check', 'sc');
        const resolved = resolveReference(loadRegistry(registryDir), 'SC');
        if (resolved.id !== added.id) {
          throw new Error(`the alias resolved to ${resolved.id} instead of ${added.id}`);
        }
      }),
    ),
    // An old platform package (the unsigned Go executable) installed on its own survives the update: the check stays ok (the CLI works), the warning names the command that removes it.
    async () => {
      // Not run from <node_modules>/@wadeck-app/project-cli (a plain tsc build, a bundle copied elsewhere): there is nothing to look at, and "none found" would be a lie.
      if (basename(scopeDir) !== '@wadeck-app') {
        return { name: 'Launcher', ok: true, detail: `skipped: the bundle is not installed under node_modules/@wadeck-app (looked at ${scopeDir})` };
      }
      // Next to the package, and nested in it (an update that could not remove it, a file held open on Windows for instance): the shared scan looks at one folder.
      const places = [scopeDir, join(scopeDir, 'project-cli', 'node_modules', '@wadeck-app')];
      const scans = places.map((place) => scanLeftoverPlatformPackages(place, { cliName: 'project-cli' }));
      const found = scans.flatMap((scan) => scan.found);
      const unreadable = scans.flatMap((scan) => scan.unreadable);
      leftoverPlatformPackageWarnings(found, 'project').forEach(warn);
      unreadableLeftoverWarnings(unreadable).forEach(warn);
      const detail =
        found.length === 0 && unreadable.length === 0
          ? 'no native launcher installed'
          : `${found.length} old native launcher package(s) found, ${unreadable.length} path(s) not readable (see the warnings)`;
      return { name: 'Launcher', ok: true, detail };
    },
  ];
}
