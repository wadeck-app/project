# notices

What the CLI tells the person at the terminal and keeps in its log, besides the answer of the command.

- `lockNotice.ts`: lock options of every registry mutation: a held lock is announced on stderr instead of waiting silently.
- `updateNotice.ts`: what to tell about the background update run that happened since the last command.
- `noticeGlue.ts`: reads the update state and decides whether a run is interrupted, applying or done.
- `pidAlive.ts`: whether a process with a given pid exists.
- `invocationLog.ts`: the one-line-per-invocation log (`logs/YYYY-MM-DD.ndjson`) shared with the updater.

Tests sit next to the file they cover.
