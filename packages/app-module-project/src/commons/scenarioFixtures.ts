// Static answers of the project routes, for the scenarios (browser code). Anonymised: a made-up project "shop" in a made-up folder.
// The keys follow the real presenters (backend/present/present.ts, backend/related/relatedRoute.ts): scenarioFixtures.test.ts compares them, so a presenter that changes fails the test here.
export const detailAnswer: Record<string, unknown> = {
  "project": {
    "id": "a1b2c3d4",
    "name": "shop",
    "aliases": [],
    "aliasesText": "none",
    "aliasRows": [],
    "labels": [],
    "labelsText": "none",
    "labelRows": [],
    "gitText": "none",
    "createdAt": "2026-12-20T10:20:16.799Z",
    "idLine": "ID: a1b2c3d4",
    "aliasesLine": "Aliases: none",
    "labelsLine": "Labels: none",
    "gitLine": "Git: none",
    "favorite": false,
    "priority": "normal",
    "favoriteLine": "Favorite: no",
    "priorityLine": "Priority: normal",
    "remoteLine": "Remote: none",
    "slug": "shop",
    "slugLine": "Folder name (slug): shop",
    "facts": [
      {
        "label": "Name",
        "value": "shop"
      },
      {
        "label": "ID",
        "value": "a1b2c3d4",
        "mono": true
      },
      {
        "label": "Folder name (slug)",
        "value": "shop"
      },
      {
        "label": "Aliases",
        "value": "none"
      },
      {
        "label": "Labels",
        "value": "none"
      },
      {
        "label": "Git",
        "value": "none"
      },
      {
        "label": "Parent",
        "value": "none"
      },
      {
        "label": "Priority",
        "value": "normal"
      },
      {
        "label": "Favorite",
        "value": "no"
      },
      {
        "label": "Created",
        "value": "2026-12-20T10:20:16.799Z"
      }
    ],
    "factsLeft": [
      {
        "label": "Name",
        "value": "shop"
      },
      {
        "label": "ID",
        "value": "a1b2c3d4",
        "mono": true
      },
      {
        "label": "Folder name (slug)",
        "value": "shop"
      },
      {
        "label": "Aliases",
        "value": "none"
      },
      {
        "label": "Labels",
        "value": "none"
      }
    ],
    "factsRight": [
      {
        "label": "Git",
        "value": "none"
      },
      {
        "label": "Parent",
        "value": "none"
      },
      {
        "label": "Priority",
        "value": "normal"
      },
      {
        "label": "Favorite",
        "value": "no"
      },
      {
        "label": "Created",
        "value": "2026-12-20T10:20:16.799Z"
      }
    ],
    "virtual": false,
    "virtualText": "",
    "parent": null,
    "parentText": "none",
    "chain": [
      {
        "id": "a1b2c3d4",
        "name": "shop",
        "href": "/modules/project/projects/a1b2c3d4"
      }
    ],
    "chainText": "shop",
    "hasChildren": false,
    "children": [],
    "descendantsCount": 0,
    "descendants": [],
    "hasPaths": true,
    "paths": [
      {
        "path": "C:/work/shop",
        "pathText": "C:\\work\\shop",
        "main": true,
        "mainText": "main"
      }
    ],
    "folder": "C:/Users/dev/.config/project/projects/a1b2c3d4-shop",
    "folderText": "C:\\Users\\dev\\.config\\project\\projects\\a1b2c3d4-shop",
    "toolFoldersText": "C:\\Users\\dev\\.config\\project\\projects\\a1b2c3d4-shop (one folder per tool, each with config, data, cache and logs)",
    "warnings": [],
    "warningsText": ""
  },
  "options": {
    "aliases": [],
    "labels": [],
    "paths": [
      {
        "value": "C:/work/shop",
        "label": "C:\\work\\shop"
      }
    ],
    "otherPaths": [],
    "parents": [
      {
        "value": "92541e63",
        "label": "agent-fleet"
      },
      {
        "value": "42352440",
        "label": "agent-manager"
      },
      {
        "value": "e185773f",
        "label": "app-core"
      },
      {
        "value": "4d4490b8",
        "label": "machine"
      },
      {
        "value": "f66f6ed4",
        "label": "orchestrator"
      },
      {
        "value": "bf7c9d71",
        "label": "project"
      },
      {
        "value": "f9bb2974",
        "label": "scrapers"
      },
      {
        "value": "6f87c656",
        "label": "task"
      },
      {
        "value": "b3675f3d",
        "label": "test-factory"
      },
      {
        "value": "64f4ae91",
        "label": "test-flow"
      },
      {
        "value": "631b820e",
        "label": "test-github"
      },
      {
        "value": "c4bd94c6",
        "label": "test-gitlab"
      },
      {
        "value": "1ce7f0aa",
        "label": "test-remote"
      },
      {
        "value": "d27cc7cd",
        "label": "test-tasks"
      }
    ],
    "priorities": [
      {
        "value": "high",
        "label": "high"
      },
      {
        "value": "normal",
        "label": "normal"
      },
      {
        "value": "low",
        "label": "low"
      }
    ]
  },
  "forms": {
    "empty": {
      "ref": "a1b2c3d4"
    },
    "rename": {
      "ref": "a1b2c3d4",
      "name": "shop"
    },
    "slug": {
      "ref": "a1b2c3d4",
      "slug": "shop"
    },
    "git": {
      "ref": "a1b2c3d4",
      "git": ""
    },
    "parent": {
      "ref": "a1b2c3d4",
      "parent": ""
    },
    "priority": {
      "ref": "a1b2c3d4",
      "priority": "normal"
    }
  }
};

