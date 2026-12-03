#!/usr/bin/env node
/**
 * Quét nhanh các file Repository trong apps/api để phát hiện việc dùng .offset(
 * trên bảng captured_requests (vi phạm quy tắc Cursor-based Pagination).
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const apiSrc = resolve(process.cwd(), 'apps/api/src');

function walk(dir) {
  let files = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) files = files.concat(walk(full));
    else if (full.endsWith('.repository.ts')) files.push(full);
  }
  return files;
}

try {
  const repoFiles = walk(apiSrc);
  let hasViolation = false;
  for (const file of repoFiles) {
    const content = readFileSync(file, 'utf8');
    if (content.includes('.offset(')) {
      console.error(`[FAIL] Forbidden .offset() found in ${file}. Use cursor pagination instead.`);
      hasViolation = true;
    }
  }
  if (hasViolation) process.exit(1);
  console.log(`[OK] Checked ${repoFiles.length} repository files. No OFFSET pagination found.`);
} catch {
  console.log('[SKIP] apps/api/src not initialized yet.');
}
