import { createHash } from "node:crypto";
import { isBotRequest } from "./bots.js";
import {
  ALLOWED_EVENT_NAMES,
  extractGeoFromHeaders,
  getOwnHosts,
  isAdminRequest,
  resolveAttribution,
  sanitizeClientMeta,
  sanitizeEventCategory,
  sanitizeEventProperties,
  sanitizeFingerprint,
  sanitizeInt,
  sanitizePath,
  sanitizeTitle,
  shouldStartNewSession,
} from "./normalize.js";
import { createRateLimiter, getClientIp } from "./rate-limit.js";

const MAX_BODY_BYTES = 8 * 1024;
const SESSION_WINDOW_MS = 30 * 60 * 1000;
const MAX_ALERT_ATTEMPTS = 2;

export function computeSessionLockPair(sessionId) {
  const digest = createHash("sha256")
    .update(`portfolio_visit_alert:${String(sessionId)}`)
    .digest();
  return [digest.readInt32BE(0), digest.readInt32BE(4)];
}

function asPlainObject(value) {
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}

async function upsertVisitor(prisma, { fingerprint, geo, meta, now }) {
  const updateData = {
    lastSeenAt: now,
    country: geo.country || undefined,
    city: geo.city || undefined,
    region: geo.region || undefined,
    device: meta.device || undefined,
    browser: meta.browser || undefined,
    os: meta.os || undefined,
  };

  try {
    return await prisma.visitor.upsert({
      where: { fingerprint },
      update: updateData,
      create: {
        fingerprint,
        country: geo.country,
        city: geo.city,
        region: geo.region,
        device: meta.device,
        browser: meta.browser,
        os: meta.os,
      },
    });
  } catch (error) {
    if (error?.code === "P2002") {
      return prisma.visitor.update({
        where: { fingerprint },
        data: updateData,
      });
    }
    throw error;
  }
}

async function getOrCreateSession(prisma, visitorId, { type, attribution, path, now }) {
  const windowStart = new Date(now.getTime() - SESSION_WINDOW_MS);

  const existingSession = await prisma.session.findFirst({
    where: {
      visitorId,
      startedAt: { gte: windowStart },
      endedAt: null,
    },
    orderBy: { startedAt: "desc" },
  });

  if (existingSession) {
    if (type === "pageview" && shouldStartNewSession(existingSession, attribution)) {
      await prisma.session.update({
        where: { id: existingSession.id },
        data: { endedAt: now },
      });

      return prisma.session.create({
        data: {
          visitorId,
          referrer: attribution.referrerHost,
          utmSource: attribution.source,
          utmMedium: attribution.utmMedium,
          utmCampaign: attribution.utmCampaign,
          entryPage: path || "/",
          exitPage: path || "/",
        },
      });
    }

    return existingSession;
  }

  return prisma.session.create({
    data: {
      visitorId,
      referrer: attribution.referrerHost,
      utmSource: attribution.source,
      utmMedium: attribution.utmMedium,
      utmCampaign: attribution.utmCampaign,
      entryPage: path || "/",
      exitPage: path || "/",
    },
  });
}

