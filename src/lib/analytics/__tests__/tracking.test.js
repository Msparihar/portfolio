import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { botFromAgent, botSignal } from "../bots.js";
import {
  extractReferrerHost,
  resolveAttribution,
  sanitizeEventProperties,
  sanitizePath,
  shouldStartNewSession,
} from "../normalize.js";
import { createRateLimiter } from "../rate-limit.js";
import { createTrackHandler } from "../track-handler.js";
import { isEmailConfigured, sendContactMessage, sendVisitorAlert } from "../../email.js";

function createMockRequest({
  body = {},
  rawBody = null,
  cookies = {},
  headers = {},
} = {}) {
  const headerMap = new Map(
    Object.entries({
      "user-agent":
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
      "x-forwarded-for": "203.0.113.42",
      host: "manishsingh.tech",
      ...headers,
    }).map(([k, v]) => [k.toLowerCase(), v])
  );

  const cookieMap = new Map(Object.entries(cookies));
  const serialized = rawBody !== null ? rawBody : JSON.stringify(body);

  return {
    headers: {
      get(name) {
        return headerMap.get(String(name).toLowerCase()) ?? null;
      },
    },
    cookies: {
      get(name) {
        if (!cookieMap.has(name)) return undefined;
        return { name, value: cookieMap.get(name) };
      },
    },
    async text() {
      return serialized;
    },
    async json() {
      return JSON.parse(serialized);
    },
  };
}

function createMockPrisma() {
  let seq = 1;
  const nextId = (prefix) => `${prefix}_${seq++}`;

  const visitors = [];
  const sessions = [];
  const pageViews = [];
  const events = [];
  const advisoryLocksAcquired = [];

  // Serialize transactions per advisory lock key to faithfully simulate pg_advisory_xact_lock
  let lockChain = Promise.resolve();

  const makeApi = (txLockSpy = null) => ({
    visitor: {
      async upsert({ where, update, create }) {
        const existing = visitors.find((v) => v.fingerprint === where.fingerprint);
        if (existing) {
          for (const [k, v] of Object.entries(update)) {
            if (v !== undefined) existing[k] = v;
          }
          return { ...existing };
        }
        const created = {
          id: nextId("vis"),
          firstSeenAt: new Date(),
          lastSeenAt: new Date(),
          ...create,
        };
        visitors.push(created);
        return { ...created };
      },
      async update({ where, data }) {
        const existing = visitors.find((v) => v.fingerprint === where.fingerprint);
        if (!existing) throw new Error("Visitor not found");
        for (const [k, v] of Object.entries(data)) {
          if (v !== undefined) existing[k] = v;
        }
        return { ...existing };
      },
    },
    session: {
      async findFirst({ where, orderBy }) {
        let matches = sessions.filter((s) => {
          if (where.visitorId && s.visitorId !== where.visitorId) return false;
          if (where.endedAt === null && s.endedAt !== null) return false;
          if (where.startedAt?.gte && s.startedAt < where.startedAt.gte) return false;
          return true;
        });
        if (orderBy?.startedAt === "desc") {
          matches = [...matches].sort((a, b) => b.startedAt - a.startedAt);
        }
        return matches[0] ? { ...matches[0] } : null;
      },
      async create({ data }) {
        const created = {
          id: nextId("ses"),
          startedAt: new Date(),
          endedAt: null,
          referrer: null,
          utmSource: null,
          utmMedium: null,
          utmCampaign: null,
          entryPage: null,
          exitPage: null,
          ...data,
        };
        sessions.push(created);
        return { ...created };
      },
      async update({ where, data }) {
        const existing = sessions.find((s) => s.id === where.id);
        if (!existing) throw new Error("Session not found");
        Object.assign(existing, data);
        return { ...existing };
      },
      async count({ where }) {
        return sessions.filter((s) => (!where?.visitorId || s.visitorId === where.visitorId))
          .length;
      },
    },
    pageView: {
      async create({ data }) {
        const created = { id: nextId("pv"), viewedAt: new Date(), ...data };
        pageViews.push(created);
        return { ...created };
      },
      async findMany({ where, take }) {
        const matches = pageViews.filter((p) => p.sessionId === where.sessionId);
        return matches.slice(0, take ?? matches.length).map((p) => ({ ...p }));
      },
    },
    event: {
      async findFirst({ where }) {
        const match = events.find(
          (e) =>
            (!where.sessionId || e.sessionId === where.sessionId) &&
            (!where.name || e.name === where.name)
        );
        return match ? { ...match, properties: match.properties ? { ...match.properties } : null } : null;
      },
      async findMany({ where, take }) {
        const matches = events.filter((e) => e.sessionId === where.sessionId);
        return matches
          .slice(0, take ?? matches.length)
          .map((e) => ({ ...e, properties: e.properties ? { ...e.properties } : null }));
      },
      async create({ data }) {
        const created = {
          id: nextId("evt"),
          createdAt: new Date(),
          ...data,
          properties: data.properties ? { ...data.properties } : null,
        };
        events.push(created);
        return { ...created, properties: created.properties ? { ...created.properties } : null };
      },
      async update({ where, data }) {
        const existing = events.find((e) => e.id === where.id);
        if (!existing) throw new Error("Event not found");
        Object.assign(existing, {
          ...data,
          properties: data.properties ? { ...data.properties } : null,
        });
        return { ...existing, properties: existing.properties ? { ...existing.properties } : null };
      },
    },
    async $executeRaw(strings, ...values) {
      if (txLockSpy) txLockSpy({ sql: strings.join("?"), values });
      advisoryLocksAcquired.push({ sql: strings.join("?"), values });
      return 1;
    },
  });

  const base = makeApi();
  return {
    ...base,
    visitors,
    sessions,
    pageViews,
    events,
    advisoryLocksAcquired,
    async $transaction(fn) {
      // Queue transactions sequentially to simulate Postgres advisory xact lock exclusion
      let release;
      const prev = lockChain;
      lockChain = new Promise((resolve) => {
        release = resolve;
      });
      await prev;
      try {
        return await fn(makeApi());
      } finally {
        release();
      }
    },
  };
}

