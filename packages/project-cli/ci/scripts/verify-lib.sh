#!/usr/bin/env bash
# Shared helpers of verify-install.sh and verify-update.sh. Sourced, never run.
#
# Environment (set by the caller before sourcing):
#   CLI_NAME         REQUIRED. The installed command and the package base name: package @<PKG_SCOPE>/<CLI_NAME>-cli, bin <CLI_NAME>,
#                    updater bundle <CLI_NAME>-updater.cjs.
#   PKG_SCOPE        npm scope without '@' (default wadeck-app).
#   CONFIG_DIR_NAME  Folder of the CLI under XDG_CONFIG_HOME (default CLI_NAME).
#   CONFIG_DIR_ENV   Optional. Name of an environment variable the CLI honours before XDG_CONFIG_HOME (e.g. AGENT_MANAGER_CONFIG_DIR):
#                    it is pinned to the isolated folder, whatever the caller exported.
#   VERIFY_TITLE     Title of the GitHub error annotation (default verify-install).
# Run locally: needs bash (git-bash on Windows), node >= 24, npm configured for the registry with a token that can read packages.

if [ -z "${CLI_NAME:-}" ]; then
  echo "FAIL: CLI_NAME is not set. Set it to the CLI base name before sourcing verify-lib.sh, e.g. CLI_NAME=project." >&2
  exit 1
fi
PKG_SCOPE="${PKG_SCOPE:-wadeck-app}"
CONFIG_DIR_NAME="${CONFIG_DIR_NAME:-$CLI_NAME}"
VERIFY_TITLE="${VERIFY_TITLE:-verify-install}"
PKG_FULL_NAME="@${PKG_SCOPE}/${CLI_NAME}-cli"

# --- output ---------------------------------------------------------------------------------------------------------

step() {
  echo
  echo "==> $*"
}

# A collapsible block in the GitHub log; plain separators elsewhere.
group_start() {
  if [ -n "${GITHUB_ACTIONS:-}" ]; then
    echo "::group::$*"
  else
    echo "--- $*"
  fi
}

group_end() {
  if [ -n "${GITHUB_ACTIONS:-}" ]; then
    echo "::endgroup::"
  fi
  return 0
}

# Where the output of the last `run_cli` (or npm install) is kept, for the checks and for the diagnosis of a failure.
last_stdout_file() { echo "${VERIFY_ROOT:-.}/last-stdout.txt"; }
last_stderr_file() { echo "${VERIFY_ROOT:-.}/last-stderr.txt"; }
last_stdout() { cat "$(last_stdout_file)" 2> /dev/null || true; }
last_stderr() { cat "$(last_stderr_file)" 2> /dev/null || true; }

# The last non-empty line of the stdout of the last command, without carriage returns.
last_line() {
  { tr -d '\r' < "$(last_stdout_file)" 2> /dev/null | grep -v '^[[:space:]]*$' | tail -n 1; } || true
}

# One GitHub annotation (readable through the check-runs API without access to the job log): the message and the last lines of the
# output of the failing command, newlines and percent signs encoded as workflow commands require, about 1500 characters at most.
annotate_error() {
  local text="$1" tail_out tail_err
  tail_out="$(tail -n 15 "$(last_stdout_file)" 2> /dev/null | tr -d '\r' || true)"
  tail_err="$(tail -n 15 "$(last_stderr_file)" 2> /dev/null | tr -d '\r' || true)"
  if [ -n "$tail_out" ]; then
    text="$text"$'\n'"--- last stdout:"$'\n'"$tail_out"
  fi
  if [ -n "$tail_err" ]; then
    text="$text"$'\n'"--- last stderr:"$'\n'"$tail_err"
  fi
  text="${text:0:1500}"
  text="${text//'%'/%25}"
  text="${text//$'\r'/%0D}"
  text="${text//$'\n'/%0A}"
  echo "::error title=${VERIFY_TITLE}::$text"
}

fail() {
  local message="FAIL: $*"
  echo "$message" >&2
  if [ -n "${GITHUB_ACTIONS:-}" ]; then
    annotate_error "$message"
  fi
  exit 1
}

