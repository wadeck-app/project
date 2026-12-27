import { readFileSync, writeFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { InvalidKeyError, KeyTakenError, RegistryInvalidError, RestoreConflictError } from '../errors.js';
import { MAX_KEY_LENGTH, MIN_KEY_LENGTH, findProjectByKey, setKey, validateKey } from './projectKey.js';
import { addProject } from '../projects/projectMutations.js';
import { loadRegistry, registryFilePath } from '../registry/registryIo.js';
import { removeProject } from '../lifecycle/removal.js';
import { restoreProject } from '../lifecycle/restore.js';
import { type Workspace, makeWorkspace } from '../testHelpers.js';
import { validateRegistry } from '../registry/validate.js';

describe('project key (Jira-style, e.g. TASK)', () => {
  let ws: Workspace;
  beforeEach(() => {
    ws = makeWorkspace();
  });
  afterEach(() => ws.cleanup());

  const stored = (name: string) => loadRegistry(ws.registryDir).projects.find((p) => p.name === name)!;

  describe('validateKey', () => {
    it('accepts 2 to 10 uppercase letters or digits, starting with a letter', () => {
      for (const key of ['TASK', 'AB', 'A1', 'SHOP2', 'ABCDEFGHIJ']) {
        expect(() => validateKey(key), key).not.toThrow();
      }
      expect([MIN_KEY_LENGTH, MAX_KEY_LENGTH]).toEqual([2, 10]);
    });

    it('refuses anything else with the rule and, for lowercase, the uppercase form to type', () => {
      for (const key of ['', 'A', 'ABCDEFGHIJK', '1AB', 'AB-C', 'AB C', 'AB_C', 'É2']) {
        expect(() => validateKey(key), key).toThrow(InvalidKeyError);
      }
      expect(() => validateKey('task')).toThrow(/uppercase.*'TASK'/);
      expect(() => validateKey('TA SK')).toThrow(/2 to 10/);
    });
  });

  describe('setKey', () => {
    it('stores the key on the project, and null removes the field', async () => {
      await addProject(ws.registryDir, { name: 'task' });
      const set = await setKey(ws.registryDir, 'task', 'TASK');
      expect(set.key).toBe('TASK');
      expect(stored('task').key).toBe('TASK');
      const cleared = await setKey(ws.registryDir, 'task', null);
      expect(cleared.key).toBeUndefined();
      expect(Object.keys(stored('task'))).not.toContain('key');
    });

    it('changes the key of a project that has one', async () => {
      await addProject(ws.registryDir, { name: 'task' });
      await setKey(ws.registryDir, 'task', 'TASK');
      expect((await setKey(ws.registryDir, 'task', 'TSK')).key).toBe('TSK');
    });

    it('setting the key a project already has is not an error', async () => {
      await addProject(ws.registryDir, { name: 'task' });
      await setKey(ws.registryDir, 'task', 'TASK');
      expect((await setKey(ws.registryDir, 'task', 'TASK')).key).toBe('TASK');
    });

    it('refuses a key held by another live project, naming that project, and changes nothing', async () => {
      await addProject(ws.registryDir, { name: 'task' });
      await addProject(ws.registryDir, { name: 'queue' });
      await setKey(ws.registryDir, 'task', 'TASK');
      const error = await setKey(ws.registryDir, 'queue', 'TASK').catch((e: unknown) => e);
      expect(error).toBeInstanceOf(KeyTakenError);
      expect((error as KeyTakenError).message).toMatch(/'TASK' is already the key of .*task/);
      expect((error as KeyTakenError).owner?.name).toBe('task');
      expect(stored('queue').key).toBeUndefined();
    });

    it('refuses an invalid key before writing anything', async () => {
      await addProject(ws.registryDir, { name: 'task' });
      await expect(setKey(ws.registryDir, 'task', 'task')).rejects.toBeInstanceOf(InvalidKeyError);
      expect(stored('task').key).toBeUndefined();
    });
  });

  describe('findProjectByKey', () => {
    it('finds the project holding a key, undefined otherwise', async () => {
      await addProject(ws.registryDir, { name: 'task' });
      await setKey(ws.registryDir, 'task', 'TASK');
      const registry = loadRegistry(ws.registryDir);
      expect(findProjectByKey(registry, 'TASK')?.name).toBe('task');
      expect(findProjectByKey(registry, 'NOPE')).toBeUndefined();
    });
  });

  describe('registry validation', () => {
    it('refuses a registry file with an invalid or a duplicate key, telling the command to use', async () => {
      await addProject(ws.registryDir, { name: 'task' });
      await addProject(ws.registryDir, { name: 'queue' });
      const file = registryFilePath(ws.registryDir);
      const registry = JSON.parse(readFileSync(file, 'utf8'));
      registry.projects[0].key = 'bad key';
      writeFileSync(file, JSON.stringify(registry));
      expect(() => validateRegistry(loadRegistry(ws.registryDir))).toThrow(RegistryInvalidError);
      expect(() => validateRegistry(loadRegistry(ws.registryDir))).toThrow(/project key set/);
      registry.projects[0].key = 'DUP';
      registry.projects[1].key = 'DUP';
      writeFileSync(file, JSON.stringify(registry));
      expect(() => validateRegistry(loadRegistry(ws.registryDir))).toThrow(/'DUP' is the key of both/);
    });
  });

  describe('removal and restore', () => {
    it('a removed project keeps its key; restoring it is refused when a live project took the key meanwhile', async () => {
      await addProject(ws.registryDir, { name: 'task' });
      await setKey(ws.registryDir, 'task', 'TASK');
      await removeProject(ws.registryDir, 'task');
      await addProject(ws.registryDir, { name: 'work' });
      await setKey(ws.registryDir, 'work', 'TASK');
      const error = await restoreProject(ws.registryDir, 'task').catch((e: unknown) => e);
      expect(error).toBeInstanceOf(RestoreConflictError);
      expect((error as Error).message).toMatch(/key 'TASK'.*work.*project key clear/);
    });

    it('restoring a project whose key is still free brings the key back', async () => {
      await addProject(ws.registryDir, { name: 'task' });
      await setKey(ws.registryDir, 'task', 'TASK');
      await removeProject(ws.registryDir, 'task');
      await restoreProject(ws.registryDir, 'task');
      expect(stored('task').key).toBe('TASK');
    });
  });
});
