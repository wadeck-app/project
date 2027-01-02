/** Identity of a project as carried by error data. */
export interface ProjectRef {
  id: string;
  name: string;
}

/** Base of every error thrown by the SDK. `code` is stable and meant for programmatic handling. */
export class ProjectError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = new.target.name;
    this.code = code;
  }
}

export class InvalidLabelError extends ProjectError {
  constructor(message: string) {
    super('INVALID_LABEL', message);
  }
}

export class LabelTakenError extends ProjectError {
  readonly kind: 'name' | 'alias';
  readonly label: string;
  /** The project that already uses the label; undefined when the label is requested twice in the same request. */
  readonly owner: ProjectRef | undefined;

  constructor(message: string, details: { kind: 'name' | 'alias'; label: string; owner?: ProjectRef }) {
    super('LABEL_TAKEN', message);
    this.kind = details.kind;
    this.label = details.label;
    this.owner = details.owner;
  }
}

export class InvalidPathError extends ProjectError {
  /** The offending path, when the error is about one path. */
  readonly path: string | undefined;

  constructor(message: string, path?: string) {
    super('INVALID_PATH', message);
    this.path = path;
  }
}

export class PathOwnedError extends ProjectError {
  constructor(message: string) {
    super('PATH_OWNED', message);
  }
}

export class MainPathError extends ProjectError {
  constructor(message: string) {
    super('MAIN_PATH', message);
  }
}

export class HasChildrenError extends ProjectError {
  readonly project: ProjectRef;
  /** All descendants of the project, parents before children. */
  readonly children: ProjectRef[];

  constructor(message: string, details: { project: ProjectRef; children: ProjectRef[] }) {
    super('HAS_CHILDREN', message);
    this.project = details.project;
    this.children = details.children;
  }
}

export class InvalidToolError extends ProjectError {
  constructor(message: string) {
    super('INVALID_TOOL', message);
  }
}

export class AtomicWriteError extends ProjectError {
  constructor(message: string) {
    super('ATOMIC_WRITE_FAILED', message);
  }
}

export class LockTimeoutError extends ProjectError {
  constructor(message: string) {
    super('LOCK_TIMEOUT', message);
  }
}

export class LockLostError extends ProjectError {
  constructor(message: string) {
    super('LOCK_LOST', message);
  }
}

export class RegistryCorruptError extends ProjectError {
  constructor(message: string) {
    super('REGISTRY_CORRUPT', message);
  }
}

export class RegistryInvalidError extends ProjectError {
  constructor(message: string) {
    super('REGISTRY_INVALID', message);
  }
}

export class ProjectNotFoundError extends ProjectError {
  readonly ref: string;
  /** Close names or aliases, closest first; suggestions only, never selected. */
  readonly suggestions: { text: string; project: ProjectRef }[];

  constructor(message: string, details: { ref: string; suggestions: { text: string; project: ProjectRef }[] }) {
    super('PROJECT_NOT_FOUND', message);
    this.ref = details.ref;
    this.suggestions = details.suggestions;
  }
}

export class AmbiguousReferenceError extends ProjectError {
  readonly ref: string;
  readonly candidates: ProjectRef[];

  constructor(message: string, details: { ref: string; candidates: ProjectRef[] }) {
    super('AMBIGUOUS_REFERENCE', message);
    this.ref = details.ref;
    this.candidates = details.candidates;
  }
}

export class NoProjectInScopeError extends ProjectError {
  readonly cwd: string;
  /** Names of all registered projects (the message lists only the first ones). */
  readonly registered: string[];
  /** What to do about it, ready to print on its own line after the message. */
  readonly hint: string;

  constructor(message: string, details: { cwd: string; registered: string[]; hint: string }) {
    super('NO_PROJECT_IN_SCOPE', message);
    this.cwd = details.cwd;
    this.registered = details.registered;
    this.hint = details.hint;
  }
}

export class VirtualProjectError extends ProjectError {
  constructor(message: string) {
    super('VIRTUAL_PROJECT', message);
  }
}

