import portfolio from '@/config/portfolio.json';

export const ANALYTICS_ENDPOINT = '/api/analytics/track';
export const URL_CHANGE_EVENT = 'portfolio-url-change';
export const MOBILE_QUERY =
  '(max-width: 767px), (max-width: 1023px) and (hover: none) and (pointer: coarse)';

export const ALLOWED_EVENTS = new Set([
  'engaged',
  'project_open',
  'section_view',
  'external_click',
  'resume_request',
  'ghibli_open',
  'ghibli_exit',
  'contact_click',
]);

const TRACKING_PARAMS = new Set([
  'ref',
  'utm_source',
  'utm_medium',
  'utm_campaign',
]);

const VALID_WORLDS = new Set(['ghibli', 'elden-ring', 'got']);
const FALSY_OS_VALUES = new Set(['0', 'false', 'off', 'no']);

const OS_ONLY_APPS = new Set([
  'terminal',
  'filemanager',
  'logviewer',
  'mail',
  'browser',
  'gallery',
  'trash',
  'journal',
  'codex',
  'whisperwell',
]);

const ALL_OS_APPS = new Set([...OS_ONLY_APPS, 'about', 'resume']);

const PORTFOLIO_SECTIONS = new Set([
  'work',
  'writing',
  'about',
  'experience',
  'contact',
  'resume',
  'menu',
]);

const QUERY_SECTION_MAP = {
  projects: 'work',
  work: 'work',
  blog: 'writing',
  writing: 'writing',
  about: 'about',
  me: 'about',
  contact: 'contact',
  experience: 'experience',
  resume: 'resume',
};

const PAGE_SECTION_MAP = {
  '/projects': 'work',
  '/blog': 'writing',
  '/contact': 'contact',
};

const KNOWN_HOST_TARGETS = {
  'github.com': 'github',
  'www.github.com': 'github',
  'linkedin.com': 'linkedin',
  'www.linkedin.com': 'linkedin',
  'x.com': 'twitter',
  'www.x.com': 'twitter',
  'twitter.com': 'twitter',
  'www.twitter.com': 'twitter',
  'hashnode.com': 'hashnode',
  'www.hashnode.com': 'hashnode',
  'huggingface.co': 'huggingface',
  'blog.futuresmart.ai': 'blog_futuresmart',
  'novelraven.com': 'novel_reader',
  'www.novelraven.com': 'novel_reader',
  'novels.manishsingh.tech': 'novel_reader',
  'reddichat.manishsingh.tech': 'reddichat',
  'linkflow.manishsingh.tech': 'linkflow',
};

const BOT_UA_PATTERN =
  /bot\b|crawler|spider|slurp|bingpreview|facebookexternalhit|facebot|twitterbot|linkedinbot|slackbot|slack-imgproxy|discordbot|whatsapp|telegrambot|applebot|googlebot|google-inspectiontool|bytespider|claudebot|gptbot|oai-searchbot|perplexitybot|anthropic-ai|meta-externalagent|semrushbot|ahrefsbot|mj12bot|dotbot|petalbot|yandexbot|baiduspider|duckduckbot|embedly|quora link preview|skypeuripreview|redditbot|iframely|opengraph|outbrain|pinterest|vkshare|w3c_validator|lighthouse|pagespeed|chrome-lighthouse|gtmetrix|pingdom|uptimerobot|statuscake|datadog|headlesschrome|phantomjs|slimerjs|playwright|puppeteer|selenium|curl\/|wget\/|python-requests|httpx|aiohttp|axios\/|node-fetch|go-http-client|java\/|okhttp|scrapy|feedfetcher|mediapartners-google|adsbot/i;

const HUMAN_INPUT_EVENTS = [
  'pointerdown',
  'pointermove',
  'touchstart',
  'keydown',
  'wheel',
];

const POINTER_MOVE_THRESHOLD_PX = 40;
const CLICK_DEDUPE_MS = 500;
const QUEUE_RELEASE_TIMEOUT_MS = 2000;

