import dns from 'node:dns/promises';
import { HttpStatus } from '@nestjs/common';
import { ERROR_CODES } from '@hooklab/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppException } from '../../common/exceptions/app.exception';
import { SsrfGuardService } from './ssrf-guard.service';

describe('SsrfGuardService', () => {
  const service = new SsrfGuardService();

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('isPrivateOrReservedIp', () => {
    it.each([
      '127.0.0.1',
      '127.255.255.254',
      '10.0.0.1',
      '10.255.0.5',
      '169.254.169.254',
      '169.254.0.1',
      '192.168.1.1',
      '192.168.0.100',
      '172.16.0.1',
      '172.31.255.254',
      '100.64.0.1',
      '0.0.0.0',
    ])('blocks private/reserved IPv4 address: %s', (ip) => {
      expect(service.isPrivateOrReservedIp(ip)).toBe(true);
    });

    it.each([
      '::1',
      '::',
      'fe80::1',
      'fe80::1%eth0',
      'fc00::1',
      'fd12:3456:789a::1',
      '::ffff:127.0.0.1',
      '::ffff:169.254.169.254',
    ])('blocks private/loopback/reserved IPv6 address: %s', (ip) => {
      expect(service.isPrivateOrReservedIp(ip)).toBe(true);
    });

    it.each(['8.8.8.8', '1.1.1.1', '93.184.216.34', '172.32.0.1', '2606:4700:4700::1111'])(
      'allows valid public IP address: %s',
      (ip) => {
        expect(service.isPrivateOrReservedIp(ip)).toBe(false);
      },
    );

    it('treats invalid IP strings as blocked', () => {
      expect(service.isPrivateOrReservedIp('not-an-ip')).toBe(true);
    });
  });

  describe('assertSafeTargetUrl', () => {
    it('allows valid public IP literal URLs', async () => {
      const parsed = await service.assertSafeTargetUrl('https://93.184.216.34/webhook');
      expect(parsed.hostname).toBe('93.184.216.34');
    });

    it('allows public hostnames resolving to public IPv4/IPv6 addresses', async () => {
      vi.spyOn(dns, 'lookup').mockResolvedValue([
        { address: '93.184.216.34', family: 4 },
        { address: '2606:2800:220:1:248:1893:25c8:1946', family: 6 },
      ] as never);

      const parsed = await service.assertSafeTargetUrl('https://example.com/hook');
      expect(parsed.toString()).toBe('https://example.com/hook');
    });

    it.each([
      'http://127.0.0.1:3000/admin',
      'http://10.0.0.1/internal',
      'http://169.254.169.254/latest/meta-data/',
      'http://192.168.1.1/router',
      'http://[::1]:8080/health',
    ])('rejects direct private/loopback IP URL with 422 SSRF_BLOCKED: %s', async (url) => {
      await expect(service.assertSafeTargetUrl(url)).rejects.toMatchObject({
        errorCode: ERROR_CODES.SSRF_BLOCKED,
      });

      try {
        await service.assertSafeTargetUrl(url);
      } catch (err) {
        expect(err).toBeInstanceOf(AppException);
        expect((err as AppException).getStatus()).toBe(HttpStatus.UNPROCESSABLE_ENTITY);
      }
    });

    it('rejects hostname resolving to a private IP (DNS rebinding protection)', async () => {
      vi.spyOn(dns, 'lookup').mockResolvedValue([
        { address: '93.184.216.34', family: 4 },
        { address: '127.0.0.1', family: 4 },
      ] as never);

      await expect(service.assertSafeTargetUrl('https://rebind.example.com/hook')).rejects.toMatchObject({
        errorCode: ERROR_CODES.SSRF_BLOCKED,
      });
    });

    it('rejects non-http/https protocols and embedded credentials', async () => {
      await expect(service.assertSafeTargetUrl('file:///etc/passwd')).rejects.toMatchObject({
        errorCode: ERROR_CODES.SSRF_BLOCKED,
      });
      await expect(
        service.assertSafeTargetUrl('https://user:pass@example.com/hook'),
      ).rejects.toMatchObject({
        errorCode: ERROR_CODES.SSRF_BLOCKED,
      });
    });

    it('rejects malformed URLs with 400 VALIDATION_ERROR', async () => {
      await expect(service.assertSafeTargetUrl('not a valid url')).rejects.toMatchObject({
        errorCode: ERROR_CODES.VALIDATION_ERROR,
      });
    });
  });
});
