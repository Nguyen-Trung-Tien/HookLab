#!/usr/bin/env node
/**
 * Kiểm tra nhanh logic chặn IP nội bộ của SSRF Guard (unit smoke test độc lập).
 */
import net from 'node:net';

function isBlockedIpv4(ip) {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return true;
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  return false;
}

const testCases = [
  { ip: '127.0.0.1', expectedBlocked: true },
  { ip: '169.254.169.254', expectedBlocked: true },
  { ip: '10.0.1.5', expectedBlocked: true },
  { ip: '172.16.0.1', expectedBlocked: true },
  { ip: '192.168.1.1', expectedBlocked: true },
  { ip: '8.8.8.8', expectedBlocked: false },
];

for (const tc of testCases) {
  const actual = net.isIPv4(tc.ip) ? isBlockedIpv4(tc.ip) : true;
  if (actual !== tc.expectedBlocked) {
    console.error(`[FAIL] IP ${tc.ip}: expected=${tc.expectedBlocked}, got=${actual}`);
    process.exit(1);
  }
}

console.log('[OK] SSRF IPv4 blocklist smoke test passed.');
