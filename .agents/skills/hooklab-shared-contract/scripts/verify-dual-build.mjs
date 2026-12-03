#!/usr/bin/env node
/**
 * Kiểm tra @hooklab/shared đã xuất đủ 3 artifact (.cjs, .mjs, .d.ts)
 * và có thể nạp đồng thời bằng require() lẫn dynamic import().
 */
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const distDir = resolve(process.cwd(), 'packages/shared/dist');
const requiredFiles = ['index.cjs', 'index.mjs', 'index.d.ts'];

for (const file of requiredFiles) {
  const fullPath = resolve(distDir, file);
  if (!existsSync(fullPath)) {
    console.error(`[FAIL] Missing dual-build artifact: ${fullPath}`);
    process.exit(1);
  }
}

const require = createRequire(import.meta.url);
const cjsMod = require(resolve(distDir, 'index.cjs'));
const esmMod = await import(`file://${resolve(distDir, 'index.mjs')}`);

if (!cjsMod.ERROR_CODES || !esmMod.ERROR_CODES) {
  console.error('[FAIL] ERROR_CODES missing in CJS or ESM export.');
  process.exit(1);
}

console.log('[OK] @hooklab/shared dual-build verified (CJS + ESM + d.ts).');
