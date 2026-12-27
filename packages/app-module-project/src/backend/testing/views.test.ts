import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { load } from 'js-yaml';
import { describe, expect, it } from 'vitest';
import { makeModule } from './testKit.js';

const packageDir = join(dirname(fileURLToPath(import.meta.url)), '../../..');
const viewsDir = join(packageDir, 'src/dsl-views');

interface Point {
  kind: string;
  slot: string;
  path?: string;
  label?: string;
  view: { type: string; value: string };
}
const manifest = JSON.parse(readFileSync(join(packageDir, 'manifest.json'), 'utf8')) as {
  id?: string;
  expose?: { slots?: Record<string, { accepts: string[] }> };
  extensionPoints: Point[];
  [key: string]: unknown;
};

const viewFiles = readdirSync(viewsDir).filter((file) => /\.ya?ml$/.test(file));

function parseView(file: string): Record<string, unknown> {
  const parsed = load(readFileSync(join(viewsDir, file), 'utf8'));
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error(`${file} must hold a YAML mapping at its root`);
  }
  return parsed as Record<string, unknown>;
}

/** Every value stored under `key` at any depth. */
function collect(node: unknown, key: string, found: unknown[] = []): unknown[] {
  if (Array.isArray(node)) {
    node.forEach((child) => collect(child, key, found));
  } else if (node !== null && typeof node === 'object') {
    for (const [name, child] of Object.entries(node)) {
      if (name === key) {
        found.push(child);
      }
      collect(child, key, found);
    }
  }
  return found;
}

/** Every Form and DialogForm node, at any depth. */
function findForms(node: unknown, found: Record<string, unknown>[] = []): Record<string, unknown>[] {
  if (Array.isArray(node)) {
    node.forEach((child) => findForms(child, found));
  } else if (node !== null && typeof node === 'object') {
    const record = node as Record<string, unknown>;
    if (record['$type'] === 'Form' || record['$type'] === 'DialogForm') {
      found.push(record);
    }
    Object.values(record).forEach((child) => findForms(child, found));
  }
  return found;
}

/** Every node of the given `$type`, at any depth. */
function findNodes(node: unknown, type: string, found: Record<string, unknown>[] = []): Record<string, unknown>[] {
  if (Array.isArray(node)) {
    node.forEach((child) => findNodes(child, type, found));
  } else if (node !== null && typeof node === 'object') {
    const record = node as Record<string, unknown>;
    if (record['$type'] === type) {
      found.push(record);
    }
    Object.values(record).forEach((child) => findNodes(child, type, found));
  }
  return found;
}

describe('manifest.json', () => {
  it('has the id project, no version (the packaging stamps it), no dslLib and no backend path (the packaging fixes it)', () => {
    expect(manifest.id).toBe('project');
    for (const key of ['version', 'dslLib', 'backendEntryPath']) {
      expect(manifest, key).not.toHaveProperty(key);
    }
  });

  it('declares the pages: Projects (/projects), Tree, Trash in the menu and the seven tabs of /projects/:project for the detail', () => {
    expect(manifest.extensionPoints.filter((p) => p.kind === 'page').map((p) => `${p.kind}:${p.slot}:${p.path}:${p.label}`)).toEqual([
      'page:nav:/projects:Projects',
      'page:nav:/tree:Tree',
      'page:nav:/deleted:Trash',
      'page:route:/projects/:project:Project',
      'page:route:/projects/:project/statistics:Project statistics',
      'page:route:/projects/:project/tasks:Project tasks',
      'page:route:/projects/:project/board:Project board',
      'page:route:/projects/:project/flows:Project flows',
      'page:route:/projects/:project/queue:Project queue',
      'page:route:/projects/:project/settings:Project settings',
    ]);
  });

  it('exposes the three slots with the types they accept', () => {
    expect(manifest.expose?.slots).toEqual({
      'project-panels': { accepts: ['Section', 'Collapsible', 'Badge', 'ButtonLink'] },
      'project-links': { accepts: ['ButtonLink', 'IconButton', 'Badge'] },
      'project-board': { accepts: ['Section', 'Collapsible'] },
    });
  });

  it('references each view as ./src/dsl-views/<file>, each file exists, and every file of the folder is referenced', () => {
    const referenced = manifest.extensionPoints.map((p) => p.view.value);
    for (const value of referenced) {
      expect(value).toMatch(/^\.\/src\/dsl-views\/[\w.-]+\.ya?ml$/);
      expect(existsSync(join(packageDir, value)), value).toBe(true);
    }
    expect(referenced.map((v) => v.replace('./src/dsl-views/', '')).sort()).toEqual([...viewFiles].sort());
  });
});