const treeRow = (id: string, name: string, depth: number, parentId: string, extra: { childCount?: number; descendantCount?: number; virtual?: boolean; labels?: string } = {}): Record<string, unknown> => ({
  id,
  name,
  depth,
  // Same shape as the route (present.ts treeLabel): non-breaking spaces then "|-- " for a child.
  treeLabel: depth === 0 ? name : `${'\u00a0'.repeat(2)}${'\u00a0'.repeat(4).repeat(depth - 1)}|--\u00a0${name}`,
  parentId,
  childCount: extra.childCount ?? 0,
  descendantCount: extra.descendantCount ?? 0,
  virtual: extra.virtual ?? false,
  virtualText: extra.virtual === true ? 'virtual' : '',
  aliasesText: '-',
  labelsText: extra.labels ?? '-',
  mainPathText: extra.virtual === true ? '(virtual)' : `C:\\Workspace\\${name}`,
  href: `/modules/project/projects/${id}`,
});

// A registry with two roots, three levels and a virtual project.
export const treeAnswer: Record<string, unknown> = {
  rows: [
    treeRow('a0000001', 'platform', 0, '', { childCount: 2, descendantCount: 4, virtual: true }),
    treeRow('a0000002', 'shop', 1, 'a0000001', { childCount: 2, descendantCount: 2, labels: 'team::blue' }),
    treeRow('a0000003', 'shop-api', 2, 'a0000002'),
    treeRow('a0000004', 'shop-web', 2, 'a0000002'),
    treeRow('a0000005', 'tools', 1, 'a0000001'),
    treeRow('a0000006', 'standalone', 0, ''),
  ],
};

// A hand-edited registry: a parent that does not exist, shown anyway with a warning.
export const treeWarningAnswer: Record<string, unknown> = {
  rows: [treeRow('b0000001', 'orphan', 0, 'ffffffff'), treeRow('b0000002', 'standalone', 0, '')],
  warningsText: 'Project "orphan" points to a parent that does not exist (ffffffff).',
};

export const treeEmptyAnswer: Record<string, unknown> = { rows: [], emptyText: 'No project yet. Add one with `project add`.' };

