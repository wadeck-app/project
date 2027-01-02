export * from './errors.js';
export type { DeletedProject, DeletedRegistry, Project, ProjectPath, ProjectRemote, Registry } from './types.js';

export { defaultRegistryDir } from './registry/registryDir.js';
export { generateId, isIdLike } from './identity/ids.js';
export { type LabelKind, deriveName, normalizeLabel } from './labels/labels.js';
export { describeProject, isVirtual, mainPath } from './projects/projects.js';
export {
  type ParsedLabel,
  filterProjects,
  formatLabel,
  hasLabel,
  labelsOf,
  matchesSelectors,
  normalizeProjectLabel,
  parseLabel,
} from './labels/projectLabels.js';
export { MAX_PROJECT_LABELS } from './labels/projectLabels.js';
export { type ProjectOption, extractProjectOption, resolveProjectFromArgs } from './identity/projectOption.js';
export { findProjectIncludingDeleted } from './lifecycle/deletedLookup.js';
export { addLabels, removeLabels } from './labels/labelMutations.js';
export { assertDirectory, isSameOrInside, normalizePath, pathKey, toNativePath } from './paths/paths.js';

export { writeFileAtomic, type AtomicWriteOptions } from './registry/atomicWrite.js';
export { type LockHandle, type LockOptions, type LockWaitInfo, lockFilePath, withRegistryLock } from './registry/lock.js';

export { REGISTRY_SCHEMA_VERSION, deletedFilePath, loadDeleted, loadRegistry, registryFilePath } from './registry/registryIo.js';
export { type ValidateOptions, validateRegistry } from './registry/validate.js';
export type { MutationOptions } from './registry/update.js';
export { type AddProjectInput, addAlias, addProject, removeAlias, renameProject, setGit, setParent } from './projects/projectMutations.js';
export { type RenameSlugOptions, type RenameSlugResult, renameSlug } from './identity/projectSlug.js';
export { MAX_SLUG_LENGTH, slugify, validateSlug } from './identity/slug.js';
export { MAX_KEY_LENGTH, MIN_KEY_LENGTH, findProjectByKey, setKey, validateKey } from './identity/projectKey.js';
export { REMOTE_ID_RULE, remoteOf, remoteProblem, setRemote } from './external/projectRemote.js';
export { PROJECT_PRIORITIES, type ProjectPriority, compareProjectsByImportance, isProjectPriority, priorityOf, setFavorite, setPriority } from './projects/projectImportance.js';
export { type ProjectImportance, importanceIndex } from './projects/projectPriority.js';
export { PROJECT_MODULE_ID, PROJECT_PAGE_PATHS, projectPagePath } from './projects/projectPages.js';
export { addPath, movePath, removePath, setMain } from './paths/pathMutations.js';
export { removeProject } from './lifecycle/removal.js';
export { restoreProject } from './lifecycle/restore.js';
export { adoptIds, type AdoptIdsOptions, type AdoptIdsResult, type IdChange } from './lifecycle/adoptIds.js';
export { formatQualifiedId, parseQualifiedId, resolveQualifiedId } from './identity/qualifiedId.js';
export { type Origin, buildOrigin, formatOrigin } from './identity/origin.js';

export type { ProjectOperation } from './operations/operation.js';
export { applyOperation } from './operations/applyOperation.js';
export { ACTOR_NAME, OPERATION_SCHEMA, WIRE_FIELDS, type OperationMessage, type WireFieldKind, decodeOperation, encodeOperation, isKnownOperation, parseOperationCommand } from './operations/wire.js';
export { isReplicationOn, replicationFilePath } from './operations/replication.js';
export { findProjectById, levenshtein, resolveReference } from './identity/references.js';
export {
  type PathMatch,
  type ResolveScopeInput,
  type Scope,
  type ScopeSource,
  describeResolution,
  findProjectForPath,
  requirePath,
  resolveScope,
} from './identity/resolution.js';

export { getAncestors, getChain, getChildren, getDescendants } from './identity/chain.js';
export { type ConfigLayer, type ProjectToolFolder, type ToolDirKind, getConfigLayers, listProjectTools, projectDir, projectToolDir } from './registry/toolDirs.js';
export {
  type ConfigScope,
  type ConfigSchema,
  type ConfigSection,
  type MergeStrategy,
  type MergedConfig,
  type NamedLayer,
  mergeLayers,
  validateLayer,
} from './registry/config.js';
export { type RelatedItem, type RelatedPanel, assertRelatedResponse, buildRelatedResponse, isModuleUrl, parseRelatedResponse } from './external/related.js';
