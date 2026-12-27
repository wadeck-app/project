import { describe, expect, it } from 'vitest';
import { importanceIndex } from './projectPriority.js';
import { makeProject } from '../testHelpers.js';

describe('importanceIndex: only what orders the projects, by id (no need to carry the whole registry)', () => {
  it('lists id, favorite and priority of every project, in the importance order, with the defaults written out', () => {
    const projects = [
      makeProject(1, { name: 'plain' }),
      makeProject(2, { name: 'star', favorite: true }),
      makeProject(3, { name: 'low', priority: 'low' }),
      makeProject(4, { name: 'urgent', priority: 'high' }),
    ];
    expect(importanceIndex(projects)).toEqual([
      { id: projects[1]!.id, name: 'star', favorite: true, priority: 'normal' },
      { id: projects[3]!.id, name: 'urgent', favorite: false, priority: 'high' },
      { id: projects[0]!.id, name: 'plain', favorite: false, priority: 'normal' },
      { id: projects[2]!.id, name: 'low', favorite: false, priority: 'low' },
    ]);
  });

  it('is empty for no project and does not change the order of its input', () => {
    expect(importanceIndex([])).toEqual([]);
    const projects = [makeProject(1, { name: 'b' }), makeProject(2, { name: 'a' })];
    importanceIndex(projects);
    expect(projects.map((p) => p.name)).toEqual(['b', 'a']);
  });
});
