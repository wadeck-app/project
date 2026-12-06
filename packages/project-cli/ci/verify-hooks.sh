# Hooks of the shared post-publish checks (shared-cli ci/verify, contract: its README.md) for the project CLI: its functional smoke test and
# the app-core module checks (packaged, first registration explicit, re-registered by an update). SOURCED by lib.sh: VERSION, PREVIOUS,
# VERIFY_CONFIG_DIR and the helpers (run_cli, assert_*, fail, free_port) are available.
# Run locally: see publish.yml (verify-install / verify-update) for the variables.

MODULE_ID=project
MARKER=reregister-on-update:v1
UPDATER_LOG_TEXT="re-registering the project pages"

# app-core must not be reachable: a temp config folder (the pending registration lands there) and a port where nothing listens
verify_hook_isolate() {
  export APP_CORE_CONFIG_DIR="$VERIFY_ROOT/app-core"
  mkdir -p "$APP_CORE_CONFIG_DIR"
  export APP_CORE_PORT
  APP_CORE_PORT="$(free_port)"
  echo "app-core is not running: APP_CORE_PORT=$APP_CORE_PORT APP_CORE_CONFIG_DIR=$APP_CORE_CONFIG_DIR"
}

verify_hook_install() {
  step "(d) functional smoke test"
  local alpha beta
  alpha="$(native_path "$VERIFY_ROOT")/work/alpha"
  beta="$(native_path "$VERIFY_ROOT")/work/beta"
  mkdir -p "$alpha" "$beta"

  (cd "$alpha" && run_cli add --name alpha --label state::temp) || fail "project add exited with status $?"
  run_cli list --label '*::temp' || fail "project list --label exited with status $?"
  assert_contains "project list --label '*::temp'" "alpha" "$(last_stdout)"

  (cd "$alpha" && run_cli resolve) || fail "project resolve in the registered folder exited with status $?"
  assert_contains "project resolve in the registered folder" "project: alpha" "$(last_stdout)"

  if (cd "$beta" && run_cli resolve); then
    fail "project resolve in an unregistered folder should fail"
  fi
  assert_contains "project resolve in an unregistered folder" "no project in scope" "$(cat "$(last_stderr_file)")"
  assert_contains "project resolve in an unregistered folder" "hint:" "$(cat "$(last_stderr_file)")"

  step "(e) the package ships the app-module and 'project cli register' defers it when app-core is not running"
  local manifest
  manifest="$(installed_package_dir)/app-module/manifest.json"
  assert_file "the packaged manifest of the app-module" "$manifest"
  assert_contains "the packaged manifest of the app-module" "\"id\": \"$MODULE_ID\"" "$(cat "$manifest")"
  assert_contains "the packaged manifest of the app-module" "\"version\": \"$VERSION\"" "$(cat "$manifest")"
  run_cli cli register --json || fail "project cli register exited with status $? (it must defer when app-core is not running)"
  assert_contains "project cli register" "\"status\": \"deferred\"" "$(last_stdout)"
  # The copy app-core loads at its next start lives in the config folder: it must survive an update or removal of the npm folder
  assert_file "the staged copy of the app-module" "$VERIFY_CONFIG_DIR/app-module/$VERSION/manifest.json"
  assert_file "the pending registration for app-core" "$APP_CORE_CONFIG_DIR/modules/$MODULE_ID.json"
  run_cli cli unregister --json || fail "project cli unregister exited with status $?"
  [ ! -e "$APP_CORE_CONFIG_DIR/modules/$MODULE_ID.json" ] || fail "project cli unregister left the pending registration $APP_CORE_CONFIG_DIR/modules/$MODULE_ID.json"
  echo "ok: the pending registration was removed"
}

# The registration after an update is done by the updater of the version being REPLACED, not by the new one: the check after the second
# update only holds for a previous version whose updater carries the capability marker and that ships the module.
verify_hook_after_previous_install() {
  PREVIOUS_RE_REGISTERS=0
  PREVIOUS_SHIPS_APP_MODULE=0
  if grep -q "$MARKER" "$(installed_package_dir)/project-updater.cjs"; then
    PREVIOUS_RE_REGISTERS=1
    echo "the updater of $PREVIOUS carries '$MARKER': the update from it is checked to re-register the app-module"
  else
    echo "the updater of $PREVIOUS has no '$MARKER': it cannot re-register the app-module after an update"
  fi
  if [ -f "$(installed_package_dir)/app-module/manifest.json" ]; then
    PREVIOUS_SHIPS_APP_MODULE=1
  fi
  echo "previous version ships the app-module: $PREVIOUS_SHIPS_APP_MODULE"
}

verify_hook_after_update() {
  step "(3b) the update did NOT register the app-module: the first registration is explicit"
  [ ! -e "$VERIFY_CONFIG_DIR/app-module" ] || fail "the update staged the app-module although it was never registered ($VERIFY_CONFIG_DIR/app-module)"
  [ ! -e "$APP_CORE_CONFIG_DIR/modules/$MODULE_ID.json" ] || fail "the update registered the app-module with app-core although it was never registered"
  echo "ok: nothing was registered by the update"

  step "(3c) project cli register (app-core is not running: deferred)"
  run_cli cli register --json || fail "project cli register exited with status $?"
  assert_contains "project cli register" "\"status\": \"deferred\"" "$(last_stdout)"
  assert_file "the staged copy of the app-module" "$VERIFY_CONFIG_DIR/app-module/$VERSION/manifest.json"
  assert_file "the pending registration for app-core" "$APP_CORE_CONFIG_DIR/modules/$MODULE_ID.json"
}

verify_hook_after_rollback() {
  # The module was registered before: the second update must register it again, the pending registration is deleted to see it come back
  rm -f "$APP_CORE_CONFIG_DIR/modules/$MODULE_ID.json"
}

verify_hook_after_second_update() {
  assert_file "the staged copy of the app-module after the second update" "$VERIFY_CONFIG_DIR/app-module/$VERSION/manifest.json"
  if [ "$PREVIOUS_SHIPS_APP_MODULE" = "1" ] && [ "$PREVIOUS_RE_REGISTERS" = "1" ]; then
    assert_file "the pending registration for app-core, written by the update" "$APP_CORE_CONFIG_DIR/modules/$MODULE_ID.json"
    assert_contains "the log file of the updater" "$UPDATER_LOG_TEXT" "$(cat "$VERIFY_CONFIG_DIR"/logs/*.ndjson)"
  elif [ "$PREVIOUS_SHIPS_APP_MODULE" != "1" ]; then
    echo "SKIPPED: the pending registration written by the update: $PREVIOUS ships no app-module, so its updater cannot register one"
  else
    echo "SKIPPED: the pending registration written by the update: the updater that ran is the one of $PREVIOUS, which has no '$MARKER'"
  fi
}
