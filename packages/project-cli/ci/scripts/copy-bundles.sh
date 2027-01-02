#!/usr/bin/env bash
# Copies the esbuild bundles, the packaged app-module and the README into the generated dist package (no native file to copy).
# Run after generate-dist-package.sh, from the repository root:
#   bash packages/project-cli/ci/scripts/copy-bundles.sh
set -euo pipefail

BUNDLE_DIST="packages/project-cli/dist-bundle"

cp "$BUNDLE_DIST/project.cjs" packages/project-cli-dist/project.cjs
cp "$BUNDLE_DIST/project-updater.cjs" packages/project-cli-dist/project-updater.cjs
cp "$BUNDLE_DIST/project-actor.cjs" packages/project-cli-dist/project-actor.cjs
cp -r "$BUNDLE_DIST/app-module" packages/project-cli-dist/app-module
cp packages/project-cli/README.md packages/project-cli-dist/README.md
echo "project bundles copied"
