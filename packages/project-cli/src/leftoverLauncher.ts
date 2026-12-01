/**
 * Before the project CLI became one JavaScript package (2026-12) it came with a platform package holding a Go executable (`project.exe` / `project`), unsigned: a company MDM flags it.
 * An update removes the copy nested in `project-cli`, but a copy installed on its own (a top-level `@wadeck-app/project-cli-<platform>` of an older global install) stays on disk.
 * `project cli self-check` says so and gives the command that removes it; nothing is ever deleted here.
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';

export const LEFTOVER_PLATFORM_PACKAGES = ['project-cli-win32-x64', 'project-cli-darwin-arm64', 'project-cli-darwin-x64', 'project-cli-linux-x64'] as const;

export interface LeftoverLauncher {
  /** The package name, e.g. `@wadeck-app/project-cli-darwin-arm64`. */
  name: string;
  path: string;
}

/**
 * The old platform packages next to this package (`<node_modules>/@wadeck-app/project-cli`) or left nested in it (`project-cli/node_modules/@wadeck-app`,
 * where an update that could not remove it, a file held open on Windows for instance, leaves it), empty when there is none.
 */
export function findLeftoverLaunchers(scopeDir: string, exists: (path: string) => boolean = existsSync): LeftoverLauncher[] {
  const places = [scopeDir, join(scopeDir, 'project-cli', 'node_modules', '@wadeck-app')];
  return places.flatMap((place) => LEFTOVER_PLATFORM_PACKAGES.filter((name) => exists(join(place, name))).map((name) => ({ name: `@wadeck-app/${name}`, path: join(place, name) })));
}

/** The warning lines for what was found, one per package, each with the exact command that removes it. */
export function leftoverLauncherWarnings(found: readonly LeftoverLauncher[]): string[] {
  return found.map(
    (item) => `${item.name} is still installed at ${item.path}: it holds the old unsigned project executable, which project no longer uses and a company MDM can flag. Fix: npm uninstall -g ${item.name}`,
  );
}
