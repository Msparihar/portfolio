import { afterEach, beforeEach, describe, expect, mock, spyOn, test } from 'bun:test';

const sendContactMessageMock = mock(async () => ({ success: true }));

mock.module('@/lib/email', () => ({
  sendContactMessage: sendContactMessageMock,
}));

const { POST } = await import('../src/app/api/contact/route.js');

const CHROME_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const SAFARI_IOS_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

let ipCounter = 1;
function nextIp() {
  const octet3 = Math.floor(ipCounter / 250) + 1;
  const octet4 = (ipCounter % 250) + 1;
  ipCounter += 1;
  return `198.51.${octet3}.${octet4}`;
}

function makeRequest(body, { headers = {}, url = 'https://manishsingh.tech/api/contact' } = {}) {
  const mergedHeaders = new Headers({
    'content-type': 'application/json',
    'user-agent': CHROME_UA,
    origin: 'https://manishsingh.tech',
    'sec-fetch-site': 'same-origin',
    'x-forwarded-host': 'manishsingh.tech',
    'x-forwarded-proto': 'https',
    ...headers,
  });

  for (const [key, value] of Object.entries(headers)) {
    if (value === undefined || value === null) {
      mergedHeaders.delete(key);
    }
  }

  return new Request(url, {
    method: 'POST',
    headers: mergedHeaders,
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

describe('POST /api/contact anti-spam protection', () => {
  let dateNowSpy = null;

  beforeEach(() => {
    sendContactMessageMock.mockReset();
    sendContactMessageMock.mockImplementation(async () => ({ success: true }));
  });

  afterEach(() => {
    if (dateNowSpy) {
      dateNowSpy.mockRestore();
      dateNowSpy = null;
    }
  });

  test('allows a regular same-origin contact submission and preserves owner-only payload', async () => {
    const req = makeRequest(
      {
        name: 'Ada Lovelace',
        email: 'ada@example.com',
        subject: 'Hello',
        message: 'Great portfolio!',
      },
      { headers: { 'cf-connecting-ip': nextIp() } }
    );

    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true });
    expect(sendContactMessageMock).toHaveBeenCalledTimes(1);
    expect(sendContactMessageMock).toHaveBeenCalledWith({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      subject: 'Hello',
      message: 'Great portfolio!',
    });
  });

  test('allows a regular same-origin resume request on mobile Safari without cookies or referer', async () => {
    const req = makeRequest(
      { type: 'resume-request', email: 'recruiter@example.com' },
      {
        headers: {
          'user-agent': SAFARI_IOS_UA,
          'cf-connecting-ip': nextIp(),
          referer: null,
          cookie: null,
        },
      }
    );

    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true });
    expect(sendContactMessageMock).toHaveBeenCalledTimes(1);
    expect(sendContactMessageMock).toHaveBeenCalledWith({
      name: '',
      email: 'recruiter@example.com',
      subject: 'Résumé request',
      message: 'Please review this request and share your résumé if appropriate.',
    });
  });

  test('blocks cross-site browser submissions via Sec-Fetch-Site, Origin, Referer, and non-JSON Content-Type', async () => {
    const cases = [
      {
        name: 'cross-site Sec-Fetch-Site',
        headers: { 'sec-fetch-site': 'cross-site' },
        expectedStatus: 403,
      },
      {
        name: 'same-site Sec-Fetch-Site',
        headers: { 'sec-fetch-site': 'same-site' },
        expectedStatus: 403,
      },
      {
        name: 'cross-origin Origin header',
        headers: { origin: 'https://evil.example', 'sec-fetch-site': null },
        expectedStatus: 403,
      },
      {
        name: 'lookalike host Origin header',
        headers: { origin: 'https://manishsingh.tech.evil.example', 'sec-fetch-site': null },
        expectedStatus: 403,
      },
      {
        name: 'sandboxed iframe null Origin',
        headers: { origin: 'null', 'sec-fetch-site': null },
        expectedStatus: 403,
      },
      {
        name: 'HTTP downgrade Origin against HTTPS request',
        headers: { origin: 'http://manishsingh.tech', 'sec-fetch-site': null },
        expectedStatus: 403,
      },
      {
        name: 'cross-origin Referer when Origin absent',
        headers: { origin: null, 'sec-fetch-site': null, referer: 'https://evil.example/spam' },
        expectedStatus: 403,
      },
      {
        name: 'simple form text/plain Content-Type',
        headers: { 'content-type': 'text/plain;charset=UTF-8' },
        expectedStatus: 415,
      },
      {
        name: 'form-urlencoded Content-Type',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        expectedStatus: 415,
      },
    ];

    for (const c of cases) {
      const req = makeRequest(
        { email: 'user@example.com', message: 'Hi there' },
        { headers: { 'cf-connecting-ip': nextIp(), ...c.headers } }
      );
      const res = await POST(req);
      expect(res.status, c.name).toBe(c.expectedStatus);
      const data = await res.json();
      expect(typeof data.error).toBe('string');
      expect(data.error.length).toBeGreaterThan(0);
    }

    expect(sendContactMessageMock).not.toHaveBeenCalled();
  });

  test('allows same-origin Referer fallback when Origin and Sec-Fetch-Site are absent', async () => {
    const req = makeRequest(
      { email: 'reader@example.com', message: 'Hello from older browser' },
      {
        headers: {
          'cf-connecting-ip': nextIp(),
          origin: null,
          'sec-fetch-site': null,
          referer: 'https://manishsingh.tech/contact',
        },
      }
    );

    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(sendContactMessageMock).toHaveBeenCalledTimes(1);
  });

  test('suppresses known automated bots, headless browsers, scripts, and prefetch requests', async () => {
    const botCases = [
      { 'user-agent': null },
      { 'user-agent': 'curl/8.7.1' },
      { 'user-agent': 'python-requests/2.32.0' },
      { 'user-agent': 'Mozilla/5.0 HeadlessChrome/131.0.0.0 Safari/537.36' },
      { 'sec-ch-ua': '"HeadlessChrome";v="131", "Not=A?Brand";v="8"' },
      { 'user-agent': 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)' },
      { 'user-agent': 'GPTBot/1.0' },
      { 'sec-purpose': 'prefetch' },
    ];

    for (const headers of botCases) {
      const req = makeRequest(
        { type: 'resume-request', email: 'bot@example.com' },
        { headers: { 'cf-connecting-ip': nextIp(), ...headers } }
      );
      const res = await POST(req);
      expect(res.status).toBe(403);
      const data = await res.json();
      expect(typeof data.error).toBe('string');
    }

    expect(sendContactMessageMock).not.toHaveBeenCalled();
  });

  test('throttles repeated valid contact and resume submissions per IP and resets after window', async () => {
    let fakeNow = 1_700_000_000_000;
    dateNowSpy = spyOn(Date, 'now').mockImplementation(() => fakeNow);

    const ip = nextIp();

    for (let i = 0; i < 5; i += 1) {
      const body =
        i % 2 === 0
          ? { email: `person${i}@example.com`, message: `Message ${i}` }
          : { type: 'resume-request', email: `person${i}@example.com` };
      const res = await POST(makeRequest(body, { headers: { 'cf-connecting-ip': ip } }));
      expect(res.status).toBe(200);
    }

    const throttled = await POST(
      makeRequest({ type: 'resume-request', email: 'sixth@example.com' }, { headers: { 'cf-connecting-ip': ip } })
    );
    expect(throttled.status).toBe(429);
    expect(Number(throttled.headers.get('retry-after'))).toBeGreaterThan(0);
    const errBody = await throttled.json();
    expect(errBody.error).toContain('Too many requests');
    expect(sendContactMessageMock).toHaveBeenCalledTimes(5);

    // Another visitor IP is unaffected
    const otherRes = await POST(
      makeRequest({ email: 'other@example.com', message: 'Independent visitor' }, { headers: { 'cf-connecting-ip': nextIp() } })
    );
    expect(otherRes.status).toBe(200);

    // Advance past 10-minute window -> original IP is allowed again
    fakeNow += 10 * 60 * 1000 + 1000;
    const afterWindow = await POST(
      makeRequest({ email: 'after@example.com', message: 'After cooldown' }, { headers: { 'cf-connecting-ip': ip } })
    );
    expect(afterWindow.status).toBe(200);
    expect(sendContactMessageMock).toHaveBeenCalledTimes(7);
  });

  test('does not count invalid submissions against a client rate limit', async () => {
    const ip = nextIp();

    for (let i = 0; i < 8; i += 1) {
      const badRes = await POST(
        makeRequest({ email: 'not-an-email', message: 'Hello' }, { headers: { 'cf-connecting-ip': ip } })
      );
      expect(badRes.status).toBe(400);
    }

    const validRes = await POST(
      makeRequest({ email: 'valid@example.com', message: 'Fixed typo' }, { headers: { 'cf-connecting-ip': ip } })
    );
    expect(validRes.status).toBe(200);
    expect(sendContactMessageMock).toHaveBeenCalledTimes(1);
  });

  test('ignores body fingerprint and throttles by server-set _afp cookie without blocking IP-less visitors as a group', async () => {
    const ip = nextIp();

    // Rotating body.fingerprint cannot bypass IP throttling
    for (let i = 0; i < 5; i += 1) {
      const res = await POST(
        makeRequest(
          { email: 'a@example.com', message: 'hi', fingerprint: `forged-${i}` },
          { headers: { 'cf-connecting-ip': ip } }
        )
      );
      expect(res.status).toBe(200);
    }
    const blocked = await POST(
      makeRequest(
        { email: 'a@example.com', message: 'hi', fingerprint: 'forged-new' },
        { headers: { 'cf-connecting-ip': ip } }
      )
    );
    expect(blocked.status).toBe(429);

    // With no IP headers, a client with server-set _afp cookie is throttled individually
    const cookieA = 'afpClientA123';
    for (let i = 0; i < 5; i += 1) {
      const res = await POST(
        makeRequest(
          { email: 'cookie@example.com', message: 'hi' },
          { headers: { cookie: `_afp=${cookieA}` } }
        )
      );
      expect(res.status).toBe(200);
    }
    const cookieBlocked = await POST(
      makeRequest(
        { email: 'cookie@example.com', message: 'hi' },
        { headers: { cookie: `_afp=${cookieA}` } }
      )
    );
    expect(cookieBlocked.status).toBe(429);

    // Another visitor without IP and without _afp (or with different _afp) is NOT blocked
    for (let i = 0; i < 6; i += 1) {
      const res = await POST(
        makeRequest({
          email: `noip${i}@example.com`,
          message: 'No proxy IP header',
          fingerprint: 'same-body-fp-ignored',
        })
      );
      expect(res.status).toBe(200);
    }

    // Switching IP while keeping the same _afp cookie is still throttled
    const rotatingCookie = 'afpRotatingIp456';
    for (let i = 0; i < 5; i += 1) {
      const res = await POST(
        makeRequest(
          { email: 'roam@example.com', message: 'hi' },
          { headers: { 'cf-connecting-ip': nextIp(), cookie: `_afp=${rotatingCookie}` } }
        )
      );
      expect(res.status).toBe(200);
    }
    const switchedIpBlocked = await POST(
      makeRequest(
        { email: 'roam@example.com', message: 'hi' },
        { headers: { 'cf-connecting-ip': nextIp(), cookie: `_afp=${rotatingCookie}` } }
      )
    );
    expect(switchedIpBlocked.status).toBe(429);
  });

  test('allows local dev http://localhost:3000 requests and rejects malformed JSON with 400', async () => {
    const localReq = makeRequest(
      { email: 'dev@example.com', message: 'Local test' },
      {
        url: 'http://localhost:3000/api/contact',
        headers: {
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          'x-forwarded-host': null,
          'x-forwarded-proto': null,
          'cf-connecting-ip': nextIp(),
        },
      }
    );
    const localRes = await POST(localReq);
    expect(localRes.status).toBe(200);

    const badJsonRes = await POST(
      makeRequest('{not valid json', { headers: { 'cf-connecting-ip': nextIp() } })
    );
    expect(badJsonRes.status).toBe(400);
    expect(await badJsonRes.json()).toEqual({ error: 'Invalid request body' });
  });

  test('rejects oversized payloads with 413 and preserves mail delivery error statuses', async () => {
    const hugeRes = await POST(
      makeRequest(
        { email: 'big@example.com', message: 'x'.repeat(70_000) },
        { headers: { 'cf-connecting-ip': nextIp() } }
      )
    );
    expect(hugeRes.status).toBe(413);
    expect(sendContactMessageMock).not.toHaveBeenCalled();

    sendContactMessageMock.mockImplementationOnce(async () => ({
      success: false,
      unconfigured: true,
      error: 'Email delivery is not configured.',
    }));
    const unconfiguredRes = await POST(
      makeRequest(
        { email: 'ok@example.com', message: 'Hello' },
        { headers: { 'cf-connecting-ip': nextIp() } }
      )
    );
    expect(unconfiguredRes.status).toBe(503);

    sendContactMessageMock.mockImplementationOnce(async () => ({
      success: false,
      error: 'Failed to send email',
    }));
    const failedRes = await POST(
      makeRequest(
        { email: 'ok@example.com', message: 'Hello' },
        { headers: { 'cf-connecting-ip': nextIp() } }
      )
    );
    expect(failedRes.status).toBe(502);
  });
});
