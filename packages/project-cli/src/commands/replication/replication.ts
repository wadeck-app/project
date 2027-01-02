import * as fs from 'node:fs';
import * as path from 'node:path';
import { ACTOR_NAME, isReplicationOn, replicationFilePath } from '@wadeck-app/project-sdk';
import { allowManifest } from '@wadeck-app/project-replication';
import { ownBundlePath } from '../../app-module/ownBundle.js';
import type { PlainCommand } from '../../cli-core/command.js';
import { currentVersion } from '../../version.js';

const ACTOR_BUNDLE = 'project-actor.cjs';

export const replicationStatusCommand: PlainCommand = {
  name: 'replication status',
  summary: 'Tell whether this machine replicates the registry, and how to declare its actor',
  target: 'none',
  args: [],
  options: {},
  run: (context) => {
    const enabled = isReplicationOn(context.registryDir);
    const file = replicationFilePath(context.registryDir);
    const bundle = path.join(path.dirname(ownBundlePath()), ACTOR_BUNDLE);
    const actor = fs.existsSync(bundle) ? bundle : null;
    return {
      json: { enabled, file, actor },
      lines: [
        enabled ? 'replication: on, every change is sent to all machines' : `replication: off, changes stay on this machine (on: {"enabled": true} in ${file}, after the migration)`,
        actor === null
          ? `actor: ${ACTOR_BUNDLE} is not in this build; use the installed @wadeck-app/project-cli`
          : `actor: declare it with: machine actor set ${ACTOR_NAME} -- "${process.execPath}" "${actor}"`,
        'allow entries: project replication manifest > project-manifest.json, then machine batch-allow <machine> --manifest project-manifest.json',
      ],
    };
  },
};

export const replicationManifestCommand: PlainCommand = {
  name: 'replication manifest',
  summary: 'Print the allow entries of the replication, for machine batch-allow (grants nothing by itself)',
  target: 'none',
  args: [],
  options: {},
  run: () => {
    const manifest = allowManifest(currentVersion());
    return { json: manifest, lines: [JSON.stringify(manifest, null, 2)] };
  },
};
