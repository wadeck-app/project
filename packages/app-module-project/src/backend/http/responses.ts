import type { DetailForms, DetailOptions, Option } from '../present/options.js';
import type { DeletedRow, Detail, ProjectRow, TreeRow } from '../present/present.js';
import type { RelatedEntry } from '../related/related.js';

/** The answers the views read, one per route. The routes build them with `satisfies`; `commons/dsl-types.ts` re-exports them as the `response:` types of the http sources. */

/** Added by `?inlineErrors=true` when the request failed: the answer is 200 and the page shows `errorText`. */
export interface InlineError {
  failed?: boolean;
  httpStatus?: number;
  errorText?: string;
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

/** GET /projects/:ref (the page shows `errorText` and no `project` when the project is unknown). */
export interface DetailResponse extends InlineError {
  project?: Detail;
  options?: DetailOptions;
  forms?: DetailForms;
}

export interface RelatedTab {
  emptyText: string;
  title?: string;
  countText?: string;
  figureText?: string;
  figureLabel?: string;
  noteText?: string;
  seeAllText?: string;
  href?: string;
  rows: { label: string; subtitle: string; href: string }[];
}

/** GET /projects/:ref/related */
export interface RelatedResponse extends InlineError {
  projectId?: string;
  hasPanels?: boolean;
  panels?: RelatedEntry[];
  summary?: { module: string; title?: string; countText: string; noteText: string; seeAllText: string; href: string }[];
  rows?: { module: string; panel?: string; label: string; subtitle: string; href: string }[];
  warnings?: { module: string; text: string }[];
  tabs?: Record<string, RelatedTab>;
  emptyText?: string;
}

/** GET /api/slots/<slot>: the views the other modules contribute to a slot of this module (each one is a DSL node). */
export type SlotViews = Record<string, unknown>[];