# The CLI is ONE plain-JavaScript package (a company MDM flags an unsigned executable): no platform package may come with the install
# and no native file (.exe or ELF / Mach-O / PE magic bytes) may sit in the installed package.
assert_no_platform_package_installed() {
  local listed pkg_dir f magic
  listed="$(npm ls -g --all --parseable 2> /dev/null | grep -c -E "${CLI_NAME}-cli-(win32|darwin|linux)-" || true)"
  [ "$listed" -eq 0 ] || fail "$listed platform package(s) (${PKG_FULL_NAME}-<os>-<cpu>) were installed with the CLI: the published main package must not declare optionalDependencies"
  pkg_dir="$(installed_package_dir)"
  [ -d "$pkg_dir" ] || fail "the installed package folder $pkg_dir does not exist: npm install -g ${PKG_FULL_NAME} did not put the package where 'npm root -g' says"
  while IFS= read -r -d '' f; do
    magic="$(head -c 4 "$f" | od -An -tx1 | tr -d ' \n')"
    case "$magic" in
      4d5a??00 | 7f454c46 | feedface | feedfacf | cefaedfe | cffaedfe | cafebabe | bebafeca) fail "native file in the installed package (magic $magic): $f" ;;
    esac
  done < <(find "$pkg_dir" -type f -not -path '*/node_modules/*' -print0)
  echo "ok: no platform package and no native file in the installed package"
}

assert_equals() {
  local what="$1" expected="$2" actual="$3"
  if [ "$expected" != "$actual" ]; then
    fail "$what: expected '$expected', got '$actual'"
  fi
  echo "ok: $what is '$actual'"
}

assert_contains() {
  local what="$1" needle="$2" text="$3"
  case "$text" in
    *"$needle"*) echo "ok: $what contains '$needle'" ;;
    *) fail "$what: expected it to contain '$needle', got: $text" ;;
  esac
}

# --- isolated environment -------------------------------------------------------------------------------------------

# A path the native node.exe understands too: C:/Users/... on Windows (git-bash), unchanged elsewhere.
native_path() {
  if command -v cygpath > /dev/null 2>&1; then
    cygpath -m "$1"
  else
    echo "$1"
  fi
}

# Everything the tests do happens in a temp folder: the global npm prefix, the config folder, the home. The automatic update is
# switched off so that a background update never races with the steps (`<cli> cli update` still works: it forces).
isolate_env() {
  # npm authentication must survive the redirection of HOME: setup-node sets NPM_CONFIG_USERCONFIG; for a local run, npm is asked where its
  # user config is before HOME moves. Nothing here reads or copies that file.
  if [ -z "${NPM_CONFIG_USERCONFIG:-}" ]; then
    local userconfig
    userconfig="$(npm config get userconfig 2> /dev/null || true)"
    if [ -n "$userconfig" ]; then
      export NPM_CONFIG_USERCONFIG="$userconfig"
    fi
  fi
  local root="${VERIFY_ROOT:-$(mktemp -d)}"
  mkdir -p "$root"
  root="$(native_path "$root")"
  export VERIFY_ROOT="$root"
  export npm_config_prefix="$root/npm-prefix"
  export XDG_CONFIG_HOME="$root/xdg"
  export HOME="$root/home"
  export USERPROFILE="$root/home"
  # app-core's own config folder: a temp folder of the root, never the real ~/.config/app-core (the real app-core and its registry of
  # modules must not be reachable from any step). `<cli> cli register` leaves its pending registration there when app-core is not running.
  export APP_CORE_CONFIG_DIR="$root/app-core"
  mkdir -p "$npm_config_prefix" "$XDG_CONFIG_HOME/$CONFIG_DIR_NAME" "$HOME" "$APP_CORE_CONFIG_DIR"
  echo "autoUpdate: false" > "$XDG_CONFIG_HOME/$CONFIG_DIR_NAME/config.yml"
  if [ -n "${CONFIG_DIR_ENV:-}" ]; then
    export "$CONFIG_DIR_ENV=$XDG_CONFIG_HOME/$CONFIG_DIR_NAME"
  fi
  # The global bin folder: the prefix itself on Windows, <prefix>/bin elsewhere. In git-bash PATH is a list of POSIX paths separated by
  # colons: a C:/ entry would be cut at its colon.
  local bin_dir
  case "$(uname -s)" in
    MINGW* | MSYS* | CYGWIN*) bin_dir="$(cygpath -u "$npm_config_prefix")" ;;
    *) bin_dir="$npm_config_prefix/bin" ;;
  esac
  export PATH="$bin_dir:$PATH"
  # Nothing listens on this port: a run of the CLI can never reach the app-core of the user (port 4850 or the one it wrote).
  pick_free_port
  echo "isolated environment in $root"
}

