# cli-core

The command framework every command of the CLI is built on: parsing, dispatch, help, errors and output.

- `run.ts`: entry of one invocation (`--version`, `--help`, groups, mistakes), returns the exit code.
- `dispatch.ts`: finds the command for argv and runs it.
- `command.ts`: the `Command` and `Io` contracts (what a command receives and produces: `--json` value and human lines).
- `args.ts`: argument parser and typed access to the options.
- `options.ts`: the options a command accepts (own, `--project`, `--json`, `--help`).
- `target.ts`: which project a command acts on (reference, folder or error).
- `help.ts`: help text of commands and groups.
- `hints.ts`: command-line advice attached to an SDK error.
- `errors.ts`: CLI errors (`UsageError` and friends) and their exit codes.
- `format.ts`: shared formatting of paths, folders and tables shown to people.

Tests sit next to the file they cover.
