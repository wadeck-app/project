#!/usr/bin/env bash
# Verifies, in an isolated temp environment, that a published version of @<PKG_SCOPE>/<CLI_NAME>-cli installs and works.
#
# Usage:       CLI_NAME=<cli> bash ci/scripts/verify-install.sh <version>
# Run locally: needs bash (git-bash on Windows), node >= 24, npm configured for the registry with a token that can read packages.
#              Nothing outside a temp folder is touched: the global npm prefix, the config folder and the home are redirected.
#
# Environment (CLI_NAME, PKG_SCOPE, CONFIG_DIR_NAME, CONFIG_DIR_ENV: see verify-lib.sh):
#   FUNCTIONAL_STEPS_FILE   Optional bash file SOURCED after the self-check, for the CLI's own smoke test (verify-lib.sh helpers and
#                           $VERSION are available; use `fail`, `assert_*`, `run_cli`). Without it that step is not run, and says so.
#   APP_MODULE              0 (default) or 1: the package ships an app-core module (app-module/manifest.json): check the manifest, the
#                           deferred `cli register`, `cli unregister`.
#   APP_MODULE_ID           Module id in the manifest (default CLI_NAME). Only with APP_MODULE=1.
#   APP_MODULE_UNREGISTER_REMOVES_STAGED  1: `cli unregister` must also remove the staged copy (default 0: only the registration).
#   CHECK_MISSING_APP_CORE  1: `cli register` without any app-core config folder must be `skipped` and create nothing (default 0).
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$SCRIPT_DIR/verify-lib.sh"

VERSION="${1:-}"
[ -n "$VERSION" ] || fail "usage: CLI_NAME=<cli> verify-install.sh <version>"

APP_MODULE="${APP_MODULE:-0}"
APP_MODULE_ID="${APP_MODULE_ID:-$CLI_NAME}"
case "$APP_MODULE" in 0 | 1) ;; *) fail "APP_MODULE='$APP_MODULE' is not 0 or 1" ;; esac
if [ -n "${FUNCTIONAL_STEPS_FILE:-}" ] && [ ! -f "$FUNCTIONAL_STEPS_FILE" ]; then
  fail "FUNCTIONAL_STEPS_FILE='$FUNCTIONAL_STEPS_FILE' does not exist: give the path of the bash file holding the functional steps of $CLI_NAME"
fi

isolate_env

step "(a) npm install -g $PKG_FULL_NAME@$VERSION"
install_global "$PKG_FULL_NAME@$VERSION"
assert_no_platform_package_installed
first_run

step "(b) $CLI_NAME --version prints exactly the version"
ACTUAL="$(installed_version)"
assert_equals "$CLI_NAME --version" "$VERSION" "$ACTUAL"

step "(c) $CLI_NAME cli self-check exits 0"
run_cli cli self-check || fail "$CLI_NAME cli self-check exited with status $?"
echo "ok: self-check passed"

step "(d) functional smoke test"
if [ -n "${FUNCTIONAL_STEPS_FILE:-}" ]; then
  # shellcheck source=/dev/null
  source "$FUNCTIONAL_STEPS_FILE"
else
  echo "SKIPPED: FUNCTIONAL_STEPS_FILE is not set, no functional steps for $CLI_NAME"
fi

if [ "$APP_MODULE" = "1" ]; then
  step "(e) the package ships the app-module and '$CLI_NAME cli register' defers it when app-core is not running"
  PACKAGE_DIR="$(installed_package_dir)"
  MANIFEST="$PACKAGE_DIR/app-module/manifest.json"
  assert_file "the packaged manifest of the app-module" "$MANIFEST"
  assert_contains "the packaged manifest of the app-module" "\"id\": \"$APP_MODULE_ID\"" "$(cat "$MANIFEST")"
  assert_contains "the packaged manifest of the app-module" "\"version\": \"$VERSION\"" "$(cat "$MANIFEST")"
  # isolate_env already pointed APP_CORE_PORT at a port where nothing listens and APP_CORE_CONFIG_DIR at a temp folder.
  echo "APP_CORE_PORT=$APP_CORE_PORT APP_CORE_CONFIG_DIR=$APP_CORE_CONFIG_DIR"
  run_cli cli register --json || fail "$CLI_NAME cli register exited with status $? (it must defer when app-core is not running)"
  assert_contains "$CLI_NAME cli register" "\"status\": \"deferred\"" "$(last_stdout)"
  # The copy app-core will load at its next start lives in the config folder: it must survive an update or removal of the npm folder.
  assert_file "the staged copy of the app-module" "$XDG_CONFIG_HOME/$CONFIG_DIR_NAME/app-module/$VERSION/manifest.json"
  assert_file "the pending registration for app-core" "$APP_CORE_CONFIG_DIR/modules/$APP_MODULE_ID.json"
  run_cli cli unregister --json || fail "$CLI_NAME cli unregister exited with status $?"
  [ ! -e "$APP_CORE_CONFIG_DIR/modules/$APP_MODULE_ID.json" ] || fail "$CLI_NAME cli unregister left the pending registration $APP_CORE_CONFIG_DIR/modules/$APP_MODULE_ID.json"
  if [ "${APP_MODULE_UNREGISTER_REMOVES_STAGED:-0}" = "1" ]; then
    [ ! -e "$XDG_CONFIG_HOME/$CONFIG_DIR_NAME/app-module" ] || fail "$CLI_NAME cli unregister left the staged copy $XDG_CONFIG_HOME/$CONFIG_DIR_NAME/app-module"
  fi
  echo "ok: the pending registration was removed"

  if [ "${CHECK_MISSING_APP_CORE:-0}" = "1" ]; then
    step "(f) with no app-core config folder at all (app-core not installed), cli register is skipped: exit 0, nothing written there"
    MISSING_APP_CORE_DIR="$VERIFY_ROOT/no-app-core-installed"
    APP_CORE_CONFIG_DIR="$MISSING_APP_CORE_DIR" run_cli cli register --json || fail "$CLI_NAME cli register exited with status $? (it must be skipped when app-core is not installed)"
    assert_contains "$CLI_NAME cli register" "\"status\": \"skipped\"" "$(last_stdout)"
    [ ! -e "$MISSING_APP_CORE_DIR" ] || fail "$CLI_NAME cli register created $MISSING_APP_CORE_DIR: a machine without app-core must get no app-core folder"
    APP_CORE_CONFIG_DIR="$MISSING_APP_CORE_DIR" run_cli cli unregister --json || fail "$CLI_NAME cli unregister exited with status $?"
    echo "ok: nothing was written for a missing app-core"
  fi
fi

echo
echo "verify-install: all steps passed for $VERSION on $(uname -s)"
