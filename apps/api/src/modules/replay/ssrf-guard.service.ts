import { HttpStatus, Injectable } from '@nestjs/common';
import dns from 'node:dns/promises';
import net from 'node:net';
import { ERROR_CODES } from '@hooklab/shared';
import { AppException } from '../../common/exceptions/app.exception';

@Injectable()
export class SsrfGuardService {
  async assertSafeTargetUrl(rawUrl: string): Promise<URL> {
    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      throw new AppException(
        ERROR_CODES.VALIDATION_ERROR,
        HttpStatus.BAD_REQUEST,
        'Invalid targetUrl.',
      );
    }

    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new AppException(
        ERROR_CODES.SSRF_BLOCKED,
        HttpStatus.UNPROCESSABLE_ENTITY,
        'Only http:// and https:// protocols are permitted for replay.',
        { protocol: parsed.protocol },
      );
    }

    if (parsed.username || parsed.password) {
      throw new AppException(
        ERROR_CODES.SSRF_BLOCKED,
        HttpStatus.UNPROCESSABLE_ENTITY,
        'Target URL must not contain embedded credentials.',
      );
    }

    const hostname = parsed.hostname.replace(/^\[|\]$/g, '').toLowerCase();
    if (!hostname) {
      throw new AppException(
        ERROR_CODES.SSRF_BLOCKED,
        HttpStatus.UNPROCESSABLE_ENTITY,
        'Target URL hostname is empty.',
      );
    }

    if (net.isIP(hostname) !== 0) {
      if (this.isPrivateOrReservedIp(hostname)) {
        throw new AppException(
          ERROR_CODES.SSRF_BLOCKED,
          HttpStatus.UNPROCESSABLE_ENTITY,
          'Target URL resolves to a blocked private or loopback IP address.',
          { hostname, resolvedIp: hostname },
        );
      }
      return parsed;
    }

    let records: Array<{ address: string; family: number }>;
    try {
      records = await dns.lookup(hostname, { all: true });
    } catch (err: unknown) {
      throw new AppException(
        ERROR_CODES.SSRF_BLOCKED,
        HttpStatus.UNPROCESSABLE_ENTITY,
        `DNS resolution failed for hostname "${hostname}".`,
        {
          hostname,
          reason: err instanceof Error ? err.message : 'Unknown DNS error',
        },
      );
    }

    if (records.length === 0) {
      throw new AppException(
        ERROR_CODES.SSRF_BLOCKED,
        HttpStatus.UNPROCESSABLE_ENTITY,
        `DNS resolution returned no addresses for "${hostname}".`,
        { hostname },
      );
    }

    for (const record of records) {
      if (this.isPrivateOrReservedIp(record.address)) {
        throw new AppException(
          ERROR_CODES.SSRF_BLOCKED,
          HttpStatus.UNPROCESSABLE_ENTITY,
          'Target URL resolves to a blocked private or loopback IP address.',
          { hostname, resolvedIp: record.address },
        );
      }
    }

    return parsed;
  }

  isPrivateOrReservedIp(ip: string): boolean {
    const normalized = ip.trim().toLowerCase();
    const version = net.isIP(normalized);

    if (version === 4) {
      return this.isBlockedIpv4(normalized);
    }
    if (version === 6) {
      return this.isBlockedIpv6(normalized);
    }
    return true;
  }

  private isBlockedIpv4(ip: string): boolean {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
      return true;
    }

    const a = parts[0] ?? 0;
    const b = parts[1] ?? 0;

    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;

    return false;
  }

  private isBlockedIpv6(ip: string): boolean {
    const zoneIdx = ip.indexOf('%');
    const clean = zoneIdx === -1 ? ip : ip.slice(0, zoneIdx);

    if (clean === '::' || clean === '::1') {
      return true;
    }

    if (clean.startsWith('::ffff:')) {
      const suffix = clean.slice('::ffff:'.length);
      if (net.isIPv4(suffix)) {
        return this.isBlockedIpv4(suffix);
      }
      const hexParts = suffix.split(':');
      if (hexParts.length === 2 && hexParts[0] && hexParts[1]) {
        const hi = Number.parseInt(hexParts[0], 16);
        const lo = Number.parseInt(hexParts[1], 16);
        if (!Number.isNaN(hi) && !Number.isNaN(lo)) {
          const ipv4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
          return this.isBlockedIpv4(ipv4);
        }
      }
      return true;
    }

    const firstHextetStr = clean.split(':')[0] ?? '';
    const firstHextet = Number.parseInt(firstHextetStr, 16);
    if (Number.isNaN(firstHextet)) {
      return true;
    }

    // fc00::/7 (Unique Local Address: fc00..fdff)
    if ((firstHextet & 0xfe00) === 0xfc00) {
      return true;
    }

    // fe80::/10 (Link-local: fe80..febf)
    if ((firstHextet & 0xffc0) === 0xfe80) {
      return true;
    }

    return false;
  }
}