describe('dsl-views', () => {
  it.each(viewFiles)('%s parses and has a $type', (file) => {
    expect(parseView(file)['$type']).toEqual(expect.any(String));
  });

  it.each(viewFiles)('%s holds only keys the installed dsl-ui knows', async (file) => {
    const require = createRequire(import.meta.url);
    const walker = (await import('@wadeck-app/dsl-renderer/build/unknownKeys')) as {
      findUnknownKeys: (doc: unknown, known: unknown) => { severity: string; message: string; nodePath: string }[];
    };
    const knownKeys = JSON.parse(readFileSync(require.resolve('@wadeck-app/dsl-ui/known-keys.json'), 'utf8')) as unknown;
    const errors = walker.findUnknownKeys(parseView(file), knownKeys).filter((d) => d.severity === 'error');
    expect(errors, errors.map((d) => `${d.nodePath} ${d.message}`).join('\n')).toEqual([]);
  });

  // Guards against a check that passes because it checks nothing (a renamed export, an empty key file).
  it('the key check does flag an unknown key and an unknown component', async () => {
    const require = createRequire(import.meta.url);
    const walker = (await import('@wadeck-app/dsl-renderer/build/unknownKeys')) as {
      findUnknownKeys: (doc: unknown, known: unknown) => { severity: string; message: string }[];
    };
    const knownKeys = JSON.parse(readFileSync(require.resolve('@wadeck-app/dsl-ui/known-keys.json'), 'utf8')) as unknown;
    const found = walker.findUnknownKeys({ $type: 'PageContent', sections: [{ $type: 'Badge', label: 'x', colour: 'red' }, { $type: 'NoSuchThing' }] }, knownKeys);
    expect(found.filter((d) => d.severity === 'error').length).toBeGreaterThanOrEqual(2);
  });

  it.each(viewFiles)('%s is English and ASCII only (UI texts and comments)', (file) => {
    const text = readFileSync(join(viewsDir, file), 'utf8');
    // eslint-disable-next-line no-control-regex
    expect(text.replace(/[\x00-\x7f]/g, '')).toBe('');
  });

  const routes = makeModule().routes;
  const urlsOf = (file: string, key: '$sources' | '$actions'): { name: string; method: string; path: string; url: string }[] => {
    const block = (parseView(file)[key] ?? {}) as Record<string, { url?: string }>;
    return Object.entries(block).filter(([, spec]) => spec.url !== undefined).map(([name, spec]) => {
      const [method = '', rest = ''] = spec.url!.split(' ');
      return { name, method, path: rest.replace(/^\/api\/modules\/project/, '').split('?')[0]!, url: rest };
    });
  };
  // `{ref}` and `{project}` stand for the :ref of the route.
  const shape = (path: string): string => path.replace(/\{[^}]+\}/g, ':ref');

  it.each(viewFiles)('%s: every source and action calls a route the module registers (same method, same shape)', (file) => {
    const calls = [...urlsOf(file, '$sources'), ...urlsOf(file, '$actions')].filter((c) => c.url.startsWith('/api/modules/project'));
    for (const call of calls) {
      expect(routes, `${file} ${call.name}: ${call.method} ${call.path}`).toContain(`${call.method} ${shape(call.path)}`);
    }
  });

  // The shell glues the params to the url with '?': a url that already has a query AND params became 'a?x=1?label=..' (seen in a browser).
  // So a source with params gets inlineErrors as one of them, and a source without params has it in the url.
  it.each(viewFiles)('%s: the sources of the module answer errors as data (inlineErrors), so that one failure does not blank the page', (file) => {
    const document = parseView(file);
    const sources = (document['$sources'] ?? {}) as Record<string, { url: string; params?: Record<string, unknown> }>;
    for (const [name, source] of Object.entries(sources).filter(([, spec]) => spec.url.includes('/api/modules/project'))) {
      // A param written as {key} in the url fills the path and is not glued to the query (checked in a browser on the detail page).
      const hasParams = Object.keys(source.params ?? {}).some((key) => key !== 'inlineErrors' && !source.url.includes(`{${key}}`));
      if (hasParams && source.url.includes('?')) {
        throw new Error(`${file} ${name}: a url with a query string and params break in the shell; move the query into params`);
      }
      const inline = source.url.includes('inlineErrors=true') || source.params?.['inlineErrors'] === 'true';
      expect(inline, `${file} ${name}`).toBe(true);
    }
  });

  it.each(viewFiles)('%s: every action used by a form is declared, and every declared action is used', (file) => {
    const document = parseView(file);
    const declared = Object.keys((document['$actions'] ?? {}) as object);
    const used = [...(collect(document, 'onSubmit') as string[]), ...(collect(document, 'onClick') as string[]), ...(collect(document, 'onClose') as string[]), ...(collect(document, 'action') as unknown[]).filter((value): value is string => typeof value === 'string')].map((value) => value.replace(/^\$(ctx\.)?/, ''));
    expect([...new Set(used)].sort()).toEqual([...declared].sort());
  });

  it.each(viewFiles)('%s: an action that deletes or clears asks for a confirmation, and every action says its success and its failure', (file) => {
    const actions = Object.fromEntries(Object.entries((parseView(file)['$actions'] ?? {}) as Record<string, { url?: string; confirm?: string; successMessage?: string; errorPrefix?: string }>).filter(([, a]) => a.url !== undefined)) as Record<string, { url: string; confirm?: string; successMessage?: string; errorPrefix?: string }>;
    for (const [name, action] of Object.entries(actions)) {
      expect(action.successMessage, `${file} ${name} successMessage`).toEqual(expect.any(String));
      expect(action.errorPrefix, `${file} ${name} errorPrefix`).toEqual(expect.any(String));
      // Removing a star loses nothing and is undone by one click: asking would only slow down the list of favorites.
      if (action.url.startsWith('DELETE ') && name !== 'clearFavorite') {
        expect(action.confirm, `${file} ${name} is a DELETE: it must have a confirm`).toEqual(expect.any(String));
      }
    }
  });

  // ButtonSave stays disabled ("No changes to save") until a field changes: a form without fields could never be submitted (seen in a browser).
  it.each(viewFiles)('%s: a form without fields submits with a ButtonAction, not a ButtonSave', (file) => {
    const forms = collect(parseView(file), '$type').length === 0 ? [] : findForms(parseView(file));
    for (const form of forms.filter((f) => Array.isArray(f['fields']) && (f['fields'] as unknown[]).length === 0)) {
      const types = ((form['actions'] ?? []) as { $type: string }[]).map((a) => a.$type);
      expect(types, JSON.stringify(form['onSubmit'])).not.toContain('ButtonSave');
      expect(types).toContain('ButtonAction');
    }
  });

  // The project page is seven pages, the third-level tabs of the shell (group "project"): every tab has its own file and address.
  const TABS = [
    { id: 'overview', file: 'project-page.yaml', path: '/projects/:project', label: 'Overview' },
    { id: 'statistics', file: 'project-statistics.yaml', path: '/projects/:project/statistics', label: 'Statistics' },
    { id: 'tasks', file: 'project-tasks.yaml', path: '/projects/:project/tasks', label: 'Tasks' },
    { id: 'board', file: 'project-board.yaml', path: '/projects/:project/board', label: 'Board' },
    { id: 'flows', file: 'project-flows.yaml', path: '/projects/:project/flows', label: 'Flows' },
    { id: 'queue', file: 'project-queue.yaml', path: '/projects/:project/queue', label: 'Queue' },
    { id: 'settings', file: 'project-settings.yaml', path: '/projects/:project/settings', label: 'Settings' },
  ] as const;
  interface TabPage {
    $type: string;
    maxWidth?: string;
    $sources: Record<string, { url: string }>;
    $actions?: Record<string, { url?: string; confirm?: string }>;
    sections: unknown[];
  }
  const tabPage = (id: (typeof TABS)[number]['id']): TabPage => parseView(TABS.find((t) => t.id === id)!.file) as unknown as TabPage;
  const text = (id: (typeof TABS)[number]['id']): string => readFileSync(join(viewsDir, TABS.find((t) => t.id === id)!.file), 'utf8');

  it('the project page is seven third-level tabs of the group "project", in this order, each with its own file and address', () => {
    const entries = manifest.extensionPoints.filter((p) => p.kind === 'page' && (p.path ?? '').startsWith('/projects/:project')) as unknown as { path: string; label: string; tab: { group: string; label: string; order: number }; view: { value: string } }[];
    expect(entries.map((e) => [e.path, e.tab.label, e.view.value])).toEqual(TABS.map((t) => [t.path, t.label, `./src/dsl-views/${t.file}`]));
    expect(entries.every((e) => e.tab.group === 'project')).toBe(true);
    const orders = entries.map((e) => e.tab.order);
    expect([...orders].sort((x, y) => x - y)).toEqual(orders);
  });

  it('every tab page uses the full width, has no PageTabs, no popup and exactly one PageHeader', () => {
    for (const tab of TABS) {
      const page = tabPage(tab.id);
      expect(page.$type, tab.id).toBe('PageContent');
      expect(page.maxWidth, tab.id).toBe('full');
      // The settings tab holds an A/B test whose variants may use sub-tabs (and cards headed by a small PageHeader)
      if (tab.id !== 'settings') {
        expect(findNodes(page.sections, 'PageTabs'), tab.id).toEqual([]);
      }
      expect(findNodes(page.sections, 'DialogForm'), tab.id).toEqual([]);
      const titles = findNodes(page.sections, 'PageHeader').filter((n) => n['size'] !== 'sm' && (n['$if'] === undefined || n['$if'] === '$sources.detail.project'));
      expect(titles, tab.id).toHaveLength(1);
      // The title sits in the trail row of the shell: the page does not spend a block of height on it
      expect(titles[0]!['placement'], tab.id).toBe('trail');
      // While the project loads, a placeholder title holds the height of the trail row: the tabs and the content do not jump when the name arrives.
      const placeholder = findNodes(page.sections, 'PageHeader').filter((n) => n['$if'] === '$ctx.$initialLoading');
      expect(placeholder, tab.id).toHaveLength(1);
      expect(placeholder[0]!['placement'], tab.id).toBe('trail');
      // The ancestors are part of the title (chainText is the bare name without a parent): a badge row that appears with the project would push the content down.
      expect(titles[0]!['title'], tab.id).toBe('$sources.detail.project.chainText');
      expect(findNodes(page.sections, 'Badge').filter((n) => n['label'] === '$sources.detail.project.chainText'), tab.id).toEqual([]);
      // A project that cannot be read keeps a title: the trail row keeps its height.
      expect(findNodes(page.sections, 'PageHeader').filter((n) => n['$if'] === '$sources.detail.errorText' && n['placement'] === 'trail'), tab.id).toHaveLength(1);
    }
  });

  // The Count column shows `countText` (built by countTextOf): the page must not read the provider's raw `count`.
  it('the Related table of the statistics tab shows countText and never the raw count of a provider', () => {
    const page = text('statistics');
    expect(page).toContain("key: 'countText'");
    expect(page).not.toMatch(/key: 'count'/);
    // `.countText` is the allowed field; the raw `.count` (alone) is not
    for (const tab of TABS) {
      expect(text(tab.id), tab.id).not.toMatch(/\.count(?![A-Za-z])/);
    }
  });

  it('the module / what / count table is the statistics tab, and the overview has none', () => {
    const summary = (id: (typeof TABS)[number]['id']): number => findNodes(tabPage(id).sections, 'DataTable').filter((t) => t['rows'] === '$sources.related.summary').length;
    expect(summary('statistics')).toBe(1);
    expect(summary('overview')).toBe(0);
  });

  it('the Board tab is the slot project:project-board, with a message when no module fills it (task not loaded)', () => {
    const page = tabPage('board');
    expect(findNodes(page.sections, 'ExtensionSlot').map((n) => n['items'])).toEqual(['$sources.boardPanels']);
    expect(findNodes(page.sections, 'Badge').map((n) => n['$if'])).toContain('!$sources.boardPanels.length');
  });

  it('the overview embeds the links and panels slots, the others only what they need, with the sources of the shell', () => {
    const slots = (id: (typeof TABS)[number]['id']): unknown[] => findNodes(tabPage(id).sections, 'ExtensionSlot').map((n) => n['items']).sort();
    expect(slots('overview')).toEqual(['$sources.links', '$sources.panels']);
    expect(text('overview')).toContain('url: GET /api/slots/project:project-links');
    expect(text('overview')).toContain('url: GET /api/slots/project:project-panels');
    expect(text('board')).toContain('url: GET /api/slots/project:project-board');
    for (const id of ['statistics', 'tasks', 'flows', 'queue', 'settings'] as const) {
      expect(slots(id), id).toEqual([]);
    }
    expect(TABS.reduce((n, t) => n + (text(t.id).match(/\$type: ExtensionSlot/g)?.length ?? 0), 0)).toBe(3);
  });

  it('every source of a tab is declared there and every $sources.<name> it reads exists in the same file', () => {
    for (const tab of TABS) {
      const page = tabPage(tab.id);
      const declared = new Set(Object.keys(page.$sources));
      const used = new Set([...text(tab.id).matchAll(/\$sources\.(\w+)/g)].map((m) => m[1]!));
      for (const name of used) {
        expect(declared.has(name), `${tab.id}: $sources.${name} is not declared`).toBe(true);
      }
    }
  });

  // The settings tab is an A/B test of its layout: every variant must offer every change, whatever the arrangement.
  interface SettingsVariant {
    label: string;
    hint: string;
    view: unknown;
  }
  function settingsTest(): { id: string; initial: string; variants: Record<string, SettingsVariant> } {
    const [test] = findNodes(tabPage('settings').sections, 'AbTest') as unknown as { id: string; initial: string; variants: Record<string, SettingsVariant> }[];
    expect(test).toBeDefined();
    return test!;
  }
  /** The nodes once each: a YAML alias makes the same object appear in several places, only the distinct ones are separate forms. */
  const distinct = (nodes: Record<string, unknown>[]): Record<string, unknown>[] => [...new Set(nodes)];

  it('the settings layout is an A/B test of at least five variants, the first one being the initial, each with a label and a hint', () => {
    const test = settingsTest();
    expect(test.id).toBe('settings-layout');
    expect(Object.keys(test.variants).length).toBeGreaterThanOrEqual(5);
    expect(Object.keys(test.variants)).toContain(test.initial);
    for (const [id, variant] of Object.entries(test.variants)) {
      expect(variant.label, id).toBeTruthy();
      expect(variant.hint, id).toBeTruthy();
    }
  });

  it('every settings variant keeps every change: all the actions are submitted, the removal switch and the folder name (slug) form are there once', () => {
    const page = tabPage('settings');
    const actions = Object.entries(page.$actions!).filter(([, a]) => a.url !== undefined).map(([name]) => name).sort();
    // No popup action is left: every action calls a route.
    expect(Object.keys(page.$actions!).sort()).toEqual(actions);
    for (const [id, variant] of Object.entries(settingsTest().variants)) {
      const forms = distinct(findForms(variant.view));
      expect([...new Set(forms.map((f) => String(f['onSubmit']).replace('$ctx.', '')))].sort(), id).toEqual(actions);
      expect(distinct(findNodes(variant.view, 'Switch')).filter((n) => n['bind'] === 'recursive'), id).toHaveLength(1);
      expect(forms.filter((f) => f['onSubmit'] === '$ctx.setSlug'), id).toHaveLength(1);
    }
    const action = page.$actions!['setSlug']!;
    expect(action.url).toBe('PUT /api/modules/project/projects/{ref}/slug');
    expect(action.confirm).toMatch(/MOVED.*Stop the tools/s);
  });

  it('the identity is shown as facts (a KeyValueList of the facts of the detail) in every variant that shows it, never as one badge per line', () => {
    expect(text('settings')).toContain('items: $sources.detail.project.factsLeft');
    expect(text('settings')).not.toMatch(/label: \$sources\.detail\.project\.\w+Line/);
  });

  // A provider's moreUrl must be a visible link, not only the click on the row: a column with the text "See all" whose address is the row href.
  it('the Related table shows a "See all" link per panel (empty text, so no link, when the provider sent no moreUrl)', () => {
    expect(text('statistics')).toContain("{ key: 'seeAllText', label: '', href: '{href}', nowrap: true }");
  });

});

