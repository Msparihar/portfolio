import { describe, expect, test } from 'bun:test';
import {
  ANALYTICS_ENDPOINT,
  captureAttributionFromSearch,
  classifyLinkElement,
  createAnalyticsController,
  isAdminPath,
  isAutomatedOrBot,
  parseRouteState,
  parseUserAgent,
  sanitizeReferrer,
  sanitizeTarget,
  stripTrackingParamsFromUrl,
} from '../analyticsClient.js';

function createFakeEnv({
  href = 'https://manishsingh.tech/',
  referrer = '',
  userAgent = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
  webdriver = false,
  isMobile = false,
  framed = false,
  visibilityState = 'visible',
  prerendering = false,
  fetchImpl,
} = {}) {
  const listeners = new Map();
  const docListeners = new Map();
  let currentUrl = new URL(href);
  let historyState = { initial: true };
  const replaceCalls = [];
  const sentRequests = [];

  const add = (map, type, fn) => {
    if (!map.has(type)) map.set(type, new Set());
    map.get(type).add(fn);
  };
  const remove = (map, type, fn) => {
    map.get(type)?.delete(fn);
  };
  const emit = (map, type, event) => {
    for (const fn of [...(map.get(type) || [])]) {
      fn(event);
    }
  };

  const win = {
    location: {
      get href() {
        return currentUrl.href;
      },
      get origin() {
        return currentUrl.origin;
      },
      get pathname() {
        return currentUrl.pathname;
      },
      get search() {
        return currentUrl.search;
      },
      get hash() {
        return currentUrl.hash;
      },
    },
    history: {
      get state() {
        return historyState;
      },
      replaceState(state, _title, nextUrl) {
        historyState = state;
        currentUrl = new URL(String(nextUrl), currentUrl.origin);
        replaceCalls.push({ state, url: String(nextUrl) });
      },
      pushState(state, _title, nextUrl) {
        historyState = state;
        currentUrl = new URL(String(nextUrl), currentUrl.origin);
      },
    },
    matchMedia() {
      return { matches: isMobile };
    },
    addEventListener(type, fn) {
      add(listeners, type, fn);
    },
    removeEventListener(type, fn) {
      remove(listeners, type, fn);
    },
    dispatchEvent(event) {
      emit(listeners, event.type, event);
      return true;
    },
  };
  win.self = win;
  win.top = framed ? {} : win;

  const doc = {
    referrer,
    visibilityState,
    prerendering,
    addEventListener(type, fn) {
      add(docListeners, type, fn);
    },
    removeEventListener(type, fn) {
      remove(docListeners, type, fn);
    },
    dispatchEvent(event) {
      emit(docListeners, event.type, event);
      return true;
    },
  };

  const nav = {
    userAgent,
    webdriver,
  };

  const fakeFetch =
    fetchImpl ||
    (async (url, init) => {
      sentRequests.push({
        url,
        body: JSON.parse(init.body),
        keepalive: init.keepalive,
        credentials: init.credentials,
      });
      return { ok: true, status: 200, json: async () => ({ success: true }) };
    });

  let clock = 1000;
  const controller = createAnalyticsController({
    window: win,
    document: doc,
    navigator: nav,
    fetch: fakeFetch,
    now: () => clock,
  });

  return {
    win,
    doc,
    nav,
    controller,
    sentRequests,
    replaceCalls,
    setUrl(nextHref) {
      currentUrl = new URL(nextHref, currentUrl.origin);
    },
    advanceTime(ms) {
      clock += ms;
    },
  };
}

