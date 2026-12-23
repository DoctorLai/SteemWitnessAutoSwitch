import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll } from 'vitest';

// Each test file gets its own directory, which is deleted when its tests are done.
const root = mkdtempSync(path.join(tmpdir(), 'auto-switch-'));
afterAll(() => rmSync(root, { recursive: true, force: true }));

export function createTempDirectory() {
  return mkdtempSync(path.join(root, 'test-'));
}