// Seen in a browser (isolated app-core, removed projects): the form sent {id} and the route refused "unknown field 'id'; the accepted fields are: ref, recursive".
// A row action takes the placeholder from the row, a form from the field it binds: both must be `ref`, the field the restore route accepts.
describe('trash page: the restore action matches the route', () => {
  const page = parseView('deleted-page.yaml');

  it('puts {ref} in the url and every form that submits it binds `ref` (the body field of POST /deleted/:ref/restore)', () => {
    const action = (page['$actions'] as Record<string, { url: string }>)['restoreProject']!;
    expect(action.url).toBe('POST /api/modules/project/deleted/{ref}/restore');
    const forms = findForms(page).filter((f) => f['onSubmit'] === '$ctx.restoreProject');
    expect(forms.length).toBeGreaterThan(0);
    for (const form of forms) {
      const binds = ((form['fields'] ?? []) as { bind?: string }[]).map((f) => f.bind).filter((b) => b !== 'recursive');
      expect(binds).toEqual(['ref']);
    }
  });
});

describe('loading feedback of the projects page', () => {
  // A DataTable gated by `$if: $sources.x.ready` is not drawn before the first answer: the page stays empty for as long as the load takes. Without the gate the table shows its skeleton rows ($ctx.$initialLoading).
  it('no DataTable of the projects page waits for the source to be ready (it would show nothing while loading)', () => {
    const text = readFileSync(join(viewsDir, 'projects-page.yaml'), 'utf8');
    expect(text).toContain('$type: DataTable');
    expect(text).not.toMatch(/\$type: DataTable\n\s+\$if: \$sources\.projects\.ready/);
  });
});