describe('analyticsClient pure helpers', () => {
  test('captures ref and utm params with ref precedence and rejects unsafe values', () => {
    expect(captureAttributionFromSearch('?ref=ln&utm_medium=bio&utm_campaign=q4')).toEqual({
      utmSource: 'ln',
      utmMedium: 'bio',
      utmCampaign: 'q4',
    });

    expect(captureAttributionFromSearch('?utm_source=tw&ref=gh')).toEqual({
      utmSource: 'gh',
      utmMedium: null,
      utmCampaign: null,
    });

    expect(captureAttributionFromSearch('?utm_source=custom_code-2026')).toEqual({
      utmSource: 'custom_code-2026',
      utmMedium: null,
      utmCampaign: null,
    });

    expect(captureAttributionFromSearch('?ref=user@example.com&utm_campaign=https://evil.test')).toEqual({
      utmSource: null,
      utmMedium: null,
      utmCampaign: null,
    });
  });

  test('strips only tracking params while preserving os, app, other params, and hash', () => {
    const cleaned = stripTrackingParamsFromUrl(
      'https://manishsingh.tech/?os=ghibli&app=terminal&ref=ln&utm_source=linkedin&utm_medium=bio&utm_campaign=spring&keep=1#work'
    );
    expect(cleaned).toEqual({
      changed: true,
      relativeUrl: '/?os=ghibli&app=terminal&keep=1#work',
    });

    expect(stripTrackingParamsFromUrl('https://manishsingh.tech/?ref=ln#project/stt-go')).toEqual({
      changed: true,
      relativeUrl: '/#project/stt-go',
    });

    expect(stripTrackingParamsFromUrl('https://manishsingh.tech/?ref=tw')).toEqual({
      changed: true,
      relativeUrl: '/',
    });

    expect(stripTrackingParamsFromUrl('https://manishsingh.tech/?os=ghibli#about')).toEqual({
      changed: false,
      relativeUrl: '/?os=ghibli#about',
    });
  });

  test('parses safe paths for Blue Horizon, projects, OS routes, and admin', () => {
    expect(parseRouteState('/', '', '')).toMatchObject({
      path: '/',
      mode: 'portfolio',
      section: null,
      projectSlug: null,
      isAdmin: false,
    });

    expect(parseRouteState('/', '', '#work')).toMatchObject({
      path: '/#work',
      mode: 'portfolio',
      section: 'work',
    });

    expect(parseRouteState('/', '', '#me')).toMatchObject({
      path: '/#about',
      section: 'about',
    });

    expect(parseRouteState('/', '', '#project/stt-go')).toMatchObject({
      path: '/#project/stt-go',
      projectSlug: 'stt-go',
      section: null,
    });

    // Unknown or unsafe project slug falls back safely to #work
    expect(parseRouteState('/', '', '#project/not-a-real-project@email.com')).toMatchObject({
      path: '/#work',
      section: 'work',
      projectSlug: null,
    });

    // Unrecognized query/hash values are never echoed into safe path
    expect(parseRouteState('/', '?email=a@b.com&token=secret', '#random-free-text')).toMatchObject({
      path: '/',
      section: null,
      projectSlug: null,
    });

    expect(parseRouteState('/', '?app=resume', '')).toMatchObject({
      path: '/#resume',
      section: 'resume',
    });

    expect(parseRouteState('/', '?os=ghibli', '', { isMobile: false })).toMatchObject({
      path: '/?os=ghibli',
      mode: 'os',
      world: 'ghibli',
    });

    expect(parseRouteState('/', '?os=ghibli&app=terminal', '', { isMobile: false })).toMatchObject({
      path: '/?os=ghibli&app=terminal',
      mode: 'os',
      world: 'ghibli',
    });

    // On mobile viewports, ?os=ghibli stays in portfolio mode
    expect(parseRouteState('/', '?os=ghibli', '', { isMobile: true })).toMatchObject({
      path: '/',
      mode: 'portfolio',
    });

    expect(parseRouteState('/admin/analytics', '', '')).toMatchObject({
      isAdmin: true,
    });
    expect(isAdminPath('/admin')).toBe(true);
    expect(isAdminPath('/admin/analytics')).toBe(true);
    expect(isAdminPath('/projects')).toBe(false);
  });

  test('sanitizes referrer, targets, user agents, and bots safely', () => {
    expect(
      sanitizeReferrer('https://www.linkedin.com/in/private-profile?token=123', 'https://manishsingh.tech')
    ).toBe('https://www.linkedin.com');
    expect(
      sanitizeReferrer('https://manishsingh.tech/#work', 'https://manishsingh.tech')
    ).toBeNull();
    expect(sanitizeReferrer('javascript:alert(1)', 'https://manishsingh.tech')).toBeNull();

    expect(sanitizeTarget('STT-Go Live!')).toBe('stt-go-live');
    expect(sanitizeTarget('user@example.com')).toBe('unknown');
    expect(sanitizeTarget('https://example.com/secret')).toBe('unknown');

    expect(
      parseUserAgent(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
      )
    ).toEqual({ device: 'mobile', browser: 'Safari', os: 'iOS' });

    expect(
      parseUserAgent(
        'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Mobile Safari/537.36'
      )
    ).toEqual({ device: 'mobile', browser: 'Chrome', os: 'Android' });

    expect(isAutomatedOrBot({ webdriver: true, userAgent: 'Mozilla/5.0 Chrome/125' }, {})).toBe(true);
    expect(isAutomatedOrBot({ webdriver: false, userAgent: 'LinkedInBot/1.0' }, {})).toBe(true);
    expect(isAutomatedOrBot({ webdriver: false, userAgent: 'Mozilla/5.0 HeadlessChrome/125' }, {})).toBe(true);
    expect(
      isAutomatedOrBot(
        {
          webdriver: false,
          userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/125.0.0.0 Safari/537.36',
        },
        {}
      )
    ).toBe(false);
  });

  test('classifies external and contact links without leaking full URLs or emails', () => {
    const makeAnchor = (attrs) => ({
      getAttribute: (name) => attrs[name] ?? null,
    });

    expect(
      classifyLinkElement(
        makeAnchor({ href: 'mailto:manish@example.com?subject=Hi' }),
        'https://manishsingh.tech',
        { section: null }
      )
    ).toEqual({ eventName: 'contact_click', target: 'email' });

    expect(
      classifyLinkElement(
        makeAnchor({ href: 'https://github.com/Msparihar/stt-go/releases?tag=v1' }),
        'https://manishsingh.tech',
        { section: null }
      )
    ).toEqual({ eventName: 'external_click', target: 'github' });

    expect(
      classifyLinkElement(
        makeAnchor({
          href: 'https://www.linkedin.com/in/manishsparihar/',
          'data-analytics-event': 'contact_click',
          'data-analytics-target': 'linkedin',
        }),
        'https://manishsingh.tech',
        { section: 'contact' }
      )
    ).toEqual({ eventName: 'contact_click', target: 'linkedin' });

    expect(
      classifyLinkElement(
        makeAnchor({ href: 'https://novelraven.com/' }),
        'https://manishsingh.tech',
        { section: null }
      )
    ).toEqual({ eventName: 'external_click', target: 'novel_reader' });

    expect(
      classifyLinkElement(
        makeAnchor({ href: 'https://www.novelraven.com/' }),
        'https://manishsingh.tech',
        { section: null }
      )
    ).toEqual({ eventName: 'external_click', target: 'novel_reader' });

    expect(
      classifyLinkElement(
        makeAnchor({ href: 'https://manishsingh.tech/projects' }),
        'https://manishsingh.tech',
        { section: null }
      )
    ).toBeNull();
  });
});

