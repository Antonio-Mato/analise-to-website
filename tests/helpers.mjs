// Shared by the tests. Builds and servers run on a throwaway copy, so a test can never
// change the real project.
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export function copyProject() {
  const target = mkdtempSync(join(tmpdir(), 'analiseto-test-'));
  cpSync(ROOT, target, {
    recursive: true,
    filter: source => !/^(\.git|\.wrangler|dist|node_modules)([\\/]|$)/.test(relative(ROOT, source))
  });
  return target;
}

export const removeCopy = target => rmSync(target, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
