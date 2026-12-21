import { describe, expect, it } from 'vitest';
import type { DeletedRow as DslDeletedRow, DetailForms as DslDetailForms, DetailOptions as DslDetailOptions, ProjectDetail, ProjectRow as DslProjectRow, TreeRow as DslTreeRow } from '../dsl-types.js';
import type { DetailForms, DetailOptions } from './options.js';
import type { DeletedRow, Detail, ProjectRow, TreeRow } from './present.js';

// What the backend sends must be assignable to what the views are typed with: a field renamed or retyped in present.ts fails the build here.
// (The reverse is not required: the DSL types list what the views may read.)
describe('dsl-types.ts follows the backend', () => {
  it('compiles: every answer of the backend is assignable to its DSL type', () => {
    const check = (_: {
      detail: Detail extends ProjectDetail ? true : never;
      row: ProjectRow extends DslProjectRow ? true : never;
      deleted: DeletedRow extends DslDeletedRow ? true : never;
      tree: TreeRow extends DslTreeRow ? true : never;
      options: DetailOptions extends DslDetailOptions ? true : never;
      forms: DetailForms extends DslDetailForms ? true : never;
    }): void => undefined;
    check({ detail: true, row: true, deleted: true, tree: true, options: true, forms: true });
    expect(true).toBe(true);
  });
});
