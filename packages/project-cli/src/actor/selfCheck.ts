import { isReplicationOn, loadRegistry, replicationFilePath } from '@wadeck-app/project-sdk';

/** What the actor would meet on this machine, without applying anything. */
export function checkActor(registryDir: string): { ok: boolean; lines: string[] } {
  try {
    const { projects } = loadRegistry(registryDir);
    const replication = isReplicationOn(registryDir) ? 'on' : `off, messages wait (turn on with {"enabled": true} in ${replicationFilePath(registryDir)})`;
    return { ok: true, lines: [`registry: ${registryDir} (${projects.length} project(s))`, `replication: ${replication}`] };
  } catch (error) {
    return { ok: false, lines: [`error: ${error instanceof Error ? error.message : String(error)}`] };
  }
}
