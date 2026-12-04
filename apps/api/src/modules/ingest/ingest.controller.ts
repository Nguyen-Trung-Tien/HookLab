import { All, Controller, Param, Req, Res, UseGuards } from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import type { FastifyReply } from 'fastify';
import { Public } from '../../common/decorators/public.decorator';
import type { RawBodyFastifyRequest } from '../../main';
import { IngestService } from './ingest.service';

@Controller('m')
export class IngestController {
  constructor(private readonly ingestService: IngestService) {}

  @Public()
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 120, ttl: 60_000 } })
  @All(':slug')
  async ingestRoot(
    @Param('slug') slug: string,
    @Req() req: RawBodyFastifyRequest,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    await this.processIngest(slug, req, reply);
  }

  @Public()
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 120, ttl: 60_000 } })
  @All(':slug/*')
  async ingestWildcard(
    @Param('slug') slug: string,
    @Req() req: RawBodyFastifyRequest,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    await this.processIngest(slug, req, reply);
  }

  private async processIngest(
    slug: string,
    req: RawBodyFastifyRequest,
    reply: FastifyReply,
  ): Promise<void> {
    const headers = this.normalizeHeaders(req.headers);
    const queryParams = this.normalizeQuery(req.query);
    const bodyRaw = this.resolveRawBody(req);

    const result = await this.ingestService.handleIngest({
      slug,
      method: req.method,
      fullUrl: req.url,
      queryParams,
      headers,
      bodyRaw,
      sourceIp: req.ip ?? null,
    });

    for (const [key, value] of Object.entries(result.headers)) {
      reply.header(key, value);
    }

    void reply.status(result.statusCode).send(result.body);
  }

  private normalizeHeaders(
    rawHeaders: RawBodyFastifyRequest['headers'],
  ): Record<string, string> {
    const normalized: Record<string, string> = {};
    for (const [key, val] of Object.entries(rawHeaders)) {
      if (val === undefined) continue;
      normalized[key.toLowerCase()] = Array.isArray(val) ? val.join(', ') : val;
    }
    return normalized;
  }

  private normalizeQuery(rawQuery: unknown): Record<string, unknown> {
    if (typeof rawQuery === 'object' && rawQuery !== null && !Array.isArray(rawQuery)) {
      return rawQuery as Record<string, unknown>;
    }
    return {};
  }

  private resolveRawBody(req: RawBodyFastifyRequest): string | null {
    if (typeof req.rawBody === 'string') {
      return req.rawBody;
    }
    if (typeof req.body === 'string') {
      return req.body;
    }
    if (req.body !== undefined && req.body !== null) {
      return JSON.stringify(req.body);
    }
    return null;
  }
}
