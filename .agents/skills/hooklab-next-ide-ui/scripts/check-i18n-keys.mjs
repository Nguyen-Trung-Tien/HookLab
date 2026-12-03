#!/usr/bin/env node
/**
 * Kiểm tra tính đối xứng key giữa apps/web/messages/vi.json và en.json.
 */
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const viPath = resolve(process.cwd(), 'apps/web/messages/vi.json');
const enPath = resolve(process.cwd(), 'apps/web/messages/en.json');

if (!existsSync(viPath) || !existsSync(enPath)) {
  console.log('[SKIP] apps/web/messages/{vi,en}.json not initialized yet.');
  process.exit(0);
}

function flattenKeys(obj, prefix = '') {
  return Object.entries(obj).flatMap(([k, v]) => {
    const key = prefix ? `${prefix}.${k}` : k;
    return v && typeof v === 'object' && !Array.isArray(v) ? flattenKeys(v, key) : [key];
  });
}

const viKeys = new Set(flattenKeys(JSON.parse(readFileSync(viPath, 'utf8'))));
const enKeys = new Set(flattenKeys(JSON.parse(readFileSync(enPath, 'utf8'))));

const missingInVi = [...enKeys].filter((k) => !viKeys.has(k));
const missingInEn = [...viKeys].filter((k) => !enKeys.has(k));

if (missingInVi.length || missingInEn.length) {
  console.error('[FAIL] i18n key mismatch:', { missingInVi, missingInEn });
  process.exit(1);
}

console.log(`[OK] i18n keys matched (${enKeys.size} keys).`);