describe("bot and link-preview detection", () => {
  it("detects link previews, crawlers, scripts, headless browsers, and prefetch headers", () => {
    assert.equal(botFromAgent("LinkedInBot/1.0 (compatible; Mozilla/5.0)"), "LinkedIn");
    assert.equal(botFromAgent("Slackbot-LinkExpanding 1.0"), "Slack");
    assert.equal(botFromAgent("WhatsApp/2.23.20.0"), "WhatsApp");
    assert.equal(botFromAgent("Twitterbot/1.0"), "X (Twitter)");
    assert.equal(botFromAgent("Mozilla/5.0 (compatible; Discordbot/2.0)"), "Discord");
    assert.equal(botFromAgent("curl/8.6.0"), "Script");
    assert.equal(botFromAgent("Mozilla/5.0 HeadlessChrome/129.0"), "Headless browser");

    assert.equal(botSignal({ userAgent: "" }).signal, "empty_agent");
    assert.equal(
      botSignal({
        userAgent: "Mozilla/5.0 Chrome/130.0.0.0 Safari/537.36",
        webdriver: true,
      }).signal,
      "automation"
    );
    assert.equal(
      botSignal({
        userAgent: "Mozilla/5.0 Chrome/130.0.0.0 Safari/537.36",
        headers: { "sec-purpose": "prefetch" },
      }).signal,
      "preview"
    );
    assert.equal(
      botSignal({
        userAgent:
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36",
      }).signal,
      null
    );
  });
});

