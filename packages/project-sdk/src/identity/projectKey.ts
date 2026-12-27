import { InvalidKeyError, KeyTakenError } from '../errors.js';
import { describeProject, projectRef } from '../projects/projects.js';
import { resolveReference } from './references.js';
import type { Project, Registry } from '../types.js';
import { type MutationOptions, updateRegistry } from '../registry/update.js';

export const MIN_KEY_LENGTH = 2;
export const MAX_KEY_LENGTH = 10;
const KEY_PATTERN = /^[A-Z][A-Z0-9]*$/;

/**
 * Throws InvalidKeyError unless `key` is 2 to 10 uppercase ASCII letters or digits starting with a letter (`TASK`, `SHOP2`): the form of a Jira project key,
 * so ids such as `TASK-1` stay readable and cannot be mistaken for a number. A lowercase key is refused (not silently changed) with the uppercase form to type.
 */
export function validateKey(key: string): void {
  if (typeof key === 'string' && key.length >= MIN_KEY_LENGTH && key.length <= MAX_KEY_LENGTH && KEY_PATTERN.test(key)) {
    return;
  }
  const upper = typeof key === 'string' ? key.toUpperCase() : '';
  const hint = typeof key === 'string' && key !== upper && upper.length >= MIN_KEY_LENGTH && upper.length <= MAX_KEY_LENGTH && KEY_PATTERN.test(upper) ? `; did you mean '${upper}'? (keys are uppercase, nothing was changed)` : '';
  throw new InvalidKeyError(
    `'${String(key)}' is not a valid project key: it must be ${MIN_KEY_LENGTH} to ${MAX_KEY_LENGTH} uppercase ASCII letters or digits starting with a letter, matching ^[A-Z][A-Z0-9]*$ (for example 'TASK')${hint}`,
    { key: String(key) },
  );
}

/** The live project that holds `key`, or undefined. */
export function findProjectByKey(registry: Registry, key: string): Project | undefined {
  return registry.projects.find((p) => p.key === key);
}

/**
 * Sets the key of a project (Jira-style, e.g. TASK) or removes it with null. The key must be valid (validateKey) and held by no other live project
 * (KeyTakenError names the holder); setting the key the project already has is a no-op. Changing or clearing a key does not touch the ids other tools
 * already issued with it: that is theirs to handle (the registry only stores the key).
 */
export function setKey(registryDir: string, ref: string, key: string | null, options: MutationOptions = {}): Promise<Project> {
  if (key !== null) {
    try {
      validateKey(key);
    } catch (error) {
      return Promise.reject(error);
    }
  }
  return updateRegistry(
    registryDir,
    (registry) => {
      const project = resolveReference(registry, ref);
      if (key === null) {
        delete project.key;
      } else {
        const owner = findProjectByKey(registry, key);
        if (owner !== undefined && owner.id !== project.id) {
          throw new KeyTakenError(
            `'${key}' is already the key of ${describeProject(owner)}; choose another key, or clear that one first ('project key clear ${owner.id}'); nothing was changed`,
            { key, owner: projectRef(owner) },
          );
        }
        project.key = key;
      }
      return { result: project };
    },
    options,
  );
}
