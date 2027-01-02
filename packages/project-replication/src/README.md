# project-replication src

The sending side of the registry replication; the receiving side is `project-cli/src/actor/`. Private package, bundled into the CLI and the app module.

- `writes.ts`: the write functions of `project-sdk`, same signatures. Every writer of the product uses these, never the SDK ones.
- `preview.ts`: runs a write on a copy of the registry, for the local refusals before sending.
- `send.ts`: sends the message and judges the answer; the only file using the `machine` client.
- `manifest.ts`: the allow entries `machine batch-allow` asks the owner to sign.
- `publish.ts`: sends a project that only one machine has, once after the migration.
- `index.ts`: public exports.