export class DanglingParentError extends ProjectError {
  constructor(message: string) {
    super('DANGLING_PARENT', message);
  }
}

export class ParentCycleError extends ProjectError {
  constructor(message: string) {
    super('PARENT_CYCLE', message);
  }
}

export class ConfigSchemaError extends ProjectError {
  /** Name of the config layer the problem is in. */
  readonly layer: string | undefined;
  /** The top-level key. */
  readonly key: string | undefined;
  /** The full dotted path (`plugins.github`) when the problem is in a nested key. */
  readonly path: string | undefined;

  constructor(message: string, details: { layer?: string; key?: string; path?: string } = {}) {
    super('CONFIG_SCHEMA', message);
    this.layer = details.layer;
    this.key = details.key;
    this.path = details.path;
  }
}

export class InvalidIdError extends ProjectError {
  constructor(message: string) {
    super('INVALID_ID', message);
  }
}

export class UnsupportedSchemaVersionError extends ProjectError {
  readonly file: string;
  /** The schemaVersion read from the file (undefined when the file has none). */
  readonly found: unknown;
  readonly supported: number;

  constructor(message: string, details: { file: string; found: unknown; supported: number }) {
    super('UNSUPPORTED_SCHEMA_VERSION', message);
    this.file = details.file;
    this.found = details.found;
    this.supported = details.supported;
  }
}

export class InvalidProjectLabelError extends ProjectError {
  /** The label (or selector) as it was given. */
  readonly input: string;
  readonly reason: string;

  constructor(message: string, details: { input: string; reason: string }) {
    super('INVALID_PROJECT_LABEL', message);
    this.input = details.input;
    this.reason = details.reason;
  }
}

export class ProjectLabelNotFoundError extends ProjectError {
  readonly label: string;
  readonly project: ProjectRef;

  constructor(message: string, details: { label: string; project: ProjectRef }) {
    super('PROJECT_LABEL_NOT_FOUND', message);
    this.label = details.label;
    this.project = details.project;
  }
}

export class InvalidLabelSelectorError extends ProjectError {
  /** The selector as it was given. */
  readonly input: string;
  readonly reason: string;

  constructor(message: string, details: { input: string; reason: string }) {
    super('INVALID_LABEL_SELECTOR', message);
    this.input = details.input;
    this.reason = details.reason;
  }
}

export class ProjectOptionError extends ProjectError {
  /** `missing-value`: the flag is the last argument or is followed by another flag. `repeated`: the flag is given more than once. */
  readonly kind: 'missing-value' | 'repeated';
  /** The flag as it was typed (`-p`, `--project`, `--project=x`). */
  readonly option: string;

  constructor(message: string, details: { kind: 'missing-value' | 'repeated'; option: string }) {
    super('INVALID_PROJECT_OPTION', message);
    this.kind = details.kind;
    this.option = details.option;
  }
}

export class InvalidQualifiedIdError extends ProjectError {
  /** The text as it was given. */
  readonly input: string;
  readonly reason: string;

  constructor(message: string, details: { input: string; reason: string }) {
    super('INVALID_QUALIFIED_ID', message);
    this.input = details.input;
    this.reason = details.reason;
  }
}

export class RestoreConflictError extends ProjectError {
  /** The deleted project that cannot be restored. */
  readonly project: ProjectRef;
  /** The live project in the way (same name, alias or path, or the missing parent), when there is one. */
  readonly conflictsWith: ProjectRef | undefined;

  constructor(message: string, details: { project: ProjectRef; conflictsWith?: ProjectRef }) {
    super('RESTORE_CONFLICT', message);
    this.project = details.project;
    this.conflictsWith = details.conflictsWith;
  }
}

/** An answer to the "related items" request that breaks the contract (see parseRelatedResponse). */
export class InvalidRelatedResponseError extends ProjectError {
  /** Where in the answer: `title`, `items[2].url`, `$` for the answer itself. */
  readonly path: string;
  readonly reason: string;

  constructor(message: string, details: { path: string; reason: string }) {
    super('INVALID_RELATED_RESPONSE', message);
    this.path = details.path;
    this.reason = details.reason;
  }
}

