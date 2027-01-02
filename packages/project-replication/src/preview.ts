import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { deletedFilePath, registryFilePath } from '@wadeck-app/project-sdk';

/**
 * Runs a write on a copy of the registry: the same refusals and normalized values as a local write, without touching the real one. Nothing
 * is sent when it throws.
 */
export async function preview<T>(registryDir: string, write: (copyDir: string) => Promise<T>): Promise<T> {
  const copyDir = fs.mkdtempSync(path.join(os.tmpdir(), 'project-preview-'));
  try {
    for (const file of [registryFilePath, deletedFilePath]) {
      const source = file(registryDir);
      if (fs.existsSync(source)) {
        fs.copyFileSync(source, file(copyDir));
      }
    }
    return await write(copyDir);
  } finally {
    fs.rmSync(copyDir, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 });
  }
}
