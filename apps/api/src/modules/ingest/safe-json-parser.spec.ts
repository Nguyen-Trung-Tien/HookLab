import { describe, expect, it } from 'vitest';
import { safeParseJson } from './safe-json-parser';

describe('safeParseJson', () => {
  it('parses valid JSON objects, arrays, and primitives', () => {
    expect(safeParseJson('{"event":"charge.succeeded","amount":1500}')).toEqual({
      event: 'charge.succeeded',
      amount: 1500,
    });
    expect(safeParseJson('[1, "two", {"three": true}]')).toEqual([
      1,
      'two',
      { three: true },
    ]);
    expect(safeParseJson('"hello"')).toBe('hello');
    expect(safeParseJson('42')).toBe(42);
    expect(safeParseJson('false')).toBe(false);
    expect(safeParseJson('null')).toBeNull();
  });

  it('returns null for malformed JSON without throwing', () => {
    expect(safeParseJson('{invalid json}')).toBeNull();
    expect(safeParseJson('{"a": 1,}')).toBeNull();
    expect(safeParseJson('{"unclosed": "str')).toBeNull();
    expect(safeParseJson('plain text payload')).toBeNull();
  });

  it('returns null for null or empty/whitespace-only bodies', () => {
    expect(safeParseJson(null)).toBeNull();
    expect(safeParseJson('')).toBeNull();
    expect(safeParseJson('   \n\t  ')).toBeNull();
  });
});
