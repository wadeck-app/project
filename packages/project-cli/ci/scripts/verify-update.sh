#!/usr/bin/env bash
# Verifies, in an isolated temp environment, the real update path: the PREVIOUS published version updates itself to <version>,
# rolls back, and updates again.
#
# Usage:       bash packages/project-cli/ci/scripts/verify-update.sh <version>
# Run locally: same requirements as verify-install.sh. The previous version is taken from the registry
#              (npm view @wadeck-app/project-cli versions --json), see previous-version.mjs. Skipped, with a log line, when there is none.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$SCRIPT_DIR/verify-lib.sh"

VERSION="${1:-}"
[ -n "$VERSION" ] || fail "usage: verify-update.sh <version>"
PACKAGE="@wadeck-app/project-cli"

isolate_env

step "(e0) find the version published before $VERSION"
VERSIONS=""
for attempt in 1 2 3 4; do
  status=0
  VERSIONS="$(npm view "$PACKAGE" versions --json 2> "$(last_stderr_file)")" || status=$?
  if [ "$status" -eq 0 ]; then
    break
  fi
  echo "npm view $PACKAGE versions failed (attempt $attempt of 4), retrying in 10 s"
  cat "$(last_stderr_file)" >&2
  sleep 10
done
[ "$status" -eq 0 ] || fail "npm view $PACKAGE versions --json did not succeed after 4 attempts"
PREVIOUS="$(printf '%s' "$VERSIONS" | node "$SCRIPT_DIR/previous-version.mjs" "$VERSION" | tr -d '\r')"
if [ -z "$PREVIOUS" ]; then
  echo "SKIPPED: there is no version published before $VERSION, nothing to update from (first publication)"
  exit 0
fi
echo "previous version: $PREVIOUS"

step "(e1) npm install -g $PACKAGE@$PREVIOUS"
install_global "$PACKAGE@$PREVIOUS"
first_run
ACTUAL="$(installed_version)"
assert_equals "installed version" "$PREVIOUS" "$ACTUAL"

# The registration after an update is done by the updater of the version being REPLACED, not by the new one: the check below can only
# hold for a previous version whose updater knows how (its bundle carries the capability marker, see UPDATER_CAPABILITIES).
MARKER="reregister-on-update:v1"
if grep -q "$MARKER" "$(installed_package_dir)/project-updater.cjs"; then
  PREVIOUS_RE_REGISTERS=1
  echo "the updater of $PREVIOUS carries '$MARKER': the update from it is checked to re-register the app-module"
else
  PREVIOUS_RE_REGISTERS=0
  echo "the updater of $PREVIOUS has no '$MARKER': it cannot re-register the app-module after an update"
fi

# The registration after an update is done by the updater of the version being REPLACED. A previous version that ships no app-module
# has an updater that cannot register one: the check below only applies when the previous version carries it (it is skipped, loudly, otherwise).
PREVIOUS_SHIPS_APP_MODULE=0
if [ -f "$(npm root -g)/@wadeck-app/project-cli/app-module/manifest.json" ]; then
  PREVIOUS_SHIPS_APP_MODULE=1
fi
echo "previous version ships the app-module: $PREVIOUS_SHIPS_APP_MODULE"

# app-core is not running here: a registration is left for its next start (deferred), it neither fails nor is skipped silently.
pick_free_port

step "(e2) project cli update installs $VERSION"
update_to "$VERSION"

step "(e2b) the update did NOT register the app-module: the first registration is explicit"
[ ! -e "$XDG_CONFIG_HOME/project/app-module" ] || fail "the update staged the app-module although it was never registered ($XDG_CONFIG_HOME/project/app-module)"
[ ! -e "$APP_CORE_CONFIG_DIR/modules/project.json" ] || fail "the update registered the app-module with app-core although it was never registered"
echo "ok: nothing was registered by the update"

step "(e2c) project cli register (app-core is not running: deferred)"
run_project cli register --json || fail "project cli register exited with status $?"
assert_contains "project cli register" "\"status\": \"deferred\"" "$(last_stdout)"
assert_file "the staged copy of the app-module" "$XDG_CONFIG_HOME/project/app-module/$VERSION/manifest.json"
assert_file "the pending registration for app-core" "$APP_CORE_CONFIG_DIR/modules/project.json"

step "(e3) project cli rollback puts $PREVIOUS back"
run_project cli rollback || fail "project cli rollback exited with status $?"
ACTUAL="$(installed_version)"
assert_equals "installed version after the rollback" "$PREVIOUS" "$ACTUAL"

step "(e3b) a rollback blocks the version it rolled back from: the next update does NOT undo it"
run_project cli update || fail "project cli update (after the rollback) exited with status $?"
assert_contains "project cli update after the rollback" "blocked by a rollback" "$(last_stdout)$(last_stderr)"
ACTUAL="$(installed_version)"
assert_equals "installed version after an update that must be blocked" "$PREVIOUS" "$ACTUAL"
BLOCKED_FILE="$XDG_CONFIG_HOME/project/blocked-versions.json"
assert_file "the blocked versions written by the rollback" "$BLOCKED_FILE"

# What the user does to take that version anyway (the message of the update says it): remove the block. Without it the next step could not install $VERSION.
rm -f "$BLOCKED_FILE"

# The module was registered before: this update must register it again. The pending registration is removed to see it come back.
rm -f "$APP_CORE_CONFIG_DIR/modules/project.json"

step "(e4) project cli update installs $VERSION again, and registers the app-module again (it was registered)"
update_to "$VERSION"
assert_file "the staged copy of the app-module after the second update" "$XDG_CONFIG_HOME/project/app-module/$VERSION/manifest.json"
if [ "$PREVIOUS_SHIPS_APP_MODULE" = "1" ] && [ "$PREVIOUS_RE_REGISTERS" = "1" ]; then
  assert_file "the pending registration for app-core, written by the update" "$APP_CORE_CONFIG_DIR/modules/project.json"
  assert_contains "the log file of the updater" "re-registering the project pages" "$(cat "$XDG_CONFIG_HOME"/project/logs/*.ndjson)"
elif [ "$PREVIOUS_SHIPS_APP_MODULE" != "1" ]; then
  echo "SKIPPED: the pending registration written by the update: $PREVIOUS ships no app-module, so its updater cannot register one (the check applies from the next release on)"
else
  echo "SKIPPED: the pending registration written by the update: the updater that ran is the one of $PREVIOUS, which has no '$MARKER' (it is the first release after that one that can be checked this way)"
fi

echo
echo "verify-update: all steps passed ($PREVIOUS -> $VERSION -> $PREVIOUS -> $VERSION) on $(uname -s)"
