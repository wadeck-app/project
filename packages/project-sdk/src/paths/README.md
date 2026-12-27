# paths

Folders attached to a project: canonical form, comparison keys, who owns a folder, and adding/removing/moving the paths of a project.

- `paths.ts`: canonical stored form of a path (absolute, forward slashes) and its comparison key.
- `realPath.ts`: key of the folder a path really is (links, junctions, 8.3 names resolved).
- `pathOwnership.ts`: the live project that registered a folder.
- `pathMutations.ts`: add, remove, change the main path of a project.

Tests sit next to the file they cover (`links.test.ts` covers symlink/junction handling, `nativePaths.test.ts` the OS-specific forms).
