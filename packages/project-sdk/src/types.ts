export interface ProjectPath {
  /** Normalized absolute path (see normalizePath). */
  path: string;
  main: boolean;
}

export interface Project {
  /** 8 lowercase hex chars, immutable. */
  id: string;
  name: string;
  /** Folder-name part (`projects/<id>-<slug>`), kebab-case ASCII, 1 to 20 chars, see slug.ts. Missing in a registry written before slugs existed, or when the name has no ASCII letter or digit. Renaming it moves the folder; renaming the name does not. */
  slug?: string;
  aliases: string[];
  /** Id of the parent project (inheritance link). */
  parent?: string;
  paths: ProjectPath[];
  /** One free string, stored as given. */
  git?: string;
  /** Free labels (`key::value` or a bare `value`), see projectLabels.ts. Missing in a registry written before labels existed: read it as empty. Not inherited. */
  labels?: string[];
  /** Shown first in every list of projects (see compareProjectsByImportance). Missing = not a favorite (the field is removed rather than written as false). */
  favorite?: boolean;
  /** high or low (normal is never written: it removes the field, but a hand-written 'normal' is accepted); missing = normal. See projectImportance.ts. */
  priority?: 'high' | 'normal' | 'low';
  /** Jira-style key of the project (e.g. TASK), used to build ids such as TASK-1: 2 to 10 uppercase letters or digits starting with a letter, unique across live projects, see projectKey.ts. Missing = no key. */
  key?: string;
  /** Where the same project lives on another machine (see projectRemote.ts). Missing on the machine that holds the project itself. */
  remote?: ProjectRemote;
  /** Ids this project had before the ids were aligned across machines: a reference to one still resolves. Missing = never changed. */
  formerIds?: string[];
  /** true: created without a folder, on purpose. false: a project with folders, so one without paths only has none on this machine and `project add` attaches to it. Missing (written before this field): unknown, never attached. */
  virtual?: boolean;
  createdAt: string;
}

/** The project on another machine: the machine by its UUID (the only identifier that never changes), the project by its id there. */
export interface ProjectRemote {
  /** Machine UUID, 36 characters lowercase (`machine status`). Never a name or an alias: those can change. */
  machine: string;
  /** Project id on that machine (letters, digits, _ and inner -, 64 characters at most). */
  id: string;
  /** Name of the machine when it was registered: display only, may be stale, never used to resolve anything. */
  name?: string;
}

export interface DeletedProject extends Project {
  deletedAt: string;
}

export interface Registry {
  schemaVersion: 1;
  projects: Project[];
}

export interface DeletedRegistry {
  schemaVersion: 1;
  projects: DeletedProject[];
}
