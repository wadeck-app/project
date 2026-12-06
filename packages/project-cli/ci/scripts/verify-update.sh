#!/usr/bin/env bash
# Verifies, in an isolated temp environment, the real update path: the PREVIOUS published version updates itself to <version>,
# rolls back, and updates again.
#
# Usage:       CLI_NAME=<cli> bash ci/scripts/verify-update.sh <version>
# Run locally: same requirements as verify-install.sh. The previous version is taken from the registry
#              (npm view @<PKG_SCOPE>/<CLI_NAME>-cli versions --json), see previous-version.mjs. Skipped, with a log line, when there is none.
#
# Environment (CLI_NAME, PKG_SCOPE, CONFIG_DIR_NAME, CONFIG_DIR_ENV: see verify-lib.sh):
#   APP_MODULE         0 (default) or 1: the package ships an app-core module; adds the registration checks around the update.
#   APP_MODULE_ID      Module id (default CLI_NAME). Only with APP_MODULE=1.
#   UPDATER_LOG_TEXT   REQUIRED with APP_MODULE=1: text the updater of the replaced version logs when it re-registers the module
#                      (looked for in <config>/<CONFIG_DIR_NAME>/logs/*.ndjson).
#   REREGISTER_MARKER  Capability marker of the updater bundle (default reregister-on-update:v1).
#   CHECK_ROLLBACK_STATE  1: also assert the update record: update-state.json says success with previousVersion = the replaced version
#                      and survives the commands that ran after the update (a command once consumed it, which made rollback impossible),
#                      and after the rollback blocked-versions.json names the version rolled back from (else the background updater
#                      installs it again). Needs shared-cli >= 2026.12.6-054 in the CLI. Default 0.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
VERIFY_TITLE="${VERIFY_TITLE:-verify-update}"
source "$SCRIPT_DIR/verify-lib.sh"

VERSION="${1:-}"
[ -n "$VERSION" ] || fail "usage: CLI_NAME=<cli> verify-update.sh <version>"
PACKAGE="$PKG_FULL_NAME"
APP_MODULE="${APP_MODULE:-0}"
APP_MODULE_ID="${APP_MODULE_ID:-$CLI_NAME}"
MARKER="${REREGISTER_MARKER:-reregister-on-update:v1}"
case "$APP_MODULE" in 0 | 1) ;; *) fail "APP_MODULE='$APP_MODULE' is not 0 or 1" ;; esac
if [ "$APP_MODULE" = "1" ] && [ -z "${UPDATER_LOG_TEXT:-}" ]; then
  fail "APP_MODULE=1 needs UPDATER_LOG_TEXT: the text the updater logs when it re-registers the module of $CLI_NAME (check the updater source of $CLI_NAME)"
fi

isolate_env

step "(e0) find the version published before $VERSION"
VERSIONS=""
status=0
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
[ "$status" -eq 0 ] || fail "npm view $PACKAGE versions --json did not succeed after 4 attempts (check the npm token and the registry of the @$PKG_SCOPE scope)"
PREVIOUS="$(printf '%s' "$VERSIONS" | node "$SCRIPT_DIR/previous-version.mjs" "$VERSION" | tr -d '\r')"
if [ -z "$PREVIOUS" ]; then
  echo "SKIPPED: there is no version published before $VERSION, nothing to update from (first publication)"
  exit 0
fi
echo "previous version: $PREVIOUS"
echo "APP_CORE_PORT=$APP_CORE_PORT APP_CORE_CONFIG_DIR=$APP_CORE_CONFIG_DIR"

step "(e1) npm install -g $PACKAGE@$PREVIOUS"
install_global "$PACKAGE@$PREVIOUS"
first_run
ACTUAL="$(installed_version)"
assert_equals "installed version" "$PREVIOUS" "$ACTUAL"

PREVIOUS_RE_REGISTERS=0
PREVIOUS_SHIPS_APP_MODULE=0
if [ "$APP_MODULE" = "1" ]; then
  # The registration after an update is done by the updater of the version being REPLACED, not by the new one: the check below can only
  # hold for a previous version whose updater knows how (its bundle carries the capability marker). A previous version published before
  # the app-module existed has no such updater, and one without the module cannot register it: those checks are skipped, loudly.
  if grep -q "$MARKER" "$(installed_package_dir)/$CLI_NAME-updater.cjs"; then
    PREVIOUS_RE_REGISTERS=1
    echo "the updater of $PREVIOUS carries '$MARKER': the update from it is checked to re-register the app-module"
  else
    echo "the updater of $PREVIOUS has no '$MARKER': it cannot re-register the app-module after an update"
  fi
  if [ -f "$(installed_package_dir)/app-module/manifest.json" ]; then
    PREVIOUS_SHIPS_APP_MODULE=1
  fi
  echo "previous version ships the app-module: $PREVIOUS_SHIPS_APP_MODULE"
fi

step "(e2) $CLI_NAME cli update installs $VERSION"
update_to "$VERSION"