export const relatedAnswer: Record<string, unknown> = {
  "projectId": "a1b2c3d4",
  "hasPanels": true,
  "panels": [
    {
      "module": "flow",
      "title": "Flow executions",
      "count": 0,
      "countLabel": "running or queued",
      "items": [],
      "moreUrl": "/modules/flow/executions?project=a1b2c3d4"
    },
    {
      "module": "queue",
      "title": "Queue",
      "count": 0,
      "countLabel": "pending or in the dead-letter queue",
      "items": [
        {
          "label": "onTaskCreated no subscriber",
          "url": "/modules/queue/history?project=a1b2c3d4&event=onTaskCreated",
          "subtitle": "1 min ago"
        },
        {
          "label": "onTaskCommentAdded no subscriber",
          "url": "/modules/queue/history?project=a1b2c3d4&event=onTaskCommentAdded",
          "subtitle": "10 min ago"
        }
      ],
      "moreUrl": "/modules/queue/history?project=a1b2c3d4"
    },
    {
      "module": "task",
      "title": "Tasks",
      "count": 41,
      "countLabel": "open",
      "items": [
        {
          "label": "from:user order: check of other modules' components (task...",
          "url": "/modules/task/tasks/p/a1b2c3d4/jyhbeggs",
          "subtitle": "jyhbeggs - backlog"
        },
        {
          "label": "typing gap: nothing in shop ties the generated <Page>...",
          "url": "/modules/task/tasks/p/a1b2c3d4/ua2hfjny",
          "subtitle": "ua2hfjny - in-progress"
        }
      ],
      "moreUrl": "/modules/task/tasks/p/a1b2c3d4"
    }
  ],
  "summary": [
    {
      "module": "flow",
      "title": "Flow executions",
      "countText": "0 running or queued",
      "noteText": "",
      "seeAllText": "See all",
      "href": "/modules/flow/executions?project=a1b2c3d4"
    },
    {
      "module": "queue",
      "title": "Queue",
      "countText": "0 pending or in the dead-letter queue",
      "noteText": "",
      "seeAllText": "See all",
      "href": "/modules/queue/history?project=a1b2c3d4"
    },
    {
      "module": "task",
      "title": "Tasks",
      "countText": "41 open",
      "noteText": "",
      "seeAllText": "See all",
      "href": "/modules/task/tasks/p/a1b2c3d4"
    }
  ],
  "rows": [
    {
      "module": "queue",
      "panel": "Queue",
      "label": "onTaskCreated no subscriber",
      "subtitle": "1 min ago",
      "href": "/modules/queue/history?project=a1b2c3d4&event=onTaskCreated"
    },
    {
      "module": "queue",
      "panel": "Queue",
      "label": "onTaskCommentAdded no subscriber",
      "subtitle": "10 min ago",
      "href": "/modules/queue/history?project=a1b2c3d4&event=onTaskCommentAdded"
    },
    {
      "module": "queue",
      "panel": "Queue",
      "label": "onTaskCommentAdded no subscriber",
      "subtitle": "13 min ago",
      "href": "/modules/queue/history?project=a1b2c3d4&event=onTaskCommentAdded"
    },
    {
      "module": "queue",
      "panel": "Queue",
      "label": "onTaskLabelRemoved no subscriber",
      "subtitle": "13 min ago",
      "href": "/modules/queue/history?project=a1b2c3d4&event=onTaskLabelRemoved"
    },
    {
      "module": "queue",
      "panel": "Queue",
      "label": "onTaskMetaChanged no subscriber",
      "subtitle": "13 min ago",
      "href": "/modules/queue/history?project=a1b2c3d4&event=onTaskMetaChanged"
    },
    {
      "module": "queue",
      "panel": "Queue",
      "label": "onTaskCommentAdded no subscriber",
      "subtitle": "13 min ago",
      "href": "/modules/queue/history?project=a1b2c3d4&event=onTaskCommentAdded"
    }
  ],
  "warnings": [],
  "tabs": {
    "task": {
      "emptyText": "",
      "title": "Tasks",
      "countText": "41 open",
      "figureText": "41",
      "figureLabel": "Tasks: open",
      "noteText": "",
      "seeAllText": "See all",
      "href": "/modules/task/tasks/p/a1b2c3d4",
      "rows": [
        {
          "label": "from:user order: check of other modules' components (task...",
          "subtitle": "jyhbeggs - backlog",
          "href": "/modules/task/tasks/p/a1b2c3d4/jyhbeggs"
        },
        {
          "label": "typing gap: nothing in shop ties the generated <Page>...",
          "subtitle": "ua2hfjny - in-progress",
          "href": "/modules/task/tasks/p/a1b2c3d4/ua2hfjny"
        },
        {
          "label": "after 2026-12-20T15:40Z (only-valid-after): remove the ty...",
          "subtitle": "b76sfshl - backlog",
          "href": "/modules/task/tasks/p/a1b2c3d4/b76sfshl"
        }
      ]
    },
    "queue": {
      "emptyText": "",
      "title": "Queue",
      "countText": "0 pending or in the dead-letter queue",
      "figureText": "0",
      "figureLabel": "Queue: pending or in the dead-letter queue",
      "noteText": "",
      "seeAllText": "See all",
      "href": "/modules/queue/history?project=a1b2c3d4",
      "rows": [
        {
          "label": "onTaskCreated no subscriber",
          "subtitle": "1 min ago",
          "href": "/modules/queue/history?project=a1b2c3d4&event=onTaskCreated"
        },
        {
          "label": "onTaskCommentAdded no subscriber",
          "subtitle": "10 min ago",
          "href": "/modules/queue/history?project=a1b2c3d4&event=onTaskCommentAdded"
        },
        {
          "label": "onTaskCommentAdded no subscriber",
          "subtitle": "13 min ago",
          "href": "/modules/queue/history?project=a1b2c3d4&event=onTaskCommentAdded"
        }
      ]
    },
    "flow": {
      "emptyText": "",
      "title": "Flow executions",
      "countText": "0 running or queued",
      "figureText": "0",
      "figureLabel": "Flow executions: running or queued",
      "noteText": "",
      "seeAllText": "See all",
      "href": "/modules/flow/executions?project=a1b2c3d4",
      "rows": []
    }
  }
};
