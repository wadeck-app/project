import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { replicationFilePath } from '@wadeck-app/project-sdk';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Context } from '../../cli-core/command.js';
import { replicationManifestCommand, replicationStatusCommand } from './replication.js';

describe('replication commands', () => {
  let registryDir: string;

  beforeEach(() => {
    registryDir = fs.mkdtempSync(path.join(os.tmpdir(), 'project-replication-cli-'));
  });

  afterEach(() => fs.rmSync(registryDir, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 }));

  const context = () => ({ registryDir }) as Context;

  it('says off by default and on after the opt-in', async () => {
    expect((await replicationStatusCommand.run(context(), [])).json).toMatchObject({ enabled: false });
    fs.writeFileSync(replicationFilePath(registryDir), '{"enabled":true}');
    expect((await replicationStatusCommand.run(context(), [])).json).toMatchObject({ enabled: true });
  });

  it('prints the manifest as JSON', async () => {
    const output = await replicationManifestCommand.run(context(), []);
    expect(JSON.parse(output.lines.join('\n'))).toEqual(output.json);
  });
});
