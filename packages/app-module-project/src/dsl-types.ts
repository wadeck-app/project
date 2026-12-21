/**
 * Types of the answers the views read (`response: <Type>` of a `$type: http` source): `app-core-cli check` compiles the props bound to
 * `$sources.<name>` against them. Self-contained on purpose (the check compiles this file alone). `dsl-types.test.ts` keeps them in
 * step with what the backend sends.
 */

/** Added by `?inlineErrors=true` when the request failed: the answer is 200 and the page shows `errorText`. */
export interface InlineError {
  failed?: boolean;
  httpStatus?: number;
  errorText?: string;
}

export interface Option {
  value: string;
  label: string;
}

export interface Fact {
  label: string;
  value: string;
  mono?: boolean;
}

export interface ProjectRef {
  id: string;
  name: string;
  href: string;
}

export interface ProjectRow {
  id: string;
  name: string;
  aliases: string[];
  aliasesText: string;
  parentId?: string;
  parentName: string;
  labels: string[];
  labelsText: string;
  favorite: boolean;
  favoriteText: string;
  priority: 'high' | 'normal' | 'low';
  priorityText: string;
  mainPath?: string;
  mainPathText: string;
  virtual: boolean;
  virtualText: string;
  href: string;
}

export interface DeletedRow extends Omit<ProjectRow, 'href'> {
  deletedAt: string;
  hasDeletedParent: boolean;
  ref: string;
}

export interface TreeRow {
  id: string;
  name: string;
  depth: number;
  treeLabel: string;
  parentId: string;
  childCount: number;
  descendantCount: number;
  virtual: boolean;
  virtualText: string;
  aliasesText: string;
  labelsText: string;
  mainPathText: string;
  href: string;
}

/** GET /projects */
export interface ProjectsResponse extends InlineError {
  ready: boolean;
  count: number;
  total: number;
  projects: ProjectRow[];
  parentOptions: Option[];
  emptyText?: string;
}

/** GET /tree */
export interface TreeResponse extends InlineError {
  rows: TreeRow[];
  warnings: string[];
  warningsText: string;
  emptyText?: string;
}

/** GET /deleted */
export interface DeletedResponse extends InlineError {
  count: number;
  projects: DeletedRow[];
  options: Option[];
  emptyText?: string;
}

export interface ProjectDetail {
  id: string;
  name: string;
  aliases: string[];
  aliasesText: string;
  aliasRows: { alias: string }[];
  labels: string[];
  labelsText: string;
  labelRows: { label: string }[];
  git?: string;
  gitText: string;
  key?: string;
  createdAt: string;
  idLine: string;
  aliasesLine: string;
  labelsLine: string;
  gitLine: string;
  favorite: boolean;
  priority: 'high' | 'normal' | 'low';
  favoriteLine: string;
  priorityLine: string;
  remote?: { machine: string; id: string; name?: string };
  remoteLine: string;
  slug?: string;
  slugLine: string;
  facts: Fact[];
  factsLeft: Fact[];
  factsRight: Fact[];
  virtual: boolean;
  virtualText: string;
  parent: ProjectRef | null;
  parentText: string;
  chain: ProjectRef[];
  chainText: string;
  hasChildren: boolean;
  children: ProjectRow[];
  descendantsCount: number;
  descendants: ProjectRow[];
  hasPaths: boolean;
  paths: { path: string; pathText: string; main: boolean; mainText: string }[];
  folder: string;
  folderText: string;
  toolFoldersText: string;
  warnings: string[];
  warningsText: string;
}

export interface DetailOptions {
  aliases: Option[];
  labels: Option[];
  paths: Option[];
  otherPaths: Option[];
  parents: Option[];
  priorities: Option[];
}

export interface DetailForms {
  empty: { ref: string };
  rename: { ref: string; name: string };
  slug: { ref: string; slug: string };
  git: { ref: string; git: string };
  parent: { ref: string; parent: string };
  priority: { ref: string; priority: string };
}

/** GET /projects/:ref (the page shows `errorText` and no `project` when the project is unknown). */
export interface DetailResponse extends InlineError {
  project?: ProjectDetail;
  options?: DetailOptions;
  forms?: DetailForms;
}

export interface RelatedTab {
  emptyText: string;
  title?: string;
  countText?: string;
  noteText?: string;
  seeAllText?: string;
  figureText?: string;
  figureLabel?: string;
  href?: string;
  rows: { label: string; subtitle: string; href: string }[];
}

/** GET /projects/:ref/related */
export interface RelatedResponse extends InlineError {
  projectId?: string;
  hasPanels?: boolean;
  summary?: { module: string; title?: string; countText: string; noteText: string; seeAllText: string; href: string }[];
  rows?: { module: string; panel?: string; label: string; subtitle: string; href: string }[];
  warnings?: { module: string; text: string }[];
  tabs?: Record<string, RelatedTab>;
  emptyText?: string;
}

/** GET /api/slots/<slot>: the views the other modules contribute to a slot of this module (each one is a DSL node). */
export type SlotViews = Record<string, unknown>[];
