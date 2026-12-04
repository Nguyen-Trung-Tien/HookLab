import { describe, expect, it } from 'vitest';
import type { EndpointsService } from '../endpoints/endpoints.service';
import type { MockRuleRow, MockRulesRepository } from './mock-rules.repository';
import { MockRulesService } from './mock-rules.service';

function makeRule(overrides: Partial<MockRuleRow> = {}): MockRuleRow {
  const now = new Date('2026-01-01T00:00:00.000Z');
  return {
    id: 'rule-1',
    endpointId: 'ep-1',
    name: 'Default Rule',
    priority: 100,
    isActive: true,
    matchMethod: null,
    matchPath: null,
    matchHeaders: {},
    statusCode: 200,
    responseHeaders: { 'content-type': 'application/json' },
    responseBody: '{"ok":true}',
    delayMs: 0,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe('MockRulesService.matchRule', () => {
  const service = new MockRulesService(
    {} as MockRulesRepository,
    {} as EndpointsService,
  );

  it('selects the first matching rule in priority order', () => {
    const highPriority = makeRule({
      id: 'rule-high',
      priority: 10,
      matchMethod: 'POST',
      statusCode: 201,
    });
    const fallbackRule = makeRule({
      id: 'rule-low',
      priority: 100,
      matchMethod: null,
      statusCode: 202,
    });

    const matched = service.matchRule([highPriority, fallbackRule], 'post', '/events', {});
    expect(matched?.id).toBe('rule-high');
    expect(matched?.statusCode).toBe(201);
  });

  it('skips higher-priority rule that does not match and falls through to lower-priority rule', () => {
    const getOnly = makeRule({
      id: 'rule-get',
      priority: 10,
      matchMethod: 'GET',
      statusCode: 200,
    });
    const catchAll = makeRule({
      id: 'rule-any',
      priority: 50,
      matchMethod: null,
      statusCode: 202,
    });

    const matched = service.matchRule([getOnly, catchAll], 'POST', '/events', {});
    expect(matched?.id).toBe('rule-any');
  });

  it('matches wildcard paths (/*, /prefix/*, /prefix*) and exact paths', () => {
    const wildcardAll = makeRule({ id: 'all', matchPath: '/*' });
    expect(service.matchRule([wildcardAll], 'POST', '/anything/here', {})?.id).toBe('all');

    const webhooksWildcard = makeRule({ id: 'wh', matchPath: '/webhooks/*' });
    expect(service.matchRule([webhooksWildcard], 'POST', '/webhooks/stripe', {})?.id).toBe('wh');
    expect(service.matchRule([webhooksWildcard], 'POST', '/webhooks', {})?.id).toBe('wh');
    expect(service.matchRule([webhooksWildcard], 'POST', '/webhooks-v2/stripe', {})).toBeNull();

    const prefixStar = makeRule({ id: 'prefix-star', matchPath: '/v1*' });
    expect(service.matchRule([prefixStar], 'GET', '/v1-beta/users', {})?.id).toBe('prefix-star');

    const exactPath = makeRule({ id: 'exact', matchPath: '/stripe/webhook' });
    expect(service.matchRule([exactPath], 'POST', '/stripe/webhook/', {})?.id).toBe('exact');
    expect(service.matchRule([exactPath], 'POST', '/other', {})).toBeNull();
  });

  it('matches headers case-insensitively on header names and requires exact values', () => {
    const headerRule = makeRule({
      id: 'stripe-sig',
      matchHeaders: {
        'X-Stripe-Event': 'payment_intent.succeeded',
        'X-Env': 'prod',
      },
    });

    const matched = service.matchRule([headerRule], 'POST', '/', {
      'x-stripe-event': 'payment_intent.succeeded',
      'x-env': 'prod',
      'content-type': 'application/json',
    });
    expect(matched?.id).toBe('stripe-sig');

    const wrongVal = service.matchRule([headerRule], 'POST', '/', {
      'x-stripe-event': 'payment_intent.failed',
      'x-env': 'prod',
    });
    expect(wrongVal).toBeNull();

    const missingHeader = service.matchRule([headerRule], 'POST', '/', {
      'x-stripe-event': 'payment_intent.succeeded',
    });
    expect(missingHeader).toBeNull();
  });

  it('returns null when no rule matches (triggering default endpoint 200 OK)', () => {
    const rule = makeRule({ matchMethod: 'DELETE', matchPath: '/items' });
    expect(service.matchRule([rule], 'POST', '/webhooks', {})).toBeNull();
    expect(service.matchRule([], 'POST', '/webhooks', {})).toBeNull();
  });
});