describe('analyticsController lifecycle', () => {
  test('captures attribution, cleans only tracking params, and avoids duplicate initial visits', async () => {
    const env = createFakeEnv({
      href: 'https://manishsingh.tech/?ref=ln&utm_medium=profile&app=resume&extra=1',
      referrer: 'https://www.linkedin.com/feed/update/123',
    });

    env.controller.captureInitialAttribution();
    env.controller.cleanupTrackingParams();

    // Preserved app, extra, and history.state while removing ref & utm_medium
    expect(env.win.location.href).toBe('https://manishsingh.tech/?app=resume&extra=1');
    expect(env.replaceCalls).toHaveLength(1);
    expect(env.replaceCalls[0].state).toEqual({ initial: true });

    // Simulate React StrictMode double mount
    env.controller.syncRoute('/');
    env.controller.syncRoute('/');
    await env.controller.flushQueue();

    expect(env.sentRequests).toHaveLength(2);
    expect(env.sentRequests[0].url).toBe(ANALYTICS_ENDPOINT);
    expect(env.sentRequests[0].keepalive).toBe(true);
    expect(env.sentRequests[0].body).toMatchObject({
      type: 'pageview',
      path: '/#resume',
      referrer: 'https://www.linkedin.com',
      utmSource: 'ln',
      utmMedium: 'profile',
      utmCampaign: null,
    });
    expect(env.sentRequests[1].body).toMatchObject({
      type: 'event',
      eventName: 'section_view',
      path: '/#resume',
      eventProperties: { target: 'resume' },
    });
  });

  test('tracks Blue Horizon pushState, back/forward, project_open, section_view, and Ghibli OS open/exit', async () => {
    const env = createFakeEnv({
      href: 'https://manishsingh.tech/?ref=gh',
    });

    env.controller.captureInitialAttribution();
    env.controller.cleanupTrackingParams();
    env.controller.syncRoute('/');

    // Navigate to #work
    env.win.history.pushState(null, '', 'https://manishsingh.tech/#work');
    env.controller.syncRoute('/');

    // Navigate to #project/stt-go
    env.win.history.pushState(null, '', 'https://manishsingh.tech/#project/stt-go');
    env.controller.syncRoute('/');

    // Simulate browser back firing both popstate and hashchange for #work
    env.setUrl('https://manishsingh.tech/#work');
    env.controller.syncRoute('/');
    env.controller.syncRoute('/');

    // Launch Ghibli OS
    env.win.history.pushState({ mode: 'os', world: 'ghibli' }, '', 'https://manishsingh.tech/?os=ghibli');
    env.controller.syncRoute('/');

    // Exit Ghibli OS
    env.win.history.pushState({ mode: 'portfolio' }, '', 'https://manishsingh.tech/');
    env.controller.syncRoute('/');

    await env.controller.flushQueue();

    const summary = env.sentRequests.map((req) =>
      req.body.type === 'pageview'
        ? `pv:${req.body.path}${req.body.utmSource ? `:${req.body.utmSource}` : ''}`
        : `ev:${req.body.eventName}:${req.body.eventProperties.target}@${req.body.path}`
    );

    expect(summary).toEqual([
      'pv:/:gh',
      'pv:/#work',
      'ev:section_view:work@/#work',
      'pv:/#project/stt-go',
      'ev:project_open:stt-go@/#project/stt-go',
      'pv:/#work',
      'ev:section_view:work@/#work',
      'pv:/?os=ghibli',
      'ev:ghibli_open:ghibli@/?os=ghibli',
      'pv:/',
      'ev:ghibli_exit:ghibli@/',
    ]);
  });

  test('fires engaged strictly once on first meaningful trusted input and ignores untrusted/small moves', async () => {
    const env = createFakeEnv({ href: 'https://manishsingh.tech/' });
    env.controller.syncRoute('/');
    const stop = env.controller.watchHuman();

    // Untrusted click ignored
    env.win.dispatchEvent({ type: 'pointerdown', isTrusted: false });
    // Small pointermove (< 40px) ignored
    env.win.dispatchEvent({ type: 'pointermove', isTrusted: true, clientX: 10, clientY: 10 });
    env.win.dispatchEvent({ type: 'pointermove', isTrusted: true, clientX: 25, clientY: 10 });
    // Zero-delta wheel ignored
    env.win.dispatchEvent({ type: 'wheel', isTrusted: true, deltaX: 0, deltaY: 0, deltaZ: 0 });

    await env.controller.flushQueue();
    expect(env.sentRequests).toHaveLength(1); // Only initial pageview

    // Meaningful pointermove (>= 40px total) triggers engaged once
    env.win.dispatchEvent({ type: 'pointermove', isTrusted: true, clientX: 60, clientY: 10 });
    // Further trusted inputs do NOT re-fire engaged
    env.win.dispatchEvent({ type: 'keydown', isTrusted: true, key: 'secret-password' });
    env.win.dispatchEvent({ type: 'pointerdown', isTrusted: true });

    stop();
    await env.controller.flushQueue();

    const engagedEvents = env.sentRequests.filter((r) => r.body.eventName === 'engaged');
    expect(engagedEvents).toHaveLength(1);
    expect(engagedEvents[0].body.eventProperties).toEqual({ target: 'pointermove' });
  });

  test('defers hidden/prerendered previews until visible and suppresses bots, iframes, and /admin', async () => {
    // Hidden tab defers arrival while preserving attribution
    const hiddenEnv = createFakeEnv({
      href: 'https://manishsingh.tech/?ref=tw',
      visibilityState: 'hidden',
    });
    hiddenEnv.controller.captureInitialAttribution();
    hiddenEnv.controller.cleanupTrackingParams();
    hiddenEnv.controller.syncRoute('/');
    await hiddenEnv.controller.flushQueue();
    expect(hiddenEnv.sentRequests).toHaveLength(0);

    // Tab becomes visible -> sends arrival with preserved utmSource
    hiddenEnv.doc.visibilityState = 'visible';
    hiddenEnv.controller.syncRoute('/');
    await hiddenEnv.controller.flushQueue();
    expect(hiddenEnv.sentRequests).toHaveLength(1);
    expect(hiddenEnv.sentRequests[0].body).toMatchObject({
      type: 'pageview',
      path: '/',
      utmSource: 'tw',
    });

    // Admin skipped completely
    const adminEnv = createFakeEnv({ href: 'https://manishsingh.tech/admin/analytics?ref=ln' });
    adminEnv.controller.cleanupTrackingParams();
    adminEnv.controller.syncRoute('/admin/analytics');
    adminEnv.controller.trackEvent('resume_request', { target: 'resume_form' });
    await adminEnv.controller.flushQueue();
    expect(adminEnv.sentRequests).toHaveLength(0);
    expect(adminEnv.replaceCalls).toHaveLength(0);

    // Webdriver / automation skipped
    const botEnv = createFakeEnv({ href: 'https://manishsingh.tech/?ref=ln', webdriver: true });
    botEnv.controller.syncRoute('/');
    botEnv.controller.trackEvent('resume_request', { target: 'resume_form' });
    await botEnv.controller.flushQueue();
    expect(botEnv.sentRequests).toHaveLength(0);

    // Iframe preview skipped
    const framedEnv = createFakeEnv({ href: 'https://manishsingh.tech/?ref=ln', framed: true });
    framedEnv.controller.syncRoute('/');
    await framedEnv.controller.flushQueue();
    expect(framedEnv.sentRequests).toHaveLength(0);
  });

  test('serializes requests so events never race ahead of initial pageview session creation', async () => {
    const order = [];
    let resolveFirst;
    const firstFetchPromise = new Promise((resolve) => {
      resolveFirst = resolve;
    });

    let callCount = 0;
    const env = createFakeEnv({
      href: 'https://manishsingh.tech/?ref=ln#project/stt-go',
      fetchImpl: async (_url, init) => {
        const body = JSON.parse(init.body);
        callCount += 1;
        order.push(`start:${body.type}:${body.eventName || body.path}`);
        if (callCount === 1) {
          await firstFetchPromise;
        }
        order.push(`end:${body.type}:${body.eventName || body.path}`);
        return { ok: true, status: 200, json: async () => ({ success: true }) };
      },
    });

    env.controller.syncRoute('/');
    env.controller.trackEvent('resume_request', { target: 'resume_form' });

    // Wait a macrotask — first request starts, subsequent ones must wait until it resolves
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(order).toEqual(['start:pageview:/#project/stt-go']);

    resolveFirst();
    await env.controller.flushQueue();

    expect(order).toEqual([
      'start:pageview:/#project/stt-go',
      'end:pageview:/#project/stt-go',
      'start:event:project_open',
      'end:event:project_open',
      'start:event:resume_request',
      'end:event:resume_request',
    ]);
  });

  test('deduplicates rapid identical external/contact clicks and allows resume_request safely', async () => {
    const env = createFakeEnv({ href: 'https://manishsingh.tech/#resume' });
    env.controller.syncRoute('/');

    expect(env.controller.trackEvent('external_click', { target: 'github' })).toBe(true);
    expect(env.controller.trackEvent('external_click', { target: 'github' })).toBe(false);

    env.advanceTime(600);
    expect(env.controller.trackEvent('external_click', { target: 'github' })).toBe(true);
    expect(env.controller.trackEvent('resume_request', { target: 'resume_form' })).toBe(true);
    // Disallowed event name is dropped
    expect(env.controller.trackEvent('raw_keystroke', { target: 'a' })).toBe(false);

    await env.controller.flushQueue();
    const events = env.sentRequests
      .filter((r) => r.body.type === 'event')
      .map((r) => ({ name: r.body.eventName, target: r.body.eventProperties.target, path: r.body.path }));

    expect(events).toEqual([
      { name: 'section_view', target: 'resume', path: '/#resume' },
      { name: 'external_click', target: 'github', path: '/#resume' },
      { name: 'external_click', target: 'github', path: '/#resume' },
      { name: 'resume_request', target: 'resume_form', path: '/#resume' },
    ]);
  });

  test('delegated watchLinkClicks tracks trusted external and contact clicks only', async () => {
    const env = createFakeEnv({ href: 'https://manishsingh.tech/#contact' });
    env.controller.syncRoute('/');
    const stop = env.controller.watchLinkClicks();

    const makeAnchor = (attrs) => ({
      getAttribute: (name) => attrs[name] ?? null,
    });
    const makeTarget = (anchor) => ({
      closest: (selector) => (selector === 'a[href]' ? anchor : null),
    });

    const mailAnchor = makeAnchor({
      href: 'mailto:manish@example.com',
      'data-analytics-event': 'contact_click',
      'data-analytics-target': 'email',
    });
    const githubAnchor = makeAnchor({
      href: 'https://github.com/Msparihar',
    });

    // Untrusted click ignored
    env.doc.dispatchEvent({ type: 'click', isTrusted: false, target: makeTarget(mailAnchor) });
    // Trusted mailto click tracked as contact_click
    env.doc.dispatchEvent({ type: 'click', isTrusted: true, target: makeTarget(mailAnchor) });
    // Trusted github click inside #contact tracked as contact_click without full URL
    env.doc.dispatchEvent({ type: 'click', isTrusted: true, target: makeTarget(githubAnchor) });

    stop();
    await env.controller.flushQueue();

    const clickEvents = env.sentRequests
      .filter((r) => r.body.eventName === 'contact_click' || r.body.eventName === 'external_click')
      .map((r) => ({ name: r.body.eventName, props: r.body.eventProperties, path: r.body.path }));

    expect(clickEvents).toEqual([
      { name: 'contact_click', props: { target: 'email' }, path: '/#contact' },
      { name: 'contact_click', props: { target: 'github' }, path: '/#contact' },
    ]);
  });
});