/** A slug (folder name part of a project) that breaks the rule, see validateSlug. */
export class InvalidSlugError extends ProjectError {
  /** The slug as it was given. */
  readonly slug: string;

  constructor(message: string, details: { slug: string }) {
    super('INVALID_SLUG', message);
    this.slug = details.slug;
  }
}

/** Two or more folders of `<registryDir>/projects/` claim the data of the same project (`<id>` and `<id>-<slug>`, or two slugs). Never resolved by guessing. */
export class ProjectDirAmbiguousError extends ProjectError {
  readonly projectId: string;
  /** Absolute paths of the folders, sorted. */
  readonly folders: string[];

  constructor(message: string, details: { projectId: string; folders: string[] }) {
    super('PROJECT_DIR_AMBIGUOUS', message);
    this.projectId = details.projectId;
    this.folders = details.folders;
  }
}

/** The folder a slug rename would create is already there. */
export class SlugFolderExistsError extends ProjectError {
  readonly folder: string;

  constructor(message: string, details: { folder: string }) {
    super('SLUG_FOLDER_EXISTS', message);
    this.folder = details.folder;
  }
}

/** The OS refused to move the project folder (a tool daemon probably holds files open in it). Nothing was changed. */
export class ProjectFolderInUseError extends ProjectError {
  readonly from: string;
  readonly to: string;
  /** The OS error code (EBUSY, EPERM, EACCES, ENOTEMPTY). */
  readonly osCode: string;

  constructor(message: string, details: { from: string; to: string; osCode: string }) {
    super('PROJECT_FOLDER_IN_USE', message);
    this.from = details.from;
    this.to = details.to;
    this.osCode = details.osCode;
  }
}

/** The folder was moved but registry.json could not be written. `restored` tells whether the folder is back at its old place. */
export class SlugRenameFailedError extends ProjectError {
  readonly from: string;
  readonly to: string;
  readonly restored: boolean;

  constructor(message: string, details: { from: string; to: string; restored: boolean }) {
    super('SLUG_RENAME_FAILED', message);
    this.from = details.from;
    this.to = details.to;
    this.restored = details.restored;
  }
}

/** A project priority that is not one of high, normal, low. */
export class InvalidPriorityError extends ProjectError {
  /** The priority as it was given. */
  readonly priority: string;

  constructor(message: string, details: { priority: string }) {
    super('INVALID_PRIORITY', message);
    this.priority = details.priority;
  }
}

/** A remote reference (machine UUID, project id on that machine) that is malformed. */
export class InvalidRemoteError extends ProjectError {
  /** What is wrong, with the way out. */
  readonly problem: string;

  constructor(message: string, details: { problem: string }) {
    super('INVALID_REMOTE', message);
    this.problem = details.problem;
  }
}

/** A project key (e.g. TASK) that breaks the rule, see validateKey. */
export class InvalidKeyError extends ProjectError {
  /** The key as it was given. */
  readonly key: string;

  constructor(message: string, details: { key: string }) {
    super('INVALID_KEY', message);
    this.key = details.key;
  }
}

/** A project key already held by another live project. */
export class KeyTakenError extends ProjectError {
  readonly key: string;
  /** The project that holds the key. */
  readonly owner: ProjectRef;

  constructor(message: string, details: { key: string; owner: ProjectRef }) {
    super('KEY_TAKEN', message);
    this.key = details.key;
    this.owner = details.owner;
  }
}

export class InvalidOperationError extends ProjectError {
  constructor(op: string, reason: string) {
    super('INVALID_OPERATION', `The replicated operation "${op}" cannot be read: ${reason}. Update project on the sending and receiving machines (project cli update).`);
  }
}

export class ReplicationConfigError extends ProjectError {
  constructor(file: string) {
    super('REPLICATION_CONFIG', `${file} is not {"enabled": true} or {"enabled": false}. Fix the file, or delete it to leave the replication off.`);
  }
}

export class IdAdoptionError extends ProjectError {
  constructor(message: string) {
    super('ID_ADOPTION', message);
  }
}
