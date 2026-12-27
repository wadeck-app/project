import { defineScenarios } from '@wadeck-app/app-core-sdk/scenarios';
import { detailAnswer, relatedAnswer, treeAnswer, treeEmptyAnswer, treeWarningAnswer } from '../commons/scenarioFixtures.js';

// Static data for the project tab pages, to judge their layout without waiting for a load (?scenario=<id> on the page).
const PAGES = ['/projects/:project', '/projects/:project/statistics', '/projects/:project/tasks', '/projects/:project/board', '/projects/:project/flows', '/projects/:project/queue', '/projects/:project/settings'];
const DETAIL = 'GET /api/modules/project/projects/:project';
const RELATED = 'GET /api/modules/project/projects/:project/related';
const SLOTS = ['project:project-links', 'project:project-panels', 'project:project-board'].map((slot) => `GET /api/slots/${slot}`);
// An answer that never comes: the page stays in its first-load state.
const FOREVER = 24 * 60 * 60 * 1000;

const withParent = (): Record<string, unknown> => {
  const parent = { id: 'p0a1b2c3', name: 'platform', href: '/modules/project/projects/p0a1b2c3' };
  const self = (detailAnswer['project'] as Record<string, unknown>);
  const facts = (self['facts'] as { label: string; value: string }[]).map((f) => (f.label === 'Parent' ? { ...f, value: parent.name } : f));
  const half = Math.ceil(facts.length / 2);
  const project = {
    ...self,
    parent,
    parentText: parent.name,
    chain: [parent, ...(self['chain'] as unknown[])],
    chainText: `${parent.name} > ${String(self['name'])}`,
    facts,
    factsLeft: facts.slice(0, half),
    factsRight: facts.slice(half),
  };
  return { ...detailAnswer, project };
};

const routes = (detail: () => { body: unknown; delayMs?: number }, delayMs?: number): Record<string, () => { body: unknown; delayMs?: number }> => ({
  [DETAIL]: detail,
  [RELATED]: () => ({ body: relatedAnswer, ...(delayMs === undefined ? {} : { delayMs }) }),
  ...Object.fromEntries(SLOTS.map((route) => [route, () => ({ body: [], ...(delayMs === undefined ? {} : { delayMs }) })])),
});

const TREE_PAGES = ['/tree'];
const TREE = 'GET /api/modules/project/tree';

export default defineScenarios([
  {
    id: 'tree-loading',
    label: 'Tree: first load never ends (frozen)',
    pages: TREE_PAGES,
    create: () => ({ routes: { [TREE]: () => ({ body: treeAnswer, delayMs: FOREVER }) } }),
  },
  {
    id: 'tree-loaded',
    label: 'Tree: three levels, a virtual project, two roots',
    pages: TREE_PAGES,
    create: () => ({ routes: { [TREE]: () => ({ body: treeAnswer }) } }),
  },
  {
    id: 'tree-warning',
    label: 'Tree: a parent that does not exist (warning badge)',
    pages: TREE_PAGES,
    create: () => ({ routes: { [TREE]: () => ({ body: treeWarningAnswer }) } }),
  },
  {
    id: 'tree-empty',
    label: 'Tree: no project',
    pages: TREE_PAGES,
    create: () => ({ routes: { [TREE]: () => ({ body: treeEmptyAnswer }) } }),
  },
  {
    id: 'tree-error',
    label: 'Tree: the registry cannot be read (inline error)',
    pages: TREE_PAGES,
    create: () => ({ routes: { [TREE]: () => ({ body: { rows: [], errorText: 'The registry cannot be read: unexpected end of file.' } }) } }),
  },
  {
    id: 'loading',
    label: 'First load never ends (frozen)',
    pages: PAGES,
    create: () => ({ routes: routes(() => ({ body: detailAnswer, delayMs: FOREVER }), FOREVER) }),
  },
  {
    id: 'loaded',
    label: 'Loaded project, no parent',
    pages: PAGES,
    create: () => ({ routes: routes(() => ({ body: detailAnswer })) }),
  },
  {
    id: 'with-parent',
    label: 'Loaded project with a parent',
    pages: PAGES,
    create: () => ({ routes: routes(() => ({ body: withParent() })) }),
  },
  {
    id: 'loading-with-parent',
    label: 'Detail loaded (with a parent), modules still answering',
    pages: PAGES,
    create: () => ({ routes: routes(() => ({ body: withParent() }), FOREVER) }),
  },
  {
    id: 'error',
    label: 'The project cannot be read (inline error)',
    pages: PAGES,
    create: () => ({ routes: routes(() => ({ body: { failed: true, httpStatus: 404, errorText: 'No project matches "shop". Run `project list` to see the ids.' } })) }),
  },
]);