STATE_FILE="$XDG_CONFIG_HOME/$CONFIG_DIR_NAME/update-state.json"
BLOCKED_FILE="$XDG_CONFIG_HOME/$CONFIG_DIR_NAME/blocked-versions.json"
if [ "${CHECK_ROLLBACK_STATE:-0}" = "1" ]; then
  step "(e2a) the update record is written and survived the commands that ran after the update"
  # update_to ran `--version` after the update: the record must still be there.
  assert_file "the update record" "$STATE_FILE"
  # Any JSON spacing: the record is written by the updater, not by this script.
  grep -Eq '"status": *"success"' "$STATE_FILE" || fail "the update record $STATE_FILE has no status success: $(cat "$STATE_FILE")"
  grep -Eq "\"previousVersion\": *\"$PREVIOUS\"" "$STATE_FILE" || fail "the update record $STATE_FILE does not name $PREVIOUS as previousVersion: $(cat "$STATE_FILE")"
  echo "ok: the update record says success, previousVersion $PREVIOUS"
fi

if [ "$APP_MODULE" = "1" ]; then
  step "(e2b) the update did NOT register the app-module: the first registration is explicit"
  [ ! -e "$XDG_CONFIG_HOME/$CONFIG_DIR_NAME/app-module" ] || fail "the update staged the app-module although it was never registered ($XDG_CONFIG_HOME/$CONFIG_DIR_NAME/app-module)"
  [ ! -e "$APP_CORE_CONFIG_DIR/modules/$APP_MODULE_ID.json" ] || fail "the update registered the app-module with app-core although it was never registered"
  echo "ok: nothing was registered by the update"

  step "(e2c) $CLI_NAME cli register (app-core is not running: deferred)"
  run_cli cli register --json || fail "$CLI_NAME cli register exited with status $?"
  assert_contains "$CLI_NAME cli register" "\"status\": \"deferred\"" "$(last_stdout)"
  assert_file "the staged copy of the app-module" "$XDG_CONFIG_HOME/$CONFIG_DIR_NAME/app-module/$VERSION/manifest.json"
  assert_file "the pending registration for app-core" "$APP_CORE_CONFIG_DIR/modules/$APP_MODULE_ID.json"
fi

step "(e3) $CLI_NAME cli rollback puts $PREVIOUS back"
if ! run_cli cli rollback; then
  rollback_status=$?
  # A rollback refusal ("Invalid or missing previousVersion") was seen once on Windows with no way to tell who rewrote the state: show the
  # file and the log of the updater (what ran after the update) so the next occurrence is explained by the CI log alone.
  echo "--- update-state.json ($XDG_CONFIG_HOME/$CONFIG_DIR_NAME/update-state.json):"
  cat "$XDG_CONFIG_HOME/$CONFIG_DIR_NAME/update-state.json" 2>&1 || echo "(unreadable)"
  echo
  echo "--- updater log (last 40 lines):"
  cat "$XDG_CONFIG_HOME"/"$CONFIG_DIR_NAME"/logs/*.ndjson 2>&1 | tail -n 40 || echo "(no log)"
  fail "$CLI_NAME cli rollback exited with status $rollback_status"
fi
ACTUAL="$(installed_version)"
assert_equals "installed version after the rollback" "$PREVIOUS" "$ACTUAL"
if [ "${CHECK_ROLLBACK_STATE:-0}" = "1" ]; then
  assert_file "the list of blocked versions, written by the rollback" "$BLOCKED_FILE"
  assert_contains "the list of blocked versions" "$VERSION" "$(cat "$BLOCKED_FILE")"
  # The block works: the update right after the rollback does not undo it (what the background updater would do).
  step "(e3b) a rollback blocks the version it rolled back from: the next update does NOT undo it"
  run_cli cli update || fail "$CLI_NAME cli update (after the rollback) exited with status $?"
  assert_contains "$CLI_NAME cli update after the rollback" "blocked by a rollback" "$(last_stdout)$(last_stderr)"
  assert_equals "installed version after an update that must be blocked" "$PREVIOUS" "$(installed_version)"
fi
# What the user does to take that version anyway (the message of the update says it). Without it step (e4) cannot install $VERSION.
rm -f "$BLOCKED_FILE"

if [ "$APP_MODULE" = "1" ]; then
  # The module was registered before: this update must register it again. The pending registration is deleted to see it come back.
  rm -f "$APP_CORE_CONFIG_DIR/modules/$APP_MODULE_ID.json"
fi

step "(e4) $CLI_NAME cli update installs $VERSION again"
update_to "$VERSION"
if [ "$APP_MODULE" = "1" ]; then
  assert_file "the staged copy of the app-module after the second update" "$XDG_CONFIG_HOME/$CONFIG_DIR_NAME/app-module/$VERSION/manifest.json"
  if [ "$PREVIOUS_SHIPS_APP_MODULE" = "1" ] && [ "$PREVIOUS_RE_REGISTERS" = "1" ]; then
    assert_file "the pending registration for app-core, written by the update" "$APP_CORE_CONFIG_DIR/modules/$APP_MODULE_ID.json"
    assert_contains "the log file of the updater" "$UPDATER_LOG_TEXT" "$(cat "$XDG_CONFIG_HOME"/"$CONFIG_DIR_NAME"/logs/*.ndjson)"
  elif [ "$PREVIOUS_SHIPS_APP_MODULE" != "1" ]; then
    echo "SKIPPED: the pending registration written by the update: $PREVIOUS ships no app-module, so its updater cannot register one (the check applies from the next release on)"
  else
    echo "SKIPPED: the pending registration written by the update: the updater that ran is the one of $PREVIOUS, which has no '$MARKER' (the first release after that one can be checked this way)"
  fi
fi

echo
echo "verify-update: all steps passed ($PREVIOUS -> $VERSION -> $PREVIOUS -> $VERSION) on $(uname -s)"
