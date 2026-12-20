import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { load } from 'js-yaml';
import { describe, expect, it } from 'vitest';
import { makeModule } from './testKit.js';

const packageDir = join(dirname(fileURLToPath(import.meta.url)), '../..');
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

  it('declares the pages: Projects (/projects), Tree, Trash in the menu and /projects/:project for the detail', () => {
    expect(manifest.extensionPoints.filter((p) => p.kind === 'page').map((p) => `${p.kind}:${p.slot}:${p.path}:${p.label}`)).toEqual([
      'page:nav:/projects:Projects',
      'page:nav:/tree:Tree',
      'page:nav:/deleted:Trash',
      'page:route:/projects/:project:Project',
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
    const used = [...(collect(document, 'onSubmit') as string[]), ...(collect(document, 'onClick') as string[]), ...(collect(document, 'onClose') as string[])].map((value) => value.replace('$ctx.', ''));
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

  // The Count column shows `countText` (built by countTextOf): the page must not read the provider's raw `count`.
  it('the Related table of the detail page shows countText and never the raw count of a provider', () => {
    const page = readFileSync(join(viewsDir, 'project-page.yaml'), 'utf8');
    expect(page).toContain("key: 'countText'");
    expect(page).not.toMatch(/key: 'count'/);
    // `.countText` is the allowed field; the raw `.count` (alone) is not
    expect(page).not.toMatch(/\.count(?![A-Za-z])/);
  });

  // The A/B test of the layout is over (the user kept `current`, 2026-12-20): the page is the tabbed layout, full width, no AbTest.
  interface DetailPage {
    $type: string;
    maxWidth?: string;
    $actions: Record<string, { url?: string; confirm?: string }>;
    sections: unknown[];
  }
  const detailPage = (): DetailPage => parseView('project-page.yaml') as unknown as DetailPage;

  it('the detail page uses the full width and has no A/B test left', () => {
    const page = detailPage();
    expect(page.$type).toBe('PageContent');
    expect(page.maxWidth).toBe('full');
    expect(findNodes(page.sections, 'AbTest')).toEqual([]);
    expect(findNodes(page.sections, 'DialogForm')).toEqual([]);
  });

  it('the detail page is organised in tabs kept in the URL: overview, statistics, one per tool, settings last', () => {
    const tabs = findNodes(detailPage().sections, 'PageTabs')[0] as { urlParam?: string; tabs?: { id: string; label: string; children: unknown[] }[] };
    expect(tabs.urlParam).toBe('tab');
    expect(tabs.tabs?.map((t) => t.id)).toEqual(['overview', 'statistics', 'task', 'board', 'flow', 'queue', 'settings']);
    for (const tab of tabs.tabs ?? []) {
      expect(tab.children.length, tab.id).toBeGreaterThan(0);
    }
  });

  it('the module / what / count table sits in the statistics tab, not in the overview', () => {
    const tabs = (findNodes(detailPage().sections, 'PageTabs')[0] as { tabs: { id: string; children: unknown[] }[] }).tabs;
    const withSummary = (id: string): number => findNodes(tabs.find((t) => t.id === id)!.children, 'DataTable').filter((t) => t['rows'] === '$sources.related.summary').length;
    expect(withSummary('statistics')).toBe(1);
    expect(withSummary('overview')).toBe(0);
  });

  it('the Board tab is the slot project:project-board, with a message when no module fills it (task not loaded)', () => {
    const tabs = (findNodes(detailPage().sections, 'PageTabs')[0] as { tabs: { id: string; label: string; children: Record<string, unknown>[] }[] }).tabs;
    const board = tabs.find((t) => t.id === 'board')!;
    expect(board.label).toBe('Board');
    expect(findNodes(board.children, 'ExtensionSlot').map((n) => n['items'])).toEqual(['$sources.boardPanels']);
    expect(findNodes(board.children, 'Badge').map((n) => n['$if'])).toEqual(['!$sources.boardPanels.length']);
  });

  it('the page keeps every action of the page, both slots and the removal switch', () => {
    const page = detailPage();
    const actions = Object.entries(page.$actions).filter(([, a]) => a.url !== undefined).map(([name]) => name).sort();
    // No popup action is left: every action calls a route.
    expect(Object.keys(page.$actions).sort()).toEqual(actions);
    const submitted = [...new Set(findForms(page.sections).map((f) => String(f['onSubmit']).replace('$ctx.', '')))].sort();
    expect(submitted).toEqual(actions);
    expect(findNodes(page.sections, 'ExtensionSlot').map((n) => n['items']).sort()).toEqual(['$sources.boardPanels', '$sources.links', '$sources.panels']);
    expect(findNodes(page.sections, 'Switch').filter((n) => n['bind'] === 'recursive')).toHaveLength(1);
    expect(findNodes(page.sections, 'PageHeader')).toHaveLength(1);
  });

  it('the page has the folder name (slug) form, and its action warns that the folder is moved and the tools must be stopped', () => {
    const page = detailPage();
    expect(findForms(page.sections).filter((f) => f['onSubmit'] === '$ctx.setSlug')).toHaveLength(1);
    const action = page.$actions['setSlug']!;
    expect(action.url).toBe('PUT /api/modules/project/projects/{ref}/slug');
    expect(action.confirm).toMatch(/MOVED.*Stop the tools/s);
  });

  // A provider's moreUrl must be a visible link, not only the click on the row: a column with the text "See all" whose address is the row href.
  it('the Related table shows a "See all" link per panel (empty text, so no link, when the provider sent no moreUrl)', () => {
    const page = readFileSync(join(viewsDir, 'project-page.yaml'), 'utf8');
    expect(page).toContain("{ key: 'seeAllText', label: '', href: '{href}', nowrap: true }");
  });

  it('the detail page embeds both slots, with the sources of the shell', () => {
    const page = readFileSync(join(viewsDir, 'project-page.yaml'), 'utf8');
    expect(page).toContain('url: GET /api/slots/project:project-links');
    expect(page).toContain('url: GET /api/slots/project:project-panels');
    expect(page).toContain('url: GET /api/slots/project:project-board');
    expect(page.match(/\$type: ExtensionSlot/g)).toHaveLength(3);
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
