import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { addProject, applyOperation, decodeOperation, loadRegistry, parseOperationCommand, replicationFilePath, setKey, setPriority, type ProjectOperation } from '@wadeck-app/project-sdk';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { publishProject } from './publish.js';
import { ReplicationError, type Distribute } from './send.js';

describe('publishProject', () => {
  let root: string;
  let here: string;
  let there: string;

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'project-publish-'));
    here = path.join(root, 'here');
    there = path.join(root, 'there');
    for (const dir of [here, there]) fs.mkdirSync(dir);
  });

  afterEach(() => fs.rmSync(root, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 }));

  const distribute: Distribute = async (command, { stdin }) => {
    const operation = decodeOperation(parseOperationCommand(command)!.op as ProjectOperation['op'], stdin);
    await applyOperation(here, operation);
    await applyOperation(there, operation);
    return { id: 'message-1', complete: true, machines: [{ machine: 'here', uuid: 'here', state: 'applied', code: 'ok', divergent: false, self: true }] };
  };

  it('rebuilds the project with its id and attributes, twice without change', async () => {
    const { id } = await addProject(here, { name: 'todo', labels: ['x'] });
    await setKey(here, 'todo', 'TODO');
    await setPriority(here, 'todo', 'high');
    await expect(publishProject(here, 'todo', distribute)).rejects.toThrow(ReplicationError);

    fs.writeFileSync(replicationFilePath(here), '{"enabled":true}');
    await publishProject(here, 'todo', distribute);
    await publishProject(here, 'todo', distribute);

    expect(loadRegistry(there).projects).toEqual([expect.objectContaining({ id, name: 'todo', key: 'TODO', priority: 'high', labels: ['x'], virtual: true })]);
  });
});