describe("source normalization and private URL stripping", () => {
  it("normalizes short aliases, custom safe campaign sources, and referrer hosts", () => {
    assert.equal(resolveAttribution({ utmSource: "ln" }).source, "linkedin");
    assert.equal(resolveAttribution({ ref: "LinkedIn" }).source, "linkedin");
    assert.equal(resolveAttribution({ utmSource: "tw" }).source, "twitter");
    assert.equal(resolveAttribution({ utmSource: "X" }).source, "twitter");
    assert.equal(resolveAttribution({ utmSource: "twitter" }).source, "twitter");
    assert.equal(resolveAttribution({ utmSource: "gh" }).source, "github");
    assert.equal(resolveAttribution({ utmSource: "cv" }).source, "resume");
    assert.equal(resolveAttribution({ utmSource: "em" }).source, "email");
    assert.equal(resolveAttribution({ utmSource: "bl" }).source, "blog");
    assert.equal(resolveAttribution({ utmSource: "yc_demo-2026" }).source, "yc_demo-2026");

    // Unsafe campaign injection ignored -> falls back to referrer or direct
    assert.equal(
      resolveAttribution({ utmSource: "evil\r\nBcc:a@b.com" }).source,
      "direct"
    );
    assert.equal(
      resolveAttribution({ utmSource: "https://evil.com/?secret=1" }).source,
      "direct"
    );

    // Referrer host inference without ever storing full URL/query
    const fromTco = resolveAttribution({
      referrer: "https://t.co/abc123?private_token=secret",
    });
    assert.equal(fromTco.source, "twitter");
    assert.equal(fromTco.referrerHost, "t.co");

    const fromLnkd = resolveAttribution({
      referrer: "https://lnkd.in/eXYZ?trk=private_msg",
    });
    assert.equal(fromLnkd.source, "linkedin");
    assert.equal(fromLnkd.referrerHost, "lnkd.in");

    const fromGmail = resolveAttribution({
      referrer: "https://mail.google.com/mail/u/0/#inbox/FMfcgzSECRET?projector=1",
    });
    assert.equal(fromGmail.source, "email");
    assert.equal(fromGmail.referrerHost, "mail.google.com");

    const fromAndroidLn = resolveAttribution({
      referrer: "android-app://com.linkedin.android/",
    });
    assert.equal(fromAndroidLn.source, "linkedin");
    assert.equal(fromAndroidLn.referrerHost, "linkedin.com");

    const fromExternal = resolveAttribution({
      referrer: "https://www.acme.dev/private/page?key=123",
    });
    assert.equal(fromExternal.source, "acme.dev");
    assert.equal(fromExternal.referrerHost, "acme.dev");

    // Self-referrer and private/localhost referrers become direct
    assert.equal(
      extractReferrerHost("https://manishsingh.tech/?ref=ln"),
      null
    );
    assert.equal(extractReferrerHost("http://localhost:3000/test"), null);
    assert.equal(extractReferrerHost("http://192.168.1.5/internal"), null);
  });

  it("validates safe paths and strips private query parameters", () => {
    assert.deepEqual(sanitizePath("/"), { ok: true, value: "/" });
    assert.deepEqual(sanitizePath("/#work"), { ok: true, value: "/#work" });
    assert.deepEqual(sanitizePath("/#project/stt-go"), {
      ok: true,
      value: "/#project/stt-go",
    });
    assert.deepEqual(sanitizePath("/#project/next.js"), {
      ok: true,
      value: "/#project/next.js",
    });
    assert.deepEqual(sanitizePath("/?os=ghibli"), {
      ok: true,
      value: "/?os=ghibli",
    });
    assert.deepEqual(sanitizePath("/?os=ghibli&token=secret123&email=a@b.com#work"), {
      ok: true,
      value: "/?os=ghibli#work",
    });

    assert.equal(sanitizePath("//evil.com/phish").ok, false);
    assert.equal(sanitizePath("javascript:alert(1)").ok, false);
    assert.equal(sanitizePath("/#work\r\nBcc:evil@x.com").ok, false);
    assert.equal(sanitizePath("/../etc/passwd").ok, false);
  });

  it("restricts eventProperties to sanitized short target identifiers only", () => {
    assert.deepEqual(sanitizeEventProperties(undefined), { ok: true, value: {} });
    assert.deepEqual(sanitizeEventProperties({ target: "stt-go" }), {
      ok: true,
      value: { target: "stt-go" },
    });
    assert.deepEqual(sanitizeEventProperties({ target: "#work" }), {
      ok: true,
      value: { target: "work" },
    });
    assert.equal(sanitizeEventProperties({ target: "stt-go", extra: "bad" }).ok, false);
    assert.equal(sanitizeEventProperties({ target: "user@example.com" }).ok, false);
    assert.equal(sanitizeEventProperties({ target: "https://example.com" }).ok, false);
    assert.equal(sanitizeEventProperties({ target: "javascript:alert(1)" }).ok, false);
    assert.equal(sanitizeEventProperties({ target: "free text input" }).ok, false);
  });

  it("detects new source on repeat visit without false SPA splits", () => {
    const directSession = { utmSource: "direct", referrer: null, utmCampaign: null, utmMedium: null };
    assert.equal(
      shouldStartNewSession(directSession, resolveAttribution({ utmSource: "ln" })),
      true
    );
    assert.equal(
      shouldStartNewSession(directSession, resolveAttribution({ referrer: "https://t.co/xyz" })),
      true
    );

    // Campaign landing with t.co referrer followed by SPA nav keeping document.referrer=t.co
    const campaignSession = {
      utmSource: "producthunt",
      referrer: "t.co",
      utmCampaign: "launch",
      utmMedium: null,
    };
    assert.equal(
      shouldStartNewSession(
        campaignSession,
        resolveAttribution({ referrer: "https://t.co/xyz" })
      ),
      false
    );
  });
});