# --- running the CLI ------------------------------------------------------------------------------------------------

# Runs the installed CLI (the bin shim of the global install, which runs node on the bundle) with its stdout and stderr kept apart in
# files (never mixed in a value to compare), shows both in the log, and returns its status.
run_cli() {
  local status=0
  mkdir -p "${VERIFY_ROOT:-.}"
  command "$CLI_NAME" "$@" > "$(last_stdout_file)" 2> "$(last_stderr_file)" || status=$?
  {
    echo "--- $CLI_NAME $* (exit $status)"
    cat "$(last_stdout_file)"
    if [ -s "$(last_stderr_file)" ]; then
      echo "--- stderr:"
      cat "$(last_stderr_file)"
    fi
  } >&2
  return $status
}

# The very first run of the bin shim, under its own label (an installed version that cannot even start is reported here, not by a later check).
first_run() {
  step "first run: the shim starts node on the bundle"
  local status=0
  run_cli --version || status=$?
  if [ "$status" -ne 0 ]; then
    fail "the first run of $CLI_NAME exited with status $status"
  fi
}

# The installed version: the last non-empty line of the stdout of `<cli> --version`.
installed_version() {
  local status=0
  run_cli --version || status=$?
  if [ "$status" -ne 0 ]; then
    fail "$CLI_NAME --version exited with status $status"
  fi
  last_line
}

# `<cli> cli update` until the installed version is the wanted one: right after a publish the registry may still serve the previous dist-tag.
update_to() {
  local want="$1" attempt status got=""
  for attempt in 1 2 3 4 5 6; do
    status=0
    run_cli cli update || status=$?
    if [ "$status" -ne 0 ]; then
      fail "$CLI_NAME cli update exited with status $status"
    fi
    got="$(installed_version)"
    if [ "$got" = "$want" ]; then
      echo "ok: installed version is '$got' (update attempt $attempt)"
      return 0
    fi
    echo "installed '$got', wanted '$want' (the registry may still serve the previous dist-tag), retrying in 15 s ($attempt of 6)"
    sleep 15
  done
  fail "after 6 attempts the installed version is '$got', expected '$want'"
}

# `npm install -g` of a version that was just published may fail for a few seconds (the registry has not indexed it yet).
install_global() {
  local spec="$1" attempt status
  mkdir -p "${VERIFY_ROOT:-.}"
  group_start "npm install -g $spec"
  for attempt in 1 2 3 4 5 6; do
    status=0
    npm install -g "$spec" > "$(last_stdout_file)" 2> "$(last_stderr_file)" || status=$?
    cat "$(last_stdout_file)"
    cat "$(last_stderr_file)" >&2
    if [ "$status" -eq 0 ]; then
      group_end
      return 0
    fi
    echo "npm install -g $spec failed (attempt $attempt of 6), retrying in 10 s"
    sleep 10
  done
  group_end
  fail "npm install -g $spec did not succeed after 6 attempts"
}

# --- the app-module -------------------------------------------------------------------------------------------------

VERIFY_LIB_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# The folder npm installed the package in.
installed_package_dir() {
  echo "$(npm root -g)/${PKG_FULL_NAME}"
}

assert_file() {
  local what="$1" file="$2"
  [ -f "$file" ] || fail "$what: the file $file does not exist"
  echo "ok: $what exists ($file)"
}

# A port where nothing listens, exported as APP_CORE_PORT: app-core is certainly "not running" for the next command.
pick_free_port() {
  local port
  port="$(node "$VERIFY_LIB_DIR/free-port.mjs")" || fail "cannot find a free port: $VERIFY_LIB_DIR/free-port.mjs failed (see its message above); check that node is on the PATH"
  export APP_CORE_PORT="$port"
  echo "app-core is not running: APP_CORE_PORT=$port (nothing listens there)"
}
