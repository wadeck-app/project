import type { ProjectPriority } from '../projects/projectPriority.js';

/**
 * One change of the replicated part of the registry, as data: what a machine sends so that every machine writes the same thing.
 * Projects are named by id. Folder paths and remotes are per machine and have no operation.
 */
export type ProjectOperation =
  | { op: 'add'; id: string; createdAt: string; virtual: boolean; name: string; slug?: string; aliases: string[]; parent?: string; git?: string; labels: string[] }
  | { op: 'rename'; id: string; name: string }
  | { op: 'addAlias' | 'removeAlias'; id: string; alias: string }
  | { op: 'setParent'; id: string; parent: string | null }
  | { op: 'setGit'; id: string; git: string | null }
  | { op: 'setKey'; id: string; key: string | null }
  | { op: 'setSlug'; id: string; slug: string }
  | { op: 'addLabels' | 'removeLabels'; id: string; labels: string[] }
  | { op: 'setFavorite'; id: string; favorite: boolean }
  | { op: 'setPriority'; id: string; priority: ProjectPriority }
  | { op: 'remove'; id: string; recursive: boolean; deletedAt: string }
  | { op: 'restore'; id: string; recursive: boolean };
