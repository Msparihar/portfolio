import { expect, test } from 'bun:test';
import { FALLBACK_AUDIENCE, formatAudienceCount, formatAudiencePeriod } from '../audience.js';
import { createAudienceHandler, getAudienceWindow } from '../cloudflareAudience.js';

const credentials = { token: 'test-secret-token', zone: 'test-secret-zone' };
const timestamp = Date.parse('2026-12-15T05:00:00Z');
const responseWithCount = count => Response.json({
  data: { viewer: { zones: [{ httpRequests1dGroups: [{ uniq: { uniques: count } }] }] } },
  debug: credentials,
});

test('uses 30 complete UTC days across month, year and leap-day boundaries', () => {
  expect(getAudienceWindow(Date.parse('2024-03-01T00:00:00Z'))).toMatchObject({
    startDate: '2024-01-31',
    endDate: '2024-02-29',
    endExclusive: '2024-03-01',
  });
  expect(getAudienceWindow(Date.parse('2027-01-01T00:15:00+05:30'))).toMatchObject({
    startDate: '2026-12-01',
    endDate: '2026-12-30',
    endExclusive: '2026-12-31',
  });
});

test('formats the fallback period and floors thousands without rounding smaller values', () => {
  expect(formatAudiencePeriod(FALLBACK_AUDIENCE)).toMatch(/November 15.*December 14, 2026/);
  expect(formatAudienceCount(13999)).toBe('13,000+ users');
  expect(formatAudienceCount(1000)).toBe('1,000+ users');
  expect(formatAudienceCount(999)).toBe('999 users');
  expect(formatAudienceCount(1)).toBe('1 user');
  expect(formatAudienceCount(0)).toBe('0 users');
});

test('coalesces cold requests, caches for six hours and sends only public fields', async () => {
  let time = timestamp;
  let calls = 0;
  const handler = createAudienceHandler({
    now: () => time,
    getCredentials: () => credentials,
    fetchImpl: async (url, init) => {
      calls++;
      expect(url).toBe('https://api.cloudflare.com/client/v4/graphql');
      expect(init.method).toBe('POST');
      expect(init.signal).toBeInstanceOf(AbortSignal);
      expect(init.headers.Authorization).toBe(`Bearer ${credentials.token}`);
      const { query } = JSON.parse(init.body);
      expect(query).toContain(`zoneTag: "${credentials.zone}"`);
      expect(query).toContain('limit: 1');
      expect(query).toContain('date_geq: "2026-11-15", date_lt: "2026-12-15"');
      expect(query).not.toContain('dimensions');
      return responseWithCount(13313);
    },
  });
  const responses = await Promise.all([handler(), handler(), handler()]);
  for (const response of responses) expect(await response.json()).toEqual(FALLBACK_AUDIENCE);
  time += 6 * 60 * 60 * 1000 - 1;
  await handler();
  expect(calls).toBe(1);
  time++;
  await handler();
  expect(calls).toBe(2);
});

test('recomputes the window at UTC midnight and accepts a measured zero', async () => {
  let time = Date.parse('2026-12-15T23:59:59Z');
  const handler = createAudienceHandler({
    now: () => time,
    getCredentials: () => credentials,
    fetchImpl: async () => responseWithCount(0),
  });
  expect(await (await handler()).json()).toEqual({ ...FALLBACK_AUDIENCE, count: 0 });
  time += 1000;
  expect(await (await handler()).json()).toEqual({
    count: 0,
    startDate: '2026-11-16',
    endDate: '2026-12-15',
  });
});

test('caches upstream failures briefly, keeps them private and retries after expiry', async () => {
  let time = timestamp;
  let calls = 0;
  const handler = createAudienceHandler({
    now: () => time,
    getCredentials: () => credentials,
    fetchImpl: async () => {
      calls++;
      if (calls === 1) return Response.json({ errors: [{ message: credentials.token }] });
      return responseWithCount(0);
    },
  });
  const first = await handler();
  expect(first.status).toBe(503);
  expect(await first.text()).toBe('');
  expect((await handler()).status).toBe(503);
  expect(calls).toBe(1);
  time += 60 * 1000;
  expect((await handler()).status).toBe(200);
  expect(calls).toBe(2);
});

test('handles missing credentials and malformed or rejected upstream responses', async () => {
  const unconfigured = createAudienceHandler({
    getCredentials: () => ({}),
    fetchImpl: async () => { throw new Error('Unexpected upstream call'); },
  });
  expect((await unconfigured()).status).toBe(503);

  for (const fetchImpl of [
    async () => new Response('secret', { status: 403 }),
    async () => new Response('bad JSON'),
    async () => responseWithCount('13313'),
    async () => { throw new Error('upstream failure'); },
  ]) {
    const handler = createAudienceHandler({ getCredentials: () => credentials, fetchImpl });
    const result = await handler();
    expect(result.status).toBe(503);
    expect(await result.text()).toBe('');
  }
});
