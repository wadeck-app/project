# Functional smoke test of the project CLI, SOURCED by the shared verify-install.sh (FUNCTIONAL_STEPS_FILE): the helpers of verify-lib.sh and $VERSION are available.
ALPHA="$(native_path "$VERIFY_ROOT")/work/alpha"
BETA="$(native_path "$VERIFY_ROOT")/work/beta"
mkdir -p "$ALPHA" "$BETA"

(cd "$ALPHA" && run_cli add --name alpha --label state::temp) || fail "project add exited with status $?"
run_cli list --label '*::temp' || fail "project list --label exited with status $?"
assert_contains "project list --label '*::temp'" "alpha" "$(last_stdout)"

(cd "$ALPHA" && run_cli resolve) || fail "project resolve in the registered folder exited with status $?"
assert_contains "project resolve in the registered folder" "project: alpha" "$(last_stdout)"

if (cd "$BETA" && run_cli resolve); then
  fail "project resolve in an unregistered folder should fail"
fi
assert_contains "project resolve in an unregistered folder" "no project in scope" "$(last_stderr)"
assert_contains "project resolve in an unregistered folder" "hint:" "$(last_stderr)"
