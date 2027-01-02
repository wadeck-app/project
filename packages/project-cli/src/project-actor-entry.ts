// Entry of the actor, bundled separately as project-actor.cjs. Run by `machine` as a child process: protocol on stdin/stdout, diagnostics
// on stderr, ends when stdin closes. `--self-check` checks the environment and exits.
import { format } from 'node:util';
import { defaultRegistryDir } from '@wadeck-app/project-sdk';
import { runActor } from './actor/runActor.js';
import { checkActor } from './actor/selfCheck.js';

const log = (line: string): void => void process.stderr.write(`[project-actor] ${line}\n`);

// stdout carries the protocol only: anything a library prints goes to stderr.
console.log = console.info = console.debug = (...args: unknown[]) => log(format(...args));

async function main(args: readonly string[]): Promise<number> {
  const registryDir = defaultRegistryDir(process.env);
  if (args.length === 1 && args[0] === '--self-check') {
    const check = checkActor(registryDir);
    process.stdout.write(`${check.lines.join('\n')}\n`);
    return check.ok ? 0 : 1;
  }
  if (args.length > 0) {
    log('error unknown arguments: run it without any (messages on stdin) or with --self-check');
    return 2;
  }
  await runActor({
    input: process.stdin,
    write: (line) =>
      new Promise<void>((resolve, reject) => {
        process.stdout.write(line, (error) => (error ? reject(error) : resolve()));
      }),
    log,
    registryDir,
  });
  return 0;
}

main(process.argv.slice(2)).then(
  (code) => process.exit(code),
  (error: unknown) => {
    log(`error ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  },
);