export function slugifyProject(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

const DEFAULT_PROJECT_SLUGS = new Set([
  ...(portfolio.projects || [])
    .filter((project) => !project._disabled)
    .map((project) => slugifyProject(project.name))
    .filter(Boolean),
  'novel-reader',
]);

export function isAdminPath(pathname) {
  const normalized = String(pathname || '').trim().toLowerCase();
  return normalized === '/admin' || normalized.startsWith('/admin/');
}

export function sanitizeTarget(value, fallback = 'unknown') {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim().toLowerCase();
  if (!trimmed || trimmed.includes('@') || trimmed.includes('://')) {
    return fallback;
  }
  const cleaned = trimmed
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^[-_]+|[-_]+$/g, '')
    .slice(0, 64);
  return cleaned || fallback;
}

export function sanitizeTrackingParam(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.includes('@') || trimmed.includes('://')) {
    return null;
  }
  const cleaned = trimmed
    .replace(/[^a-zA-Z0-9._-]+/g, '')
    .slice(0, 64);
  return cleaned || null;
}

export function sanitizeReferrer(referrer, currentOrigin) {
  if (!referrer || typeof referrer !== 'string') return null;
  try {
    const parsed = new URL(referrer);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    if (currentOrigin && parsed.origin === currentOrigin) {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

export function parseUserAgent(ua) {
  if (!ua || typeof ua !== 'string') {
    return { device: 'unknown', browser: 'unknown', os: 'unknown' };
  }

  let device = 'desktop';
  if (/ipad|tablet/i.test(ua)) device = 'tablet';
  else if (/mobile|iphone|ipod|android/i.test(ua)) device = 'mobile';

  let browser = 'unknown';
  if (/edg|edge/i.test(ua)) browser = 'Edge';
  else if (/chrome|crios/i.test(ua)) browser = 'Chrome';
  else if (/firefox|fxios/i.test(ua)) browser = 'Firefox';
  else if (/safari/i.test(ua)) browser = 'Safari';

  let os = 'unknown';
  if (/iphone|ipad|ipod|ios/i.test(ua)) os = 'iOS';
  else if (/android/i.test(ua)) os = 'Android';
  else if (/windows/i.test(ua)) os = 'Windows';
  else if (/mac/i.test(ua)) os = 'macOS';
  else if (/linux/i.test(ua)) os = 'Linux';

  return { device, browser, os };
}

export function isAutomatedOrBot(nav, win) {
  if (!nav) return true;
  if (nav.webdriver === true) return true;

  const ua = typeof nav.userAgent === 'string' ? nav.userAgent.trim() : '';
  if (!ua || BOT_UA_PATTERN.test(ua)) return true;

  if (win) {
    if (
      win.__playwright__binding__ ||
      win.__pwInitScripts ||
      win._phantom ||
      win.__nightmare ||
      win.callPhantom ||
      win.Cypress
    ) {
      return true;
    }
  }

  return false;
}

export function isFramedWindow(win) {
  if (!win) return false;
  try {
    return win.top !== win.self;
  } catch {
    return true;
  }
}

export function parseOsRoute(search) {
  if (!search) return { active: false, world: 'ghibli', app: null };
  const params = new URLSearchParams(search);
  const hasOs = params.has('os');
  const rawOs = (params.get('os') || '').trim().toLowerCase();
  const rawApp = (params.get('app') || '').trim().toLowerCase();

  if (hasOs && !FALSY_OS_VALUES.has(rawOs)) {
    return {
      active: true,
      world: VALID_WORLDS.has(rawOs) ? rawOs : 'ghibli',
      app: rawApp && ALL_OS_APPS.has(rawApp) ? rawApp : null,
    };
  }

  if (rawApp && OS_ONLY_APPS.has(rawApp)) {
    return {
      active: true,
      world: 'ghibli',
      app: rawApp,
    };
  }

  return { active: false, world: 'ghibli', app: null };
}

export function captureAttributionFromSearch(search) {
  if (!search || typeof search !== 'string') {
    return { utmSource: null, utmMedium: null, utmCampaign: null };
  }
  const params = new URLSearchParams(search);
  let ref = null;
  let utmSource = null;
  let utmMedium = null;
  let utmCampaign = null;

  for (const [rawKey, rawValue] of params.entries()) {
    const key = rawKey.toLowerCase();
    if (key === 'ref' && !ref) {
      ref = sanitizeTrackingParam(rawValue);
    } else if (key === 'utm_source' && !utmSource) {
      utmSource = sanitizeTrackingParam(rawValue);
    } else if (key === 'utm_medium' && !utmMedium) {
      utmMedium = sanitizeTrackingParam(rawValue);
    } else if (key === 'utm_campaign' && !utmCampaign) {
      utmCampaign = sanitizeTrackingParam(rawValue);
    }
  }

  return {
    utmSource: ref || utmSource || null,
    utmMedium: utmMedium || null,
    utmCampaign: utmCampaign || null,
  };
}

export function stripTrackingParamsFromUrl(href) {
  if (!href || typeof href !== 'string') {
    return { changed: false, relativeUrl: '/' };
  }
  try {
    const url = new URL(href, 'https://manishsingh.tech');
    const keysToDelete = [];
    for (const key of url.searchParams.keys()) {
      if (TRACKING_PARAMS.has(key.toLowerCase())) {
        keysToDelete.push(key);
      }
    }
    if (keysToDelete.length === 0) {
      return {
        changed: false,
        relativeUrl: `${url.pathname}${url.search}${url.hash}`,
      };
    }
    for (const key of keysToDelete) {
      url.searchParams.delete(key);
    }
    return {
      changed: true,
      relativeUrl: `${url.pathname}${url.search}${url.hash}`,
    };
  } catch {
    return { changed: false, relativeUrl: '/' };
  }
}

function normalizePathname(pathname) {
  const raw = String(pathname || '/').trim();
  if (!raw || raw === '/') return '/';
  const cleaned = raw
    .replace(/\/+/g, '/')
    .replace(/\/$/, '')
    .replace(/[^a-zA-Z0-9/_-]/g, '')
    .slice(0, 80);
  if (!cleaned) return '/';
  return cleaned.startsWith('/') ? cleaned : `/${cleaned}`;
}

export function parseRouteState(
  pathname,
  search = '',
  hash = '',
  { isMobile = false, validProjectSlugs = DEFAULT_PROJECT_SLUGS } = {}
) {
  const normalizedPath = normalizePathname(pathname);
  if (isAdminPath(normalizedPath)) {
    return {
      path: normalizedPath,
      mode: 'admin',
      world: null,
      section: null,
      projectSlug: null,
      isAdmin: true,
    };
  }

  if (normalizedPath === '/') {
    const osRoute = parseOsRoute(search);
    if (!isMobile && osRoute.active) {
      const path = osRoute.app
        ? `/?os=${osRoute.world}&app=${osRoute.app}`
        : `/?os=${osRoute.world}`;
      return {
        path,
        mode: 'os',
        world: osRoute.world,
        section: null,
        projectSlug: null,
        isAdmin: false,
      };
    }

    const rawHash = String(hash || '').replace(/^#/, '').trim().toLowerCase();
    const normalizedHash = rawHash === 'me' ? 'about' : rawHash;

    if (PORTFOLIO_SECTIONS.has(normalizedHash)) {
      return {
        path: `/#${normalizedHash}`,
        mode: 'portfolio',
        world: null,
        section: normalizedHash,
        projectSlug: null,
        isAdmin: false,
      };
    }

    if (normalizedHash.startsWith('project/')) {
      const candidateSlug = slugifyProject(normalizedHash.slice(8));
      if (candidateSlug && validProjectSlugs.has(candidateSlug)) {
        return {
          path: `/#project/${candidateSlug}`,
          mode: 'portfolio',
          world: null,
          section: null,
          projectSlug: candidateSlug,
          isAdmin: false,
        };
      }
      return {
        path: '/#work',
        mode: 'portfolio',
        world: null,
        section: 'work',
        projectSlug: null,
        isAdmin: false,
      };
    }

    const rawApp = new URLSearchParams(search || '').get('app')?.trim().toLowerCase();
    const mappedSection = rawApp ? QUERY_SECTION_MAP[rawApp] || null : null;
    if (mappedSection) {
      return {
        path: `/#${mappedSection}`,
        mode: 'portfolio',
        world: null,
        section: mappedSection,
        projectSlug: null,
        isAdmin: false,
      };
    }

    return {
      path: '/',
      mode: 'portfolio',
      world: null,
      section: null,
      projectSlug: null,
      isAdmin: false,
    };
  }

  return {
    path: normalizedPath,
    mode: 'page',
    world: null,
    section: PAGE_SECTION_MAP[normalizedPath.toLowerCase()] || null,
    projectSlug: null,
    isAdmin: false,
  };
}

export function classifyLinkElement(anchor, currentOrigin, currentRouteState) {
  if (!anchor || typeof anchor.getAttribute !== 'function') return null;

  const explicitEvent = anchor.getAttribute('data-analytics-event');
  const explicitTarget = anchor.getAttribute('data-analytics-target');
  if (
    explicitEvent &&
    (explicitEvent === 'external_click' || explicitEvent === 'contact_click') &&
    explicitTarget
  ) {
    return {
      eventName: explicitEvent,
      target: sanitizeTarget(explicitTarget),
    };
  }

  const href = anchor.getAttribute('href');
  if (!href || typeof href !== 'string') return null;
  const trimmedHref = href.trim();
  if (!trimmedHref || trimmedHref.startsWith('#')) return null;

  if (/^mailto:/i.test(trimmedHref)) {
    return { eventName: 'contact_click', target: 'email' };
  }
  if (/^tel:/i.test(trimmedHref)) {
    return { eventName: 'contact_click', target: 'phone' };
  }

  try {
    const parsed = new URL(trimmedHref, currentOrigin || 'https://manishsingh.tech');
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (currentOrigin && parsed.origin === currentOrigin) return null;

    const host = parsed.hostname.toLowerCase();
    const target =
      KNOWN_HOST_TARGETS[host] ||
      sanitizeTarget(host.replace(/^www\./, '').replace(/\./g, '_'), 'external');

    const isContactContext = currentRouteState?.section === 'contact';
    return {
      eventName: isContactContext ? 'contact_click' : 'external_click',
      target,
    };
  } catch {
    return null;
  }
}

export function createAnalyticsController(deps = {}) {
  const getWindow = () => deps.window ?? (typeof window !== 'undefined' ? window : null);
  const getDocument = () => deps.document ?? (typeof document !== 'undefined' ? document : null);
  const getNavigator = () =>
    deps.navigator ?? (typeof navigator !== 'undefined' ? navigator : null);
  const getFetch = () =>
    deps.fetch ?? (typeof fetch === 'function' ? fetch.bind(globalThis) : null);
  const nowFn = () => (typeof deps.now === 'function' ? deps.now() : Date.now());
  const validProjectSlugs = deps.validProjectSlugs ?? DEFAULT_PROJECT_SLUGS;

  let initialAttribution = null;
  let attributionConsumed = false;
  let initialArrivalTracked = false;
  let lastRouteState = null;
  let engagedTracked = false;
  let dispatchChain = Promise.resolve();
  let lastClickKey = null;
  let lastClickAt = 0;

  function isMobileViewport() {
    const win = getWindow();
    if (!win || typeof win.matchMedia !== 'function') return false;
    try {
      return Boolean(win.matchMedia(MOBILE_QUERY).matches);
    } catch {
      return false;
    }
  }

  function isPageVisible() {
    const doc = getDocument();
    if (!doc) return false;
    if (doc.prerendering === true) return false;
    if (doc.visibilityState && doc.visibilityState !== 'visible') return false;
    return true;
  }

  function getCurrentRouteState(pathnameOverride) {
    const win = getWindow();
    if (!win || !win.location) {
      return parseRouteState(pathnameOverride || '/', '', '', {
        isMobile: false,
        validProjectSlugs,
      });
    }
    return parseRouteState(
      pathnameOverride ?? win.location.pathname,
      win.location.search || '',
      win.location.hash || '',
      {
        isMobile: isMobileViewport(),
        validProjectSlugs,
      }
    );
  }

  function captureInitialAttribution() {
    if (initialAttribution !== null) return initialAttribution;
    const win = getWindow();
    if (!win || !win.location) {
      return { utmSource: null, utmMedium: null, utmCampaign: null };
    }
    initialAttribution = captureAttributionFromSearch(win.location.search || '');
    return initialAttribution;
  }

  function cleanupTrackingParams() {
    const win = getWindow();
    if (!win || !win.location || !win.history?.replaceState) return false;
    if (isAdminPath(win.location.pathname)) return false;

    // Always capture attribution before stripping tracking parameters.
    captureInitialAttribution();

    const { changed, relativeUrl } = stripTrackingParamsFromUrl(win.location.href);
    if (!changed) return false;

    try {
      win.history.replaceState(win.history.state, '', relativeUrl);
      return true;
    } catch {
      return false;
    }
  }

  function canTrack(routeState) {
    const win = getWindow();
    const nav = getNavigator();
    if (!win || !nav) return false;
    if (routeState?.isAdmin) return false;
    if (isFramedWindow(win)) return false;
    if (isAutomatedOrBot(nav, win)) return false;
    return true;
  }

  function sendPayload(payload) {
    const fetchImpl = getFetch();
    if (!fetchImpl) return Promise.resolve();

    const task = () => {
      let release;
      const timer = setTimeout(() => release?.(), QUEUE_RELEASE_TIMEOUT_MS);
      return new Promise((resolve) => {
        release = () => {
          clearTimeout(timer);
          resolve();
        };
        try {
          Promise.resolve(
            fetchImpl(ANALYTICS_ENDPOINT, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload),
              keepalive: true,
              credentials: 'same-origin',
            })
          )
            .catch(() => {})
            .finally(() => release());
        } catch {
          release();
        }
      });
    };

    dispatchChain = dispatchChain.catch(() => {}).then(task);
    return dispatchChain;
  }

  function getClientMeta() {
    const nav = getNavigator();
    return parseUserAgent(nav?.userAgent || '');
  }

  function emitPageview(routeState, { isInitial = false } = {}) {
    const win = getWindow();
    const doc = getDocument();
    const { device, browser, os } = getClientMeta();

    let utmSource = null;
    let utmMedium = null;
    let utmCampaign = null;
    let referrer = null;

    if (isInitial && !attributionConsumed) {
      const captured = captureInitialAttribution();
      utmSource = captured.utmSource;
      utmMedium = captured.utmMedium;
      utmCampaign = captured.utmCampaign;
      referrer = sanitizeReferrer(doc?.referrer || '', win?.location?.origin || '');
      attributionConsumed = true;
    }

    return sendPayload({
      type: 'pageview',
      path: routeState.path,
      referrer,
      device,
      browser,
      os,
      utmSource,
      utmMedium,
      utmCampaign,
    });
  }

  function trackEvent(eventName, properties = {}, options = {}) {
    if (!ALLOWED_EVENTS.has(eventName)) return false;
    const routeState = options.routeState || getCurrentRouteState();
    if (!canTrack(routeState)) return false;
    if (!options.allowBeforeVisible && !isPageVisible()) return false;

    if (!initialArrivalTracked && !options.skipInitialSync) {
      syncRoute();
    }

    const target = sanitizeTarget(properties?.target);

    if (eventName === 'external_click' || eventName === 'contact_click') {
      const key = `${eventName}:${target}`;
      const now = nowFn();
      if (lastClickKey === key && now - lastClickAt < CLICK_DEDUPE_MS) {
        return false;
      }
      lastClickKey = key;
      lastClickAt = now;
    }

    const { device, browser, os } = getClientMeta();
    sendPayload({
      type: 'event',
      eventName,
      path: routeState.path,
      eventProperties: { target },
      device,
      browser,
      os,
    });
    return true;
  }

  function emitRouteEvents(prevState, nextState) {
    if (nextState.mode === 'os' && prevState?.mode !== 'os') {
      trackEvent('ghibli_open', { target: nextState.world || 'ghibli' }, { routeState: nextState });
    } else if (prevState?.mode === 'os' && nextState.mode !== 'os') {
      trackEvent('ghibli_exit', { target: prevState.world || 'ghibli' }, { routeState: nextState });
    }

    if (nextState.projectSlug && nextState.projectSlug !== prevState?.projectSlug) {
      trackEvent('project_open', { target: nextState.projectSlug }, { routeState: nextState });
    } else if (nextState.section && nextState.section !== prevState?.section) {
      trackEvent('section_view', { target: nextState.section }, { routeState: nextState });
    }
  }

  function syncRoute(pathnameOverride) {
    const nextState = getCurrentRouteState(pathnameOverride);
    if (!canTrack(nextState)) return false;
    if (!isPageVisible()) return false;

    if (!initialArrivalTracked) {
      initialArrivalTracked = true;
      lastRouteState = nextState;
      emitPageview(nextState, { isInitial: true });
      emitRouteEvents(null, nextState);
      return true;
    }

    if (lastRouteState && lastRouteState.path === nextState.path) {
      return false;
    }

    const prevState = lastRouteState;
    lastRouteState = nextState;
    emitPageview(nextState, { isInitial: false });
    emitRouteEvents(prevState, nextState);
    return true;
  }

  function watchHuman() {
    const win = getWindow();
    if (!win || engagedTracked) return () => {};
    if (!canTrack(getCurrentRouteState())) return () => {};

    let moved = 0;
    let lastPoint = null;

    const stop = () => {
      HUMAN_INPUT_EVENTS.forEach((kind) => {
        win.removeEventListener(kind, onInput, true);
      });
    };

    const onInput = (event) => {
      if (engagedTracked) {
        stop();
        return;
      }
      if (!event || !event.isTrusted) return;
      if (!isPageVisible()) return;

      if (event.type === 'pointermove') {
        const x = Number(event.clientX);
        const y = Number(event.clientY);
        if (!Number.isFinite(x) || !Number.isFinite(y)) return;
        if (lastPoint) {
          moved += Math.hypot(x - lastPoint.x, y - lastPoint.y);
        }
        lastPoint = { x, y };
        if (moved < POINTER_MOVE_THRESHOLD_PX) return;
      } else if (event.type === 'wheel') {
        const dx = Number(event.deltaX || 0);
        const dy = Number(event.deltaY || 0);
        const dz = Number(event.deltaZ || 0);
        if (dx === 0 && dy === 0 && dz === 0) return;
      }

      engagedTracked = true;
      stop();
      trackEvent('engaged', { target: event.type });
    };

    HUMAN_INPUT_EVENTS.forEach((kind) => {
      win.addEventListener(kind, onInput, { capture: true, passive: true });
    });

    return stop;
  }

  function watchLinkClicks() {
    const doc = getDocument();
    const win = getWindow();
    if (!doc || !win) return () => {};

    const onClick = (event) => {
      if (!event || !event.isTrusted) return;
      const targetEl = event.target;
      if (!targetEl || typeof targetEl.closest !== 'function') return;
      const anchor = targetEl.closest('a[href]');
      if (!anchor) return;

      const routeState = getCurrentRouteState();
      if (!canTrack(routeState)) return;

      const classified = classifyLinkElement(
        anchor,
        win.location?.origin || '',
        routeState
      );
      if (!classified) return;

      trackEvent(
        classified.eventName,
        { target: classified.target },
        { routeState }
      );
    };

    doc.addEventListener('click', onClick, true);
    return () => doc.removeEventListener('click', onClick, true);
  }

  function notifyRouteChange() {
    const win = getWindow();
    if (!win || typeof win.dispatchEvent !== 'function') return;
    try {
      win.dispatchEvent(new Event(URL_CHANGE_EVENT));
    } catch {
      // Ignore event dispatch failures in restricted environments.
    }
  }

  function flushQueue() {
    return dispatchChain;
  }

  return {
    captureInitialAttribution,
    cleanupTrackingParams,
    getCurrentRouteState,
    syncRoute,
    trackEvent,
    watchHuman,
    watchLinkClicks,
    notifyRouteChange,
    canTrack,
    isPageVisible,
    flushQueue,
  };
}

export const analyticsClient = createAnalyticsController();

export function captureInitialAttribution() {
  return analyticsClient.captureInitialAttribution();
}

export function cleanupTrackingParams() {
  return analyticsClient.cleanupTrackingParams();
}

export function trackEvent(eventName, properties, options) {
  return analyticsClient.trackEvent(eventName, properties, options);
}

export function notifyRouteChange() {
  return analyticsClient.notifyRouteChange();
}