describe("bounded rate limiter", () => {
  it("enforces request limits and bounds tracked key memory", () => {
    let clock = 1_000_000;
    const limiter = createRateLimiter({
      windowMs: 60_000,
      maxRequests: 2,
      maxKeys: 3,
      now: () => clock,
    });

    assert.equal(limiter.consume("a").allowed, true);
    assert.equal(limiter.consume("a").allowed, true);
    const blocked = limiter.consume("a");
    assert.equal(blocked.allowed, false);
    assert.ok(blocked.retryAfterSeconds >= 1);

    // Fill beyond maxKeys -> size never exceeds maxKeys
    limiter.consume("b");
    limiter.consume("c");
    limiter.consume("d");
    assert.ok(limiter.size() <= 3);

    // Window expiry resets allowance
    clock += 61_000;
    assert.equal(limiter.consume("a").allowed, true);
  });
});

describe("track route handler", () => {
  it("uses server _afp cookie fingerprint only and ignores body.fingerprint", async () => {
    const prisma = createMockPrisma();
    const handler = createTrackHandler({
      prisma,
      sendVisitorAlert: async () => ({ success: true, status: "sent" }),
      isEmailConfigured: () => false,
    });

    const missingCookieRes = await handler(
      createMockRequest({
        body: { type: "pageview", path: "/", fingerprint: "spoofed_fp" },
      })
    );
    assert.equal(missingCookieRes.status, 400);
    assert.equal(prisma.visitors.length, 0);

    const validRes = await handler(
      createMockRequest({
        body: { type: "pageview", path: "/", fingerprint: "spoofed_fp", country: "FAKE" },
        cookies: { _afp: "serverfp123" },
        headers: { "cf-ipcountry": "IN", "cf-ipcity": "Bengaluru" },
      })
    );
    assert.equal(validRes.status, 200);
    assert.equal(prisma.visitors.length, 1);
    assert.equal(prisma.visitors[0].fingerprint, "serverfp123");
    assert.equal(prisma.visitors[0].country, "IN");
    assert.equal(prisma.visitors[0].city, "Bengaluru");
  });

  it("suppresses bots, link previews, and admin visits with zero DB writes or alerts", async () => {
    const prisma = createMockPrisma();
    let alertsSent = 0;
    const handler = createTrackHandler({
      prisma,
      sendVisitorAlert: async () => {
        alertsSent += 1;
        return { success: true, status: "sent" };
      },
      isEmailConfigured: () => true,
      env: { ANALYTICS_PASSWORD: "super-secret-password" },
    });

    const botRes = await handler(
      createMockRequest({
        body: { type: "event", eventName: "engaged", path: "/" },
        cookies: { _afp: "botfp" },
        headers: { "user-agent": "LinkedInBot/1.0" },
      })
    );
    assert.equal(botRes.status, 200);
    assert.equal((await botRes.json()).ignored, true);

    const adminCookieRes = await handler(
      createMockRequest({
        body: { type: "event", eventName: "engaged", path: "/" },
        cookies: { _afp: "ownerfp", analytics_auth: "super-secret-password" },
      })
    );
    assert.equal(adminCookieRes.status, 200);
    assert.equal((await adminCookieRes.json()).ignored, true);

    const adminPathRes = await handler(
      createMockRequest({
        body: { type: "pageview", path: "/admin/analytics" },
        cookies: { _afp: "visitorfp" },
      })
    );
    assert.equal(adminPathRes.status, 200);
    assert.equal((await adminPathRes.json()).ignored, true);

    assert.equal(prisma.visitors.length, 0);
    assert.equal(prisma.events.length, 0);
    assert.equal(alertsSent, 0);
  });

  it("sends owner alert once per session on engaged via after(), race-safe across concurrent requests, and updates alertStatus", async () => {
    const prisma = createMockPrisma();
    const afterTasks = [];
    const sentAlerts = [];

    const handler = createTrackHandler({
      prisma,
      sendVisitorAlert: async (source, data) => {
        sentAlerts.push({ source, data });
        return { success: true, status: "sent", messageId: "msg_1" };
      },
      isEmailConfigured: () => true,
      scheduleAfter: (task) => {
        afterTasks.push(task());
      },
    });

    // 1. Pageview from Direct -> NO alert sent
    const pvRes = await handler(
      createMockRequest({
        body: { type: "pageview", path: "/?os=ghibli&secret=hide" },
        cookies: { _afp: "human_fp_1" },
      })
    );
    assert.equal(pvRes.status, 200);
    assert.equal(afterTasks.length, 0);
    assert.equal(prisma.pageViews[0].path, "/?os=ghibli");

    // 2. Non-engaged interaction event -> stored cleanly, NO alert yet
    const projRes = await handler(
      createMockRequest({
        body: {
          type: "event",
          eventName: "project_open",
          path: "/#project/stt-go",
          eventProperties: { target: "stt-go" },
        },
        cookies: { _afp: "human_fp_1" },
      })
    );
    assert.equal(projRes.status, 200);
    assert.equal(afterTasks.length, 0);

    // 3. Two concurrent engaged events -> atomic advisory lock ensures only ONE email & ONE engaged row
    const [engRes1, engRes2] = await Promise.all([
      handler(
        createMockRequest({
          body: { type: "event", eventName: "engaged", path: "/#work" },
          cookies: { _afp: "human_fp_1" },
        })
      ),
      handler(
        createMockRequest({
          body: { type: "event", eventName: "engaged", path: "/#work" },
          cookies: { _afp: "human_fp_1" },
        })
      ),
    ]);

    assert.equal(engRes1.status, 200);
    assert.equal(engRes2.status, 200);
    assert.equal((await engRes1.json()).alertStatus, "pending");
    assert.equal((await engRes2.json()).alertStatus, "pending");
    assert.equal(afterTasks.length, 1);
    assert.ok(prisma.advisoryLocksAcquired.length >= 2);

    await Promise.all(afterTasks);

    assert.equal(sentAlerts.length, 1);
    assert.equal(sentAlerts[0].source, "direct");
    assert.deepEqual(sentAlerts[0].data.pages, ["/?os=ghibli"]);
    assert.deepEqual(sentAlerts[0].data.actions, [{ name: "project_open", target: "stt-go" }]);

    const engagedEvents = prisma.events.filter((e) => e.name === "engaged");
    assert.equal(engagedEvents.length, 1);
    assert.equal(engagedEvents[0].properties.alertStatus, "sent");

    // 4. Subsequent engaged in same session -> NO duplicate email
    const engRes3 = await handler(
      createMockRequest({
        body: { type: "event", eventName: "engaged", path: "/#work" },
        cookies: { _afp: "human_fp_1" },
      })
    );
    assert.equal((await engRes3.json()).alertStatus, "sent");
    assert.equal(sentAlerts.length, 1);
  });

  it("attributes a new source on repeat visit within 30 minutes and sends a separate alert if engaged", async () => {
    const prisma = createMockPrisma();
    const afterTasks = [];
    const sentAlerts = [];

    const handler = createTrackHandler({
      prisma,
      sendVisitorAlert: async (source, data) => {
        sentAlerts.push({ source, data });
        return { success: true, status: "sent" };
      },
      isEmailConfigured: () => true,
      scheduleAfter: (task) => {
        afterTasks.push(task());
      },
    });

    // First visit: direct
    await handler(
      createMockRequest({
        body: { type: "pageview", path: "/" },
        cookies: { _afp: "repeat_fp" },
      })
    );
    await handler(
      createMockRequest({
        body: { type: "event", eventName: "engaged", path: "/" },
        cookies: { _afp: "repeat_fp" },
      })
    );
    await Promise.all(afterTasks);
    assert.equal(prisma.sessions.length, 1);
    assert.equal(prisma.sessions[0].utmSource, "direct");
    assert.equal(sentAlerts.length, 1);

    // Repeat visit within 30 minutes arriving from LinkedIn shortlink
    await handler(
      createMockRequest({
        body: {
          type: "pageview",
          path: "/",
          utmSource: "ln",
          referrer: "https://lnkd.in/secret-path?trk=123",
        },
        cookies: { _afp: "repeat_fp" },
      })
    );
    assert.equal(prisma.sessions.length, 2);
    assert.ok(prisma.sessions[0].endedAt instanceof Date);
    assert.equal(prisma.sessions[1].utmSource, "linkedin");
    assert.equal(prisma.sessions[1].referrer, "lnkd.in");

    await handler(
      createMockRequest({
        body: { type: "event", eventName: "engaged", path: "/" },
        cookies: { _afp: "repeat_fp" },
      })
    );
    await Promise.all(afterTasks);
    assert.equal(sentAlerts.length, 2);
    assert.equal(sentAlerts[1].source, "linkedin");
    assert.equal(sentAlerts[1].data.referrerHost, "lnkd.in");
    assert.equal(sentAlerts[1].data.isReturning, true);
  });

  it("records honest alertStatus for unconfigured and failed deliveries (with bounded retry)", async () => {
    // Unconfigured case
    const prismaUnconf = createMockPrisma();
    const unconfHandler = createTrackHandler({
      prisma: prismaUnconf,
      sendVisitorAlert: async () => {
        throw new Error("Should not be called when unconfigured");
      },
      isEmailConfigured: () => false,
    });

    const unconfRes = await unconfHandler(
      createMockRequest({
        body: { type: "event", eventName: "engaged", path: "/" },
        cookies: { _afp: "fp_unconf" },
      })
    );
    assert.equal(unconfRes.status, 200);
    assert.equal((await unconfRes.json()).alertStatus, "unconfigured");
    assert.equal(prismaUnconf.events[0].properties.alertStatus, "unconfigured");

    // Failed case followed by one retry succeeding
    const prismaFail = createMockPrisma();
    const afterTasks = [];
    let attempt = 0;

    const failHandler = createTrackHandler({
      prisma: prismaFail,
      sendVisitorAlert: async () => {
        attempt += 1;
        if (attempt === 1) {
          return { success: false, status: "failed", errorCode: "econnrefused" };
        }
        return { success: true, status: "sent", messageId: "msg_retry_ok" };
      },
      isEmailConfigured: () => true,
      scheduleAfter: (task) => {
        afterTasks.push(task());
      },
    });

    await failHandler(
      createMockRequest({
        body: { type: "event", eventName: "engaged", path: "/" },
        cookies: { _afp: "fp_fail" },
      })
    );
    await Promise.all(afterTasks);
    assert.equal(prismaFail.events[0].properties.alertStatus, "failed");
    assert.equal(prismaFail.events[0].properties.alertError, "econnrefused");

    // Second engaged retries and succeeds honestly
    await failHandler(
      createMockRequest({
        body: { type: "event", eventName: "engaged", path: "/" },
        cookies: { _afp: "fp_fail" },
      })
    );
    await Promise.all(afterTasks);
    assert.equal(prismaFail.events.length, 1);
    assert.equal(prismaFail.events[0].properties.alertStatus, "sent");
    assert.equal(prismaFail.events[0].properties.alertError, undefined);
  });

  it("rejects arbitrary payloads, disallowed events, oversized bodies, and rate-limit abuse", async () => {
    const prisma = createMockPrisma();
    const handler = createTrackHandler({
      prisma,
      sendVisitorAlert: async () => ({ success: true, status: "sent" }),
      isEmailConfigured: () => false,
      ipRateLimiter: createRateLimiter({ windowMs: 60_000, maxRequests: 3, maxKeys: 100 }),
      fpRateLimiter: createRateLimiter({ windowMs: 60_000, maxRequests: 3, maxKeys: 100 }),
    });

    const badEvent = await handler(
      createMockRequest({
        body: { type: "event", eventName: "arbitrary_evil_event", path: "/" },
        cookies: { _afp: "fp_abuse" },
      })
    );
    assert.equal(badEvent.status, 400);

    const badProps = await handler(
      createMockRequest({
        body: {
          type: "event",
          eventName: "contact_click",
          path: "/",
          eventProperties: { target: "email", userTyped: "secret" },
        },
        cookies: { _afp: "fp_abuse" },
      })
    );
    assert.equal(badProps.status, 400);

    const hugeBody = await handler(
      createMockRequest({
        rawBody: JSON.stringify({ type: "pageview", path: "/", pad: "x".repeat(9000) }),
        cookies: { _afp: "fp_abuse" },
      })
    );
    assert.equal(hugeBody.status, 413);

    // 3rd request passes rate limit, 4th triggers 429
    const okRes = await handler(
      createMockRequest({
        body: { type: "pageview", path: "/" },
        cookies: { _afp: "fp_abuse" },
      })
    );
    assert.equal(okRes.status, 200);

    const limitedRes = await handler(
      createMockRequest({
        body: { type: "pageview", path: "/" },
        cookies: { _afp: "fp_abuse" },
      })
    );
    assert.equal(limitedRes.status, 429);
    assert.ok(limitedRes.headers.get("retry-after"));
  });

  it("accepts all 8 allowlisted event names with sanitized target and safe path", async () => {
    const prisma = createMockPrisma();
    const handler = createTrackHandler({
      prisma,
      sendVisitorAlert: async () => ({ success: true, status: "sent" }),
      isEmailConfigured: () => false,
    });

    const eventsToSend = [
      ["section_view", "/#work", { target: "work" }],
      ["project_open", "/#project/stt-go", { target: "stt-go" }],
      ["external_click", "/#work", { target: "github" }],
      ["resume_request", "/#resume", { target: "resume" }],
      ["ghibli_open", "/?os=ghibli", { target: "ghibli" }],
      ["ghibli_exit", "/", { target: "desktop" }],
      ["contact_click", "/#contact", { target: "email" }],
      ["engaged", "/#work", undefined],
    ];

    for (const [eventName, path, eventProperties] of eventsToSend) {
      const res = await handler(
        createMockRequest({
          body: { type: "event", eventName, path, eventProperties },
          cookies: { _afp: "fp_all_events" },
        })
      );
      assert.equal(res.status, 200, `Expected 200 for ${eventName}`);
    }

    assert.equal(prisma.events.length, 8);
    const engaged = prisma.events.find((e) => e.name === "engaged");
    assert.equal(engaged.properties.alertStatus, "unconfigured");
  });
});