export async function claimSessionEngagementAlert(
  prisma,
  { visitorId, sessionId, category, baseProperties, emailConfigured, now = new Date() }
) {
  const [lockHigh, lockLow] = computeSessionLockPair(sessionId);
  const nowIso = now.toISOString();

  return prisma.$transaction(async (tx) => {
    if (typeof tx.$executeRaw === "function") {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${lockHigh}::int4, ${lockLow}::int4)`;
    }

    const existing = await tx.event.findFirst({
      where: { sessionId, name: "engaged" },
      orderBy: { createdAt: "asc" },
    });

    if (!existing) {
      const initialStatus = emailConfigured ? "pending" : "unconfigured";
      const properties = {
        ...baseProperties,
        alertStatus: initialStatus,
        alertAttempts: emailConfigured ? 1 : 0,
        alertUpdatedAt: nowIso,
      };
      const created = await tx.event.create({
        data: {
          visitorId,
          sessionId,
          name: "engaged",
          category,
          properties,
        },
      });
      return {
        event: created,
        shouldSend: emailConfigured,
        alertStatus: initialStatus,
        duplicate: false,
      };
    }

    const prevProps = asPlainObject(existing.properties);
    const prevStatus = typeof prevProps.alertStatus === "string" ? prevProps.alertStatus : "sent";
    const prevAttempts = Number.isFinite(Number(prevProps.alertAttempts))
      ? Number(prevProps.alertAttempts)
      : 1;

    if (prevStatus === "sent" || prevStatus === "pending") {
      return {
        event: existing,
        shouldSend: false,
        alertStatus: prevStatus,
        duplicate: true,
      };
    }

    const canRetry =
      emailConfigured &&
      prevAttempts < MAX_ALERT_ATTEMPTS &&
      (prevStatus === "failed" || prevStatus === "unconfigured");

    if (!canRetry) {
      return {
        event: existing,
        shouldSend: false,
        alertStatus: prevStatus,
        duplicate: true,
      };
    }

    const nextProps = {
      ...prevProps,
      alertStatus: "pending",
      alertAttempts: prevAttempts + 1,
      alertUpdatedAt: nowIso,
    };
    delete nextProps.alertError;

    const updated = await tx.event.update({
      where: { id: existing.id },
      data: { properties: nextProps },
    });

    return {
      event: updated,
      shouldSend: true,
      alertStatus: "pending",
      duplicate: false,
    };
  });
}

export async function deliverSessionAlert({
  prisma,
  sendVisitorAlert,
  event,
  session,
  visitor,
  fallbackPath,
  now = () => new Date(),
}) {
  const baseProps = asPlainObject(event?.properties);

  const persistStatus = async (status, errorCode = null) => {
    const nextProps = {
      ...baseProps,
      alertStatus: status,
      alertUpdatedAt: now().toISOString(),
    };
    if (status === "failed" && errorCode) {
      nextProps.alertError = errorCode;
    } else {
      delete nextProps.alertError;
    }

    try {
      await prisma.event.update({
        where: { id: event.id },
        data: { properties: nextProps },
      });
    } catch (updateError) {
      console.error("[Track] Failed to persist alertStatus:", {
        code: updateError?.code || "db_update_failed",
      });
    }
  };

  try {
    const [pageViews, events, sessionCount] = await Promise.all([
      prisma.pageView.findMany({
        where: { sessionId: session.id },
        orderBy: { viewedAt: "asc" },
        take: 25,
      }),
      prisma.event.findMany({
        where: { sessionId: session.id },
        orderBy: { createdAt: "asc" },
        take: 25,
      }),
      typeof prisma.session.count === "function"
        ? prisma.session.count({ where: { visitorId: visitor.id } })
        : Promise.resolve(1),
    ]);

    const pages = pageViews.map((pv) => pv.path).filter(Boolean);
    if (pages.length === 0) {
      pages.push(session.entryPage || fallbackPath || "/");
    }

    const actions = events
      .filter((ev) => ev.name && ev.name !== "engaged")
      .map((ev) => ({
        name: ev.name,
        target: asPlainObject(ev.properties).target || null,
      }));

    const source = session.utmSource || baseProps.source || "direct";
    const result = await sendVisitorAlert(source, {
      device: visitor.device,
      browser: visitor.browser,
      os: visitor.os,
      country: visitor.country,
      region: visitor.region,
      city: visitor.city,
      path: session.exitPage || fallbackPath || session.entryPage || "/",
      entryPage: session.entryPage || fallbackPath || "/",
      referrerHost: session.referrer || null,
      utmMedium: session.utmMedium || null,
      utmCampaign: session.utmCampaign || null,
      pages,
      actions,
      isReturning: sessionCount > 1,
      sessionId: session.id,
      timestamp: now(),
    });

    const finalStatus =
      result?.status === "sent" || result?.status === "unconfigured" || result?.status === "failed"
        ? result.status
        : result?.success
          ? "sent"
          : "failed";

    await persistStatus(finalStatus, result?.errorCode || null);
    return { status: finalStatus };
  } catch (error) {
    console.error("[Track] Visitor alert delivery error:", {
      code: error?.code || "delivery_exception",
    });
    await persistStatus("failed", "delivery_exception");
    return { status: "failed" };
  }
}

function defaultScheduleAfter(afterFn, task) {
  if (typeof afterFn === "function") {
    try {
      afterFn(task);
      return;
    } catch {
      // Fallback if called outside Next.js request scope (e.g., direct invocation in scripts/tests)
    }
  }
  Promise.resolve()
    .then(task)
    .catch((err) => {
      console.error("[Track] Background task error:", { code: err?.code || "bg_error" });
    });
}

async function readJsonBodyWithLimit(request) {
  const contentLengthHeader = request?.headers?.get?.("content-length");
  if (contentLengthHeader) {
    const declared = Number(contentLengthHeader);
    if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) {
      return { ok: false, status: 413, error: "Payload too large" };
    }
  }

  let rawText;
  try {
    if (typeof request.text === "function") {
      rawText = await request.text();
    } else {
      const json = await request.json();
      rawText = JSON.stringify(json ?? {});
    }
  } catch {
    return { ok: false, status: 400, error: "Invalid request body" };
  }

  if (Buffer.byteLength(rawText, "utf8") > MAX_BODY_BYTES) {
    return { ok: false, status: 413, error: "Payload too large" };
  }

  if (!rawText.trim()) {
    return { ok: false, status: 400, error: "Invalid request body" };
  }

  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, status: 400, error: "Invalid request body" };
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false, status: 400, error: "Invalid request body" };
  }

  return { ok: true, body: parsed };
}

export function createTrackHandler({
  prisma,
  sendVisitorAlert,
  isEmailConfigured,
  afterFn = null,
  scheduleAfter = null,
  ipRateLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 60, maxKeys: 2000 }),
  fpRateLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 40, maxKeys: 2000 }),
  now = () => new Date(),
  env = process.env,
} = {}) {
  const runAfter =
    typeof scheduleAfter === "function"
      ? scheduleAfter
      : (task) => defaultScheduleAfter(afterFn, task);

  return async function POST(request) {
    try {
      const parsedBody = await readJsonBodyWithLimit(request);
      if (!parsedBody.ok) {
        return Response.json(
          { error: parsedBody.error },
          { status: parsedBody.status }
        );
      }

      const body = parsedBody.body;

      // 1. Suppress admin visits (auth cookie, /admin path, or /admin referer)
      if (isAdminRequest(request, body.path, env)) {
        return Response.json({ success: true, ignored: true });
      }

      // 2. Suppress known bots, headless browsers, scripts, and link previews
      if (isBotRequest(request, body)) {
        return Response.json({ success: true, ignored: true });
      }

      // 3. Server-set _afp cookie fingerprint ONLY (never trust body.fingerprint)
      const fingerprint = sanitizeFingerprint(request.cookies?.get?.("_afp")?.value);
      if (!fingerprint) {
        return Response.json({ error: "Missing fingerprint" }, { status: 400 });
      }

      // 4. Bounded rate limiting (per IP and per fingerprint)
      const clientIp = getClientIp(request.headers);
      const ipLimit = clientIp ? ipRateLimiter.consume(`ip:${clientIp}`) : { allowed: true };
      if (!ipLimit.allowed) {
        return Response.json(
          { error: "Too many requests" },
          {
            status: 429,
            headers: { "Retry-After": String(ipLimit.retryAfterSeconds) },
          }
        );
      }

      const fpLimit = fpRateLimiter.consume(`fp:${fingerprint}`);
      if (!fpLimit.allowed) {
        return Response.json(
          { error: "Too many requests" },
          {
            status: 429,
            headers: { "Retry-After": String(fpLimit.retryAfterSeconds) },
          }
        );
      }

      // 5. Validate request type & fields
      const type = body.type;
      if (type !== "pageview" && type !== "event") {
        return Response.json({ error: "Invalid tracking type" }, { status: 400 });
      }

      const pathResult = sanitizePath(body.path, { required: type === "pageview" });
      if (!pathResult.ok) {
        return Response.json({ error: pathResult.error }, { status: 400 });
      }
      const safePath = pathResult.value;

      if (safePath && isAdminRequest(request, safePath, env)) {
        return Response.json({ success: true, ignored: true });
      }

      let eventName = null;
      let eventCategory = null;
      let eventProperties = {};

      if (type === "event") {
        if (typeof body.eventName !== "string" || !ALLOWED_EVENT_NAMES.has(body.eventName)) {
          return Response.json({ error: "Invalid event name" }, { status: 400 });
        }
        eventName = body.eventName;

        const propsResult = sanitizeEventProperties(body.eventProperties);
        if (!propsResult.ok) {
          return Response.json({ error: propsResult.error }, { status: 400 });
        }
        eventProperties = propsResult.value;
        eventCategory = sanitizeEventCategory(body.eventCategory, eventName);
      }

      const userAgent = request.headers?.get?.("user-agent") || "";
      const meta = sanitizeClientMeta(
        { device: body.device, browser: body.browser, os: body.os },
        userAgent
      );
      const geo = extractGeoFromHeaders(request.headers);
      const ownHosts = getOwnHosts(request);
      const attribution = resolveAttribution({
        utmSource: body.utmSource,
        ref: body.ref,
        utmMedium: body.utmMedium,
        utmCampaign: body.utmCampaign,
        referrer: body.referrer,
        ownHosts,
      });

      const currentNow = now();

      // 6. Upsert visitor and resolve/create session (attributing new source on repeat visit)
      const visitor = await upsertVisitor(prisma, {
        fingerprint,
        geo,
        meta,
        now: currentNow,
      });

      const session = await getOrCreateSession(prisma, visitor.id, {
        type,
        attribution,
        path: safePath,
        now: currentNow,
      });

      // 7. Persist pageview or event
      if (type === "pageview") {
        const title = sanitizeTitle(body.title);
        const duration = sanitizeInt(body.duration, 0, 86_400);
        const scrollDepth = sanitizeInt(body.scrollDepth, 0, 100);

        await prisma.pageView.create({
          data: {
            visitorId: visitor.id,
            sessionId: session.id,
            path: safePath || "/",
            title,
            duration,
            scrollDepth,
          },
        });

        await prisma.session.update({
          where: { id: session.id },
          data: { exitPage: safePath || "/" },
        });

        return Response.json({ success: true });
      }

      if (eventName === "engaged") {
        const configured = Boolean(isEmailConfigured(env));
        const baseProperties = {
          ...eventProperties,
          ...(safePath ? { path: safePath } : {}),
          source: session.utmSource || attribution.source || "direct",
        };

        const claim = await claimSessionEngagementAlert(prisma, {
          visitorId: visitor.id,
          sessionId: session.id,
          category: eventCategory,
          baseProperties,
          emailConfigured: configured,
          now: currentNow,
        });

        if (claim.shouldSend) {
          runAfter(() =>
            deliverSessionAlert({
              prisma,
              sendVisitorAlert,
              event: claim.event,
              session,
              visitor,
              fallbackPath: safePath,
              now,
            })
          );
        }

        return Response.json({
          success: true,
          alertStatus: claim.alertStatus,
        });
      }

      const storedProperties = {
        ...eventProperties,
        ...(safePath ? { path: safePath } : {}),
      };

      await prisma.event.create({
        data: {
          visitorId: visitor.id,
          sessionId: session.id,
          name: eventName,
          category: eventCategory,
          properties: Object.keys(storedProperties).length > 0 ? storedProperties : undefined,
        },
      });

      return Response.json({ success: true });
    } catch (error) {
      console.error("Analytics tracking error:", { code: error?.code || "internal_error" });
      return Response.json({ error: "Internal error" }, { status: 500 });
    }
  };
}
