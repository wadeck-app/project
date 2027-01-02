// Sends a project that exists on this machine only to the other machines, once, after the id migration.
import * as sdk from '@wadeck-app/project-sdk';
import type { Project, ProjectOperation } from '@wadeck-app/project-sdk';
import { ReplicationError, send, type Distribute } from './send.js';

/** The operations that rebuild a project elsewhere. Folders and remotes are per machine. */
function operationsOf(project: Project): ProjectOperation[] {
  const { id } = project;
  const operations: ProjectOperation[] = [
    {
      op: 'add',
      id,
      createdAt: project.createdAt,
      virtual: project.virtual ?? project.paths.length === 0,
      name: project.name,
      ...(project.slug === undefined ? {} : { slug: project.slug }),
      aliases: project.aliases,
      ...(project.parent === undefined ? {} : { parent: project.parent }),
      ...(project.git === undefined ? {} : { git: project.git }),
      labels: project.labels ?? [],
    },
  ];
  if (project.key !== undefined) operations.push({ op: 'setKey', id, key: project.key });
  if (project.favorite === true) operations.push({ op: 'setFavorite', id, favorite: true });
  if (project.priority !== undefined) operations.push({ op: 'setPriority', id, priority: project.priority });
  return operations;
}

/** Its parent must already be known by the other machines (publish it first). Publishing twice changes nothing. */
export async function publishProject(registryDir: string, ref: string, call?: Distribute): Promise<Project> {
  if (!sdk.isReplicationOn(registryDir)) {
    throw new ReplicationError(`replication is off on this machine, nothing was sent: write {"enabled": true} in ${sdk.replicationFilePath(registryDir)}`);
  }
  const project = sdk.resolveReference(sdk.loadRegistry(registryDir), ref);
  for (const operation of operationsOf(project)) {
    await send(operation, call);
  }
  return project;
}