describe("email delivery security and contact/resume preservation", () => {
  const mockEnv = {
    SMTP_SERVER: "smtp.example.test",
    SMTP_PORT: "587",
    EMAIL: "noreply@example.test",
    EMAIL_PASSWORD: "test-password",
    EMAIL_RECIPIENT: "owner@example.test",
  };

  it("sanitizes headers, escapes HTML, never relays to visitors, and verifies SMTP acceptance", async () => {
    assert.equal(isEmailConfigured({}), false);
    assert.equal(isEmailConfigured(mockEnv), true);

    const sentPayloads = [];
    let closed = false;
    const mockCreateTransport = () => ({
      async sendMail(mail) {
        sentPayloads.push(mail);
        return {
          accepted: ["owner@example.test"],
          rejected: [],
          messageId: "<test-id@example.test>",
        };
      },
      close() {
        closed = true;
      },
    });

    const result = await sendVisitorAlert(
      "linkedin\r\nBcc: attacker@evil.test",
      {
        device: "desktop",
        browser: "Chrome",
        os: "macOS",
        country: "IN",
        city: "<script>alert(1)</script>",
        entryPage: "/?os=ghibli",
        referrerHost: "lnkd.in",
        pages: ["/?os=ghibli", "/#project/stt-go"],
        actions: [{ name: "project_open", target: "stt-go" }],
        email: "visitor@evil.test",
      },
      { env: mockEnv, createTransport: mockCreateTransport }
    );

    assert.equal(result.success, true);
    assert.equal(result.status, "sent");
    assert.equal(closed, true);
    assert.equal(sentPayloads.length, 1);

    const mail = sentPayloads[0];
    assert.equal(mail.to, "owner@example.test");
    assert.equal(mail.replyTo, undefined);
    assert.equal(mail.cc, undefined);
    assert.equal(mail.bcc, undefined);
    assert.equal(/[\r\n]/.test(mail.subject), false);
    assert.equal(mail.html.includes("<script>"), false);
    assert.equal(mail.html.includes("&lt;script&gt;"), true);
    assert.ok(mail.text.includes("project_open (stt-go)"));
  });

  it("reports honest failed status when SMTP rejects owner recipient", async () => {
    const result = await sendVisitorAlert(
      "direct",
      { path: "/" },
      {
        env: mockEnv,
        createTransport: () => ({
          async sendMail() {
            return { accepted: [], rejected: ["owner@example.test"] };
          },
          close() {},
        }),
      }
    );

    assert.equal(result.success, false);
    assert.equal(result.status, "failed");
    assert.equal(result.errorCode, "smtp_rejected");
  });

  it("preserves sendContactMessage for contact and resume-request flows with header protection", async () => {
    const sentPayloads = [];
    const mockCreateTransport = () => ({
      async sendMail(mail) {
        sentPayloads.push(mail);
        return { accepted: ["owner@example.test"], rejected: [] };
      },
      close() {},
    });

    const unconf = await sendContactMessage(
      { name: "Ada", email: "ada@example.com", subject: "Hi", message: "Hello" },
      { env: {}, createTransport: mockCreateTransport }
    );
    assert.equal(unconf.success, false);
    assert.equal(unconf.unconfigured, true);

    const injected = await sendContactMessage(
      {
        name: "Bad",
        email: "bad@example.com\r\nBcc: victim@example.com",
        subject: "Hi",
        message: "Test",
      },
      { env: mockEnv, createTransport: mockCreateTransport }
    );
    assert.equal(injected.success, false);
    assert.equal(sentPayloads.length, 0);

    const resumeOk = await sendContactMessage(
      {
        name: "",
        email: "recruiter@company.com",
        subject: "Résumé request\r\nX-Injected: yes",
        message: "Please review this request and share your résumé if appropriate.",
      },
      { env: mockEnv, createTransport: mockCreateTransport }
    );
    assert.equal(resumeOk.success, true);
    assert.equal(sentPayloads.length, 1);
    assert.equal(sentPayloads[0].replyTo, "recruiter@company.com");
    assert.equal(sentPayloads[0].to, "owner@example.test");
    assert.equal(/[\r\n]/.test(sentPayloads[0].subject), false);
  });
});
