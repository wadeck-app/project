import type { Project } from '../types.js';

/** The levels of importance of a project, most important first. A project without `priority` is `normal`. */
export const PROJECT_PRIORITIES = ['high', 'normal', 'low'] as const;
export type ProjectPriority = (typeof PROJECT_PRIORITIES)[number];

export function isProjectPriority(value: unknown): value is ProjectPriority {
  return typeof value === 'string' && (PROJECT_PRIORITIES as readonly string[]).includes(value);
}

/** The priority of a project, `normal` when it has none (a registry written before priorities existed). */
export function priorityOf(project: Pick<Project, 'priority'>): ProjectPriority {
  return project.priority ?? 'normal';
}

type Rankable = Pick<Project, 'id' | 'name' | 'favorite' | 'priority'>;

/**
 * THE order of every list of projects (selects, toggles, filters, tables): favorites first, then high, normal and low priority, then the name
 * without case, then the id (so two projects with the same name never swap between two calls). Use it as `projects.sort(compareProjectsByImportance)`.
 */
export function compareProjectsByImportance(a: Rankable, b: Rankable): number {
  const favorite = Number(b.favorite === true) - Number(a.favorite === true);
  if (favorite !== 0) {
    return favorite;
  }
  const priority = PROJECT_PRIORITIES.indexOf(priorityOf(a)) - PROJECT_PRIORITIES.indexOf(priorityOf(b));
  if (priority !== 0) {
    return priority;
  }
  const name = a.name.toLowerCase().localeCompare(b.name.toLowerCase());
  if (name !== 0) {
    return name;
  }
  // The same name written differently ('Alpha' and 'alpha') still has an order: the exact text, then the id.
  const exact = a.name < b.name ? -1 : a.name > b.name ? 1 : 0;
  return exact !== 0 ? exact : a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

export interface ProjectImportance {
  id: string;
  name: string;
  favorite: boolean;
  priority: ProjectPriority;
}

/** What orders the projects, by id, in THE importance order: a consumer that only sorts or filters does not need the whole registry. The input is not changed. */
export function importanceIndex(projects: readonly Pick<Project, 'id' | 'name' | 'favorite' | 'priority'>[]): ProjectImportance[] {
  return [...projects].sort(compareProjectsByImportance).map((p) => ({ id: p.id, name: p.name, favorite: p.favorite === true, priority: priorityOf(p) }));
}
