import { describe, expect, it } from 'vitest';
import { PROJECT_MODULE_ID, PROJECT_PAGE_PATHS, projectPagePath } from './projectPages.js';

describe('where the project module shows its pages in app-core', () => {
  it('has a stable module id and one path per page, under /modules/<id>', () => {
    expect(PROJECT_MODULE_ID).toBe('project');
    expect(PROJECT_PAGE_PATHS).toEqual({ list: '/modules/project/projects', tree: '/modules/project/tree', deleted: '/modules/project/deleted' });
  });

  it('gives the page of one project (the edit page) from its id', () => {
    expect(projectPagePath('a95337ca')).toBe('/modules/project/projects/a95337ca');
  });

  it('refuses something that is not a project id instead of building a link to nowhere', () => {
    expect(() => projectPagePath('shop')).toThrow(/project id/);
    expect(() => projectPagePath('')).toThrow(/project id/);
  });
});
