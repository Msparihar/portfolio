const DAY_MS = 24 * 60 * 60 * 1000;
const SUCCESS_TTL_MS = 6 * 60 * 60 * 1000;
const FAILURE_TTL_MS = 60 * 1000;
const TIMEOUT_MS = 4000;
const ENDPOINT = 'https://api.cloudflare.com/client/v4/graphql';

const utcDate = time => new Date(time).toISOString().slice(0, 10);

export function getAudienceWindow(time) {
  const today = Math.floor(time / DAY_MS) * DAY_MS;
  return {
    startDate: utcDate(today - 30 * DAY_MS),
    endDate: utcDate(today - DAY_MS),
    endExclusive: utcDate(today),
    nextMidnight: today + DAY_MS,
  };
}

async function fetchAudience(fetchImpl, getCredentials, window) {
  try {
    const { token, zone } = getCredentials();
    if (!token || !zone) return null;

    const query = `{
      viewer {
        zones(filter: {zoneTag: ${JSON.stringify(zone)}}) {
          httpRequests1dGroups(limit: 1, filter: {date_geq: "${window.startDate}", date_lt: "${window.endExclusive}"}) {
            uniq { uniques }
          }
        }
      }
    }`;

    const response = await fetchImpl(ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ query }),
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) return null;

    const result = await response.json();
    if (result?.errors?.length) return null;

    const count = result?.data?.viewer?.zones?.[0]?.httpRequests1dGroups?.[0]?.uniq?.uniques;
    if (!Number.isSafeInteger(count) || count < 0) return null;

    return { count, startDate: window.startDate, endDate: window.endDate };
  } catch {
    return null;
  }
}

export function createAudienceHandler({ fetchImpl = fetch, now = Date.now, getCredentials }) {
  let cached;
  let pending;

  async function getAudience() {
    const time = now();
    if (cached && time < cached.expiresAt) return cached.value;
    if (pending) return pending;

    const window = getAudienceWindow(time);
    pending = fetchAudience(fetchImpl, getCredentials, window)
      .then(value => {
        const expiry = now() + (value ? SUCCESS_TTL_MS : FAILURE_TTL_MS);
        cached = { value, expiresAt: value ? Math.min(expiry, window.nextMidnight) : expiry };
        return value;
      })
      .finally(() => { pending = undefined; });
    return pending;
  }

  return async function GET() {
    const audience = await getAudience();
    const headers = { 'Cache-Control': 'no-store' };
    return audience
      ? Response.json(audience, { headers })
      : new Response(null, { status: 503, headers });
  };
}
