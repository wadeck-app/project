import * as fs from 'node:fs';
import * as path from 'node:path';
import { ReplicationConfigError } from '../errors.js';

export function replicationFilePath(registryDir: string): string {
  return path.join(registryDir, 'replication.json');
}

/**
 * Whether this machine takes part in the replication: `{"enabled": true}` in `replication.json`, off without the file. A file that cannot
 * be understood is an error, never "off": a machine meant to replicate must not silently write alone.
 */
export function isReplicationOn(registryDir: string): boolean {
  const file = replicationFilePath(registryDir);
  let text: string;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return false;
    }
    throw error;
  }
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new ReplicationConfigError(file);
  }
  const enabled = (value as { enabled?: unknown } | null)?.enabled;
  if (typeof enabled !== 'boolean') {
    throw new ReplicationConfigError(file);
  }
  return enabled;
}
