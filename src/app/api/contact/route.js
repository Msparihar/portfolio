import { sendContactMessage } from '@/lib/email';
import { isBotRequest } from '@/lib/analytics/bots';
import { createRateLimiter, getClientIp } from '@/lib/analytics/rate-limit';

const MAX_BODY_BYTES = 64 * 1024;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const MAX_SUBMISSIONS_PER_WINDOW = 5;
const MAX_RATE_LIMIT_KEYS = 1000;
const JSON_CONTENT_TYPE_PATTERN = /^application\/json(?:\s*;|$)/i;
const SAFE_COOKIE_FP_PATTERN = /^[a-zA-Z0-9_-]{1,64}$/;
const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?)+$/;

const ipRateLimiter = createRateLimiter({
  windowMs: RATE_LIMIT_WINDOW_MS,
  maxRequests: MAX_SUBMISSIONS_PER_WINDOW,
  maxKeys: MAX_RATE_LIMIT_KEYS,
});

const cookieRateLimiter = createRateLimiter({
  windowMs: RATE_LIMIT_WINDOW_MS,
  maxRequests: MAX_SUBMISSIONS_PER_WINDOW,
  maxKeys: MAX_RATE_LIMIT_KEYS,
});

function normalizeHost(rawHost, proto = null) {
  if (typeof rawHost !== 'string') return null;
  const first = rawHost.split(',')[0]?.trim().toLowerCase();
  if (!first || /[\u0000-\u001F\u007F\s/@?#\\]/.test(first)) return null;
  try {
    const scheme = proto === 'http' || proto === 'https' ? proto : 'https';
    const parsed = new URL(`${scheme}://${first}`);
    if (parsed.username || parsed.password || parsed.pathname !== '/') return null;
    return parsed.host.toLowerCase();
  } catch {
    return null;
  }
}

function getExpectedOriginInfo(request) {
  const forwardedProto = request?.headers?.get?.('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase();
  const forwardedHost = request?.headers?.get?.('x-forwarded-host');
  const hostHeader = request?.headers?.get?.('host');

  let urlHost = null;
  let urlProto = null;
  if (typeof request?.url === 'string') {
    try {
      const parsedUrl = new URL(request.url);
      urlHost = parsedUrl.host.toLowerCase();
      urlProto = parsedUrl.protocol.replace(/:$/, '').toLowerCase();
    } catch {
      // Ignore non-absolute URLs
    }
  }

  const requireHttps =
    forwardedProto === 'https' || (!forwardedProto && urlProto === 'https');
  const hostScheme =
    forwardedProto === 'http' || forwardedProto === 'https'
      ? forwardedProto
      : urlProto === 'http' || urlProto === 'https'
        ? urlProto
        : 'https';

  const expectedHost =
    normalizeHost(forwardedHost, hostScheme) ||
    normalizeHost(hostHeader, hostScheme) ||
    urlHost;

  return { expectedHost, requireHttps };
}

function matchesExpectedOrigin(rawUrl, expectedHost, requireHttps) {
  if (typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.toLowerCase() === 'null' || !expectedHost) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    if (parsed.host.toLowerCase() !== expectedHost) return false;
    if (requireHttps && parsed.protocol !== 'https:') return false;
    return true;
  } catch {
    return false;
  }
}

function checkSameOriginRequest(request) {
  const contentType = request?.headers?.get?.('content-type')?.trim() || '';
  if (!JSON_CONTENT_TYPE_PATTERN.test(contentType)) {
    return {
      ok: false,
      status: 415,
      error: 'Invalid request format. Please submit the form from this site.',
    };
  }

  const secFetchSite = request?.headers?.get?.('sec-fetch-site')?.trim().toLowerCase() || '';
  if (secFetchSite && secFetchSite !== 'same-origin') {
    return {
      ok: false,
      status: 403,
      error: 'Cross-site requests are not allowed. Please submit the form from this site.',
    };
  }

  const { expectedHost, requireHttps } = getExpectedOriginInfo(request);
  const origin = request?.headers?.get?.('origin');
  if (origin !== null && origin !== undefined) {
    if (!matchesExpectedOrigin(origin, expectedHost, requireHttps)) {
      return {
        ok: false,
        status: 403,
        error: 'Cross-site requests are not allowed. Please submit the form from this site.',
      };
    }
    return { ok: true };
  }

  const referer = request?.headers?.get?.('referer');
  if (referer !== null && referer !== undefined && referer.trim() !== '') {
    if (!matchesExpectedOrigin(referer, expectedHost, requireHttps)) {
      return {
        ok: false,
        status: 403,
        error: 'Cross-site requests are not allowed. Please submit the form from this site.',
      };
    }
  }

  return { ok: true };
}

function getServerFingerprintCookie(request) {
  let raw = request?.cookies?.get?.('_afp')?.value;
  if (typeof raw !== 'string') {
    const cookieHeader = request?.headers?.get?.('cookie') || '';
    for (const part of cookieHeader.split(';')) {
      const idx = part.indexOf('=');
      if (idx === -1) continue;
      if (part.slice(0, idx).trim() === '_afp') {
        raw = part.slice(idx + 1).trim();
        break;
      }
    }
  }
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  return SAFE_COOKIE_FP_PATTERN.test(trimmed) ? trimmed : null;
}

async function readJsonBody(request) {
  const contentLengthHeader = request?.headers?.get?.('content-length');
  if (contentLengthHeader) {
    const declared = Number(contentLengthHeader);
    if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) {
      return {
        ok: false,
        status: 413,
        error: 'Please shorten your message and check the form fields.',
      };
    }
  }

  let rawText;
  if (typeof request.text === 'function') {
    rawText = await request.text();
  } else {
    const json = await request.json();
    rawText = JSON.stringify(json ?? {});
  }

  if (Buffer.byteLength(rawText, 'utf8') > MAX_BODY_BYTES) {
    return {
      ok: false,
      status: 413,
      error: 'Please shorten your message and check the form fields.',
    };
  }

  const body = JSON.parse(rawText);
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, status: 400, error: 'Invalid request body' };
  }

  return { ok: true, body };
}

