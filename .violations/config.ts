// No import of '@wadeck-app/violations-rules': it is not a dependency of this repo, the global `violations` binary reads this file as is.
export default {
  projectTags: ['shared', 'dsl'],
  globalExclude: ['**/node_modules/**', '**/dist/**', '**/dist-module/**', '**/dist-bundle/**', '**/.claude/**'],
  rules: {
    // Path/slug tests assert on Windows and POSIX path strings; the literals are inputs of pure functions, never touched on disk.
    'shared/no-out-of-repo-path': { $exclude: ['**/*.test.ts', '**/scenarioFixtures.ts'] },
    // The slug/label tests feed accented input on purpose (diacritic stripping is what is tested).
    'shared/no-french': { $exclude: ['**/slug.test.ts', '**/labels.test.ts', '**/projectKey.test.ts', '**/projectLabels.test.ts'] },
    // The manifests under __fixtures__ stand for other modules (flow, queue, task...): their folder names are not ours to choose.
    'app-module/naming-convention': { $exclude: ['**/__fixtures__/**'] },
    // serverKit.ts only drives `app-core-cli dev` from the tests, it never runs inside app-core (no moduleContext there).
    'app-module/no-raw-timers': { $exclude: ['**/serverKit.ts'] },
  },
};
