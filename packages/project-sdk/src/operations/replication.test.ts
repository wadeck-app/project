import * as fs from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ReplicationConfigError } from '../errors.js';
import { makeWorkspace, type Workspace } from '../testHelpers.js';
import { isReplicationOn, replicationFilePath } from './replication.js';

describe('isReplicationOn', () => {
  let ws: Workspace;

  beforeEach(() => {
    ws = makeWorkspace();
    fs.mkdirSync(ws.registryDir, { recursive: true });
  });

  afterEach(() => ws.cleanup());

  it('is off without the file and follows the file', () => {
    expect(isReplicationOn(ws.registryDir)).toBe(false);
    fs.writeFileSync(replicationFilePath(ws.registryDir), '{"enabled":true}');
    expect(isReplicationOn(ws.registryDir)).toBe(true);
  });

  it('refuses a file it does not understand', () => {
    for (const text of ['{', '{}', '{"enabled":"yes"}']) {
      fs.writeFileSync(replicationFilePath(ws.registryDir), text);
      expect(() => isReplicationOn(ws.registryDir), text).toThrow(ReplicationConfigError);
    }
  });
});