// The statistics table is drawn only when the modules answered (hasPanels): without skeleton rows the section is empty for as long as the modules take.
it('the statistics tab shows skeleton rows while the related modules answer', () => {
  expect(readFileSync(join(viewsDir, 'project-statistics.yaml'), 'utf8')).toMatch(/\$type: Skeleton\n\s+\$if: \$ctx\.\$initialLoading/);
});

// dsl-renderer drops the untyped path ($sources/$actions entries without $type): every request of the views is a typed http entry.
it('every $sources and $actions entry of every view is typed ($type: http)', () => {
  for (const file of readdirSync(viewsDir).filter((f) => f.endsWith('.yaml'))) {
    const doc = load(readFileSync(join(viewsDir, file), 'utf8')) as Record<string, Record<string, Record<string, unknown> | string> | undefined>;
    for (const block of ['$sources', '$actions', '$queries'] as const) {
      for (const [name, entry] of Object.entries(doc[block] ?? {})) {
        // An action with a resultKey and no url only sets page state (opens or closes a dialog): it has no request, so no $type.
        const pageState = block === '$actions' && typeof entry === 'object' && typeof entry['resultKey'] === 'string' && entry['url'] === undefined;
        expect(pageState || (typeof entry === 'object' && entry['$type'] === 'http'), `${file} ${block}.${name} is not typed`).toBe(true);
      }
    }
  }
});