export async function POST(request) {
  try {
    const originCheck = checkSameOriginRequest(request);
    if (!originCheck.ok) {
      return Response.json(
        { error: originCheck.error },
        { status: originCheck.status }
      );
    }

    if (isBotRequest(request)) {
      return Response.json(
        { error: 'Automated submissions are not allowed. Please submit the form from a browser or email directly.' },
        { status: 403 }
      );
    }

    const parsedBody = await readJsonBody(request);
    if (!parsedBody.ok) {
      return Response.json(
        { error: parsedBody.error },
        { status: parsedBody.status }
      );
    }

    const body = parsedBody.body;
    const resumeRequest = body.type === 'resume-request';
    const email = typeof body.email === 'string' ? body.email.trim() : '';
    const { name, subject, message } = resumeRequest
      ? { name: '', subject: 'Résumé request', message: 'Please review this request and share your résumé if appropriate.' }
      : body;

    // Validate required fields
    if (!email || typeof message !== 'string' || !message.trim()) {
      return Response.json(
        { error: 'Email and message are required' },
        { status: 400 }
      );
    }

    // Basic email format validation
    if (email.length > 254 || !EMAIL_REGEX.test(email) || /[\r\n]/.test(email)) {
      return Response.json(
        { error: 'Invalid email format' },
        { status: 400 }
      );
    }

    if ((name != null && (typeof name !== 'string' || name.length > 200)) ||
      (subject != null && (typeof subject !== 'string' || subject.length > 200 || /[\r\n]/.test(subject))) || message.length > 10000) {
      return Response.json({ error: 'Please shorten your message and check the form fields.' }, { status: 400 });
    }

    const clientIp = getClientIp(request.headers);
    const cookieFp = getServerFingerprintCookie(request);

    const ipLimit = clientIp ? ipRateLimiter.consume(`ip:${clientIp}`) : { allowed: true };
    if (!ipLimit.allowed) {
      return Response.json(
        { error: 'Too many requests. Please wait a few minutes before trying again.' },
        { status: 429, headers: { 'Retry-After': String(ipLimit.retryAfterSeconds) } }
      );
    }

    const cookieLimit = cookieFp ? cookieRateLimiter.consume(`afp:${cookieFp}`) : { allowed: true };
    if (!cookieLimit.allowed) {
      return Response.json(
        { error: 'Too many requests. Please wait a few minutes before trying again.' },
        { status: 429, headers: { 'Retry-After': String(cookieLimit.retryAfterSeconds) } }
      );
    }

    const result = await sendContactMessage({ name, email, subject, message });

    if (!result.success) {
      return Response.json(
        { error: result.error },
        { status: result.unconfigured ? 503 : 502 }
      );
    }

    return Response.json({ success: true });
  } catch (error) {
    return Response.json(
      { error: error instanceof SyntaxError ? 'Invalid request body' : 'Your request could not be sent. Please try again.' },
      { status: error instanceof SyntaxError ? 400 : 500 }
    );
  }
}
