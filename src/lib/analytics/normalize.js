import { timingSafeEqual } from "node:crypto";

export const ALLOWED_EVENT_NAMES = new Set([
  "engaged",
  "project_open",
  "section_view",
  "external_click",
  "resume_request",
  "ghibli_open",
  "ghibli_exit",
  "contact_click",
]);

const DEFAULT_EVENT_CATEGORIES = {
  engaged: "engagement",
  project_open: "interaction",
  section_view: "navigation",
  external_click: "outbound",
  resume_request: "conversion",
  ghibli_open: "navigation",
  ghibli_exit: "navigation",
  contact_click: "conversion",
};

const SOURCE_ALIASES = {
  ln: "linkedin",
  li: "linkedin",
  linkedin: "linkedin",
  tw: "twitter",
  x: "twitter",
  twitter: "twitter",
  gh: "github",
  github: "github",
  cv: "resume",
  resume: "resume",
  em: "email",
  email: "email",
  bl: "blog",
  blog: "blog",
  direct: "direct",
  none: "direct",
  "(direct)": "direct",
  "(none)": "direct",
};

const SOURCE_LABELS = {
  linkedin: "LinkedIn",
  twitter: "X (Twitter)",
  github: "GitHub",
  resume: "Resume",
  email: "Email",
  blog: "Blog",
  direct: "Direct",
  google: "Google",
  bing: "Bing",
  duckduckgo: "DuckDuckGo",
  brave: "Brave Search",
  hackernews: "Hacker News",
  reddit: "Reddit",
  youtube: "YouTube",
  instagram: "Instagram",
  facebook: "Facebook",
  slack: "Slack",
  discord: "Discord",
  whatsapp: "WhatsApp",
  telegram: "Telegram",
  medium: "Medium",
  devto: "DEV Community",
  substack: "Substack",
  hashnode: "Hashnode",
  perplexity: "Perplexity",
  chatgpt: "ChatGPT",
  claude: "Claude",
  producthunt: "Product Hunt",
};

const ANDROID_APP_SOURCES = {
  "com.linkedin.android": { source: "linkedin", host: "linkedin.com" },
  "com.twitter.android": { source: "twitter", host: "x.com" },
  "com.google.android.gm": { source: "email", host: "mail.google.com" },
  "com.google.android.googlequicksearchbox": { source: "google", host: "google.com" },
  "com.reddit.frontpage": { source: "reddit", host: "reddit.com" },
  "com.slack": { source: "slack", host: "slack.com" },
  "com.discord": { source: "discord", host: "discord.com" },
  "com.whatsapp": { source: "whatsapp", host: "whatsapp.com" },
  "org.telegram.messenger": { source: "telegram", host: "telegram.org" },
  "com.github.android": { source: "github", host: "github.com" },
};

const HOST_SOURCE_RULES = [
  [/^(?:[\w-]+\.)*linkedin\.com$|^lnkd\.in$/i, "linkedin"],
  [/^(?:[\w-]+\.)*(?:twitter|x)\.com$|^t\.co$/i, "twitter"],
  [/^(?:[\w-]+\.)*github\.(?:com|io)$/i, "github"],
  [/^mail\.google\.com$|^outlook\.(?:live|office|office365)\.com$|^mail\.(?:yahoo\.com|proton\.me|protonmail\.com)$|^app\.fastmail\.com$/i, "email"],
  [/^(?:[\w-]+\.)*google\.[a-z.]{2,6}$/i, "google"],
  [/^news\.ycombinator\.com$/i, "hackernews"],
  [/^(?:[\w-]+\.)*reddit\.com$|^redd\.it$/i, "reddit"],
  [/^(?:[\w-]+\.)*youtube\.com$|^youtu\.be$/i, "youtube"],
  [/^(?:[\w-]+\.)*instagram\.com$/i, "instagram"],
  [/^(?:[\w-]+\.)*(?:facebook|fb)\.com$/i, "facebook"],
  [/^(?:[\w-]+\.)*slack\.com$|^slack-redir\.net$/i, "slack"],
  [/^(?:[\w-]+\.)*(?:discord|discordapp)\.com$/i, "discord"],
  [/^(?:[\w-]+\.)*whatsapp\.com$|^wa\.me$/i, "whatsapp"],
  [/^(?:[\w-]+\.)*telegram\.org$|^t\.me$/i, "telegram"],
  [/^blog\.futuresmart\.ai$/i, "blog"],
  [/^(?:[\w-]+\.)*medium\.com$/i, "medium"],
  [/^dev\.to$/i, "devto"],
  [/^(?:[\w-]+\.)*substack\.com$/i, "substack"],
  [/^(?:[\w-]+\.)*hashnode\.dev$/i, "hashnode"],
  [/^(?:[\w-]+\.)*bing\.com$/i, "bing"],
  [/^(?:[\w-]+\.)*duckduckgo\.com$/i, "duckduckgo"],
  [/^search\.brave\.com$/i, "brave"],
  [/^(?:[\w-]+\.)*perplexity\.ai$/i, "perplexity"],
  [/^(?:chatgpt\.com|chat\.openai\.com)$/i, "chatgpt"],
  [/^(?:[\w-]+\.)*claude\.ai$/i, "claude"],
  [/^(?:[\w-]+\.)*producthunt\.com$/i, "producthunt"],
];

const DEFAULT_OWN_HOSTS = new Set(["manishsingh.tech", "www.manishsingh.tech"]);

const ALLOWED_QUERY_PARAMS = new Set(["os"]);
const ALLOWED_DEVICES = new Set(["desktop", "mobile", "tablet", "unknown"]);
const SAFE_SLUG_PATTERN = /^[a-z0-9][a-z0-9._-]{0,47}$/;
const SAFE_CAMPAIGN_PATTERN = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const SAFE_TARGET_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._/-]{0,63}$/;
const SAFE_FINGERPRINT_PATTERN = /^[a-zA-Z0-9_-]{1,64}$/;
const SAFE_HOSTNAME_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;
const CONTROL_CHARS_PATTERN = /[\u0000-\u001F\u007F]/;

function isPrivateOrLocalHost(host) {
  if (!host) return true;
  const lower = host.toLowerCase();
  if (
    lower === "localhost" ||
    lower.endsWith(".localhost") ||
    lower.endsWith(".local") ||
    lower.endsWith(".internal") ||
    lower === "0.0.0.0" ||
    lower === "::1"
  ) {
    return true;
  }
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(lower)) {
    return true;
  }
  return false;
}

export function normalizeHostName(rawHost) {
  if (typeof rawHost !== "string") return null;
  const trimmed = rawHost.trim().toLowerCase();
  if (!trimmed || CONTROL_CHARS_PATTERN.test(trimmed)) return null;
  const withoutPort = trimmed.replace(/:\d+$/, "");
  if (!withoutPort) return null;
  return withoutPort;
}

export function getOwnHosts(request) {
  const hosts = new Set(DEFAULT_OWN_HOSTS);
  const candidates = [
    request?.headers?.get?.("x-forwarded-host"),
    request?.headers?.get?.("host"),
  ];
  for (const raw of candidates) {
    if (!raw) continue;
    for (const part of String(raw).split(",")) {
      const host = normalizeHostName(part);
      if (host) {
        hosts.add(host);
        hosts.add(host.replace(/^www\./, ""));
      }
    }
  }
  return hosts;
}

export function extractReferrerHost(rawReferrer, ownHosts = DEFAULT_OWN_HOSTS) {
  if (typeof rawReferrer !== "string") return null;
  const trimmed = rawReferrer.trim();
  if (!trimmed || trimmed.length > 2048 || CONTROL_CHARS_PATTERN.test(trimmed)) {
    return null;
  }

  // Handle mobile app referrers like android-app://com.linkedin.android/
  if (trimmed.toLowerCase().startsWith("android-app://")) {
    const pkg = trimmed.slice("android-app://".length).split(/[/?#]/)[0]?.toLowerCase();
    if (pkg && ANDROID_APP_SOURCES[pkg]) {
      return ANDROID_APP_SOURCES[pkg].host;
    }
    return null;
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return null;
  }

  const host = parsed.hostname.toLowerCase().replace(/\.$/, "");
  if (!host || host.length > 120 || !SAFE_HOSTNAME_PATTERN.test(host)) {
    return null;
  }
  if (isPrivateOrLocalHost(host)) {
    return null;
  }

  const bareHost = host.replace(/^www\./, "");
  if (ownHosts.has(host) || ownHosts.has(bareHost)) {
    return null;
  }

  return bareHost;
}

export function inferSourceFromHost(host) {
  if (!host) return null;
  const lower = host.toLowerCase().replace(/^www\./, "");
  for (const [pattern, source] of HOST_SOURCE_RULES) {
    if (pattern.test(lower)) {
      return source;
    }
  }
  if (SAFE_HOSTNAME_PATTERN.test(lower) && lower.length <= 64) {
    return lower;
  }
  return null;
}

export function normalizeSourceTag(rawSource) {
  if (typeof rawSource !== "string") return null;
  const trimmed = rawSource.trim().toLowerCase();
  if (!trimmed || trimmed.length > 64 || CONTROL_CHARS_PATTERN.test(trimmed)) {
    return null;
  }
  if (trimmed.includes("://") || trimmed.includes("@") || trimmed.includes("..")) {
    return null;
  }
  if (Object.prototype.hasOwnProperty.call(SOURCE_ALIASES, trimmed)) {
    return SOURCE_ALIASES[trimmed];
  }
  if (!SAFE_SLUG_PATTERN.test(trimmed)) {
    return null;
  }
  return trimmed;
}

export function sanitizeCampaignToken(raw, maxLen = 64) {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed || trimmed.length > maxLen || CONTROL_CHARS_PATTERN.test(trimmed)) {
    return null;
  }
  if (trimmed.includes("://") || trimmed.includes("@") || trimmed.includes("..")) {
    return null;
  }
  const pattern = maxLen <= 48 ? SAFE_SLUG_PATTERN : SAFE_CAMPAIGN_PATTERN;
  return pattern.test(trimmed) ? trimmed : null;
}

export function resolveAttribution({
  utmSource,
  ref,
  utmMedium,
  utmCampaign,
  referrer,
  ownHosts = DEFAULT_OWN_HOSTS,
} = {}) {
  const rawExplicit = utmSource ?? ref;
  const normalizedExplicit = normalizeSourceTag(rawExplicit);
  const explicitSource =
    normalizedExplicit && normalizedExplicit !== "direct" ? normalizedExplicit : null;

  const referrerHost = extractReferrerHost(referrer, ownHosts);
  const inferredSource = inferSourceFromHost(referrerHost);

  let source = "direct";
  if (explicitSource) {
    source = explicitSource;
  } else if (normalizedExplicit === "direct") {
    source = "direct";
  } else if (inferredSource) {
    source = inferredSource;
  }

  return {
    source,
    explicitSource,
    referrerHost,
    utmMedium: sanitizeCampaignToken(utmMedium, 48),
    utmCampaign: sanitizeCampaignToken(utmCampaign, 64),
  };
}

export function shouldStartNewSession(existingSession, incoming) {
  if (!existingSession || !incoming) return false;
  const currentSource = existingSession.utmSource || "direct";

  if (incoming.explicitSource) {
    if (incoming.explicitSource !== currentSource) return true;
    if (incoming.utmCampaign && incoming.utmCampaign !== existingSession.utmCampaign) {
      return true;
    }
    if (incoming.utmMedium && incoming.utmMedium !== existingSession.utmMedium) {
      return true;
    }
    return false;
  }

  // On SPA navigations, document.referrer stays pinned to the initial landing referrer.
  // Only split into a new session if a genuinely different external referrer arrived.
  if (incoming.referrerHost && incoming.source !== "direct") {
    if (
      incoming.referrerHost !== existingSession.referrer &&
      incoming.source !== currentSource
    ) {
      return true;
    }
  }

  return false;
}

export function formatSourceLabel(source) {
  if (!source) return "Direct";
  const lower = String(source).toLowerCase();
  return SOURCE_LABELS[lower] || lower;
}

export function sanitizeFingerprint(raw) {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!SAFE_FINGERPRINT_PATTERN.test(trimmed)) return null;
  return trimmed;
}

export function sanitizePath(rawPath, { required = false } = {}) {
  if (rawPath === undefined || rawPath === null || rawPath === "") {
    return required ? { ok: true, value: "/" } : { ok: true, value: null };
  }
  if (typeof rawPath !== "string") {
    return { ok: false, error: "Invalid path" };
  }

  const trimmed = rawPath.trim();
  if (!trimmed) {
    return required ? { ok: true, value: "/" } : { ok: true, value: null };
  }
  if (
    trimmed.length > 256 ||
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    CONTROL_CHARS_PATTERN.test(trimmed) ||
    /[\\<>"'`]/.test(trimmed) ||
    trimmed.includes("..")
  ) {
    return { ok: false, error: "Invalid path" };
  }

  let parsed;
  try {
    parsed = new URL(trimmed, "https://portfolio.local");
  } catch {
    return { ok: false, error: "Invalid path" };
  }

  if (parsed.origin !== "https://portfolio.local") {
    return { ok: false, error: "Invalid path" };
  }

  const pathname = parsed.pathname.replace(/\/{2,}/g, "/");
  if (!/^\/[a-zA-Z0-9/_-]*$/.test(pathname) || pathname.length > 100) {
    return { ok: false, error: "Invalid path" };
  }

  // Only keep safe public UI query params (e.g., ?os=ghibli); strip everything private.
  const keptParams = new URLSearchParams();
  for (const [key, val] of parsed.searchParams.entries()) {
    const cleanKey = key.toLowerCase();
    if (!ALLOWED_QUERY_PARAMS.has(cleanKey)) continue;
    const cleanVal = val.trim().toLowerCase();
    if (/^[a-z0-9_-]{1,32}$/.test(cleanVal)) {
      keptParams.set(cleanKey, cleanVal);
    }
  }
  const search = keptParams.toString() ? `?${keptParams.toString()}` : "";

  let hash = "";
  if (parsed.hash) {
    if (!/^#[a-zA-Z0-9./_-]{1,80}$/.test(parsed.hash)) {
      return { ok: false, error: "Invalid path hash" };
    }
    hash = parsed.hash;
  }

  const clean = `${pathname}${search}${hash}`;
  if (clean.length > 160) {
    return { ok: false, error: "Path too long" };
  }
  return { ok: true, value: clean };
}

export function sanitizeTarget(rawTarget) {
  if (rawTarget === undefined || rawTarget === null || rawTarget === "") {
    return { ok: true, value: null };
  }
  if (typeof rawTarget !== "string") {
    return { ok: false, error: "Invalid event target" };
  }

  const trimmed = rawTarget.trim().replace(/^#/, "");
  if (!trimmed) {
    return { ok: true, value: null };
  }
  if (
    trimmed.length > 64 ||
    CONTROL_CHARS_PATTERN.test(trimmed) ||
    trimmed.includes("://") ||
    trimmed.includes("@") ||
    trimmed.includes("..") ||
    !SAFE_TARGET_PATTERN.test(trimmed)
  ) {
    return { ok: false, error: "Invalid event target" };
  }

  return { ok: true, value: trimmed };
}

export function sanitizeEventProperties(rawProps) {
  if (rawProps === undefined || rawProps === null) {
    return { ok: true, value: {} };
  }
  if (typeof rawProps !== "object" || Array.isArray(rawProps)) {
    return { ok: false, error: "Invalid event properties" };
  }

  const keys = Object.keys(rawProps);
  for (const key of keys) {
    if (key !== "target") {
      return { ok: false, error: "Unsupported event property" };
    }
  }

  const targetResult = sanitizeTarget(rawProps.target);
  if (!targetResult.ok) {
    return targetResult;
  }

  return {
    ok: true,
    value: targetResult.value ? { target: targetResult.value } : {},
  };
}

export function sanitizeEventCategory(rawCategory, eventName) {
  if (typeof rawCategory === "string") {
    const trimmed = rawCategory.trim().toLowerCase();
    if (/^[a-z0-9_-]{1,32}$/.test(trimmed)) {
      return trimmed;
    }
  }
  return DEFAULT_EVENT_CATEGORIES[eventName] || "interaction";
}

export function sanitizeTitle(rawTitle) {
  if (typeof rawTitle !== "string") return null;
  const cleaned = rawTitle.replace(/[\u0000-\u001F\u007F]+/g, " ").replace(/\s+/g, " ").trim();
  return cleaned ? cleaned.slice(0, 120) : null;
}

export function sanitizeInt(raw, min, max) {
  if (raw === undefined || raw === null || raw === "") return null;
  const num = Number(raw);
  if (!Number.isFinite(num)) return null;
  const rounded = Math.round(num);
  if (rounded < min || rounded > max) return null;
  return rounded;
}

function parseUserAgentMeta(ua = "") {
  if (!ua || typeof ua !== "string") {
    return { device: "unknown", browser: "unknown", os: "unknown" };
  }
  let device = "desktop";
  if (/tablet|ipad/i.test(ua)) device = "tablet";
  else if (/mobile|iphone|android/i.test(ua)) device = "mobile";

  let browser = "unknown";
  if (/edg(?:e|a|ios)?\//i.test(ua)) browser = "Edge";
  else if (/opr\/|opera/i.test(ua)) browser = "Opera";
  else if (/firefox|fxios/i.test(ua)) browser = "Firefox";
  else if (/chrome|crios/i.test(ua)) browser = "Chrome";
  else if (/safari/i.test(ua)) browser = "Safari";

  let os = "unknown";
  if (/iphone|ipad|ipod/i.test(ua)) os = "iOS";
  else if (/android/i.test(ua)) os = "Android";
  else if (/windows/i.test(ua)) os = "Windows";
  else if (/mac os x|macintosh/i.test(ua)) os = "macOS";
  else if (/cros/i.test(ua)) os = "ChromeOS";
  else if (/linux/i.test(ua)) os = "Linux";

  return { device, browser, os };
}

function sanitizeShortLabel(raw, maxLen = 32) {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > maxLen || CONTROL_CHARS_PATTERN.test(trimmed)) {
    return null;
  }
  if (!/^[a-zA-Z0-9 ._-]+$/.test(trimmed)) return null;
  return trimmed;
}

export function sanitizeClientMeta({ device, browser, os } = {}, userAgent = "") {
  const parsed = parseUserAgentMeta(userAgent);
  const rawDevice = typeof device === "string" ? device.trim().toLowerCase() : "";
  const cleanDevice = ALLOWED_DEVICES.has(rawDevice) && rawDevice !== "unknown"
    ? rawDevice
    : parsed.device;

  const cleanBrowser = sanitizeShortLabel(browser, 32);
  const cleanOs = sanitizeShortLabel(os, 32);

  return {
    device: cleanDevice,
    browser: cleanBrowser && cleanBrowser.toLowerCase() !== "unknown" ? cleanBrowser : parsed.browser,
    os: cleanOs && cleanOs.toLowerCase() !== "unknown" ? cleanOs : parsed.os,
  };
}

function sanitizeGeoHeader(raw, maxLen = 64) {
  if (typeof raw !== "string") return null;
  let value = raw.trim();
  if (!value) return null;
  try {
    value = decodeURIComponent(value);
  } catch {
    // Keep original if not valid percent-encoding
  }
  value = value.replace(/[\u0000-\u001F\u007F]+/g, " ").replace(/\s+/g, " ").trim();
  if (!value || value === "XX" || value === "T1" || value.toLowerCase() === "unknown") {
    return null;
  }
  if (!/^[\p{L}\p{N} .,'()_-]+$/u.test(value)) {
    return null;
  }
  return value.slice(0, maxLen);
}

export function extractGeoFromHeaders(headers) {
  if (!headers || typeof headers.get !== "function") {
    return { country: null, city: null, region: null };
  }
  const country = sanitizeGeoHeader(
    headers.get("x-vercel-ip-country") || headers.get("cf-ipcountry"),
    8
  );
  const city = sanitizeGeoHeader(
    headers.get("x-vercel-ip-city") || headers.get("cf-ipcity"),
    64
  );
  const region = sanitizeGeoHeader(
    headers.get("x-vercel-ip-country-region") || headers.get("cf-region"),
    64
  );
  return { country, city, region };
}

function constantTimeEquals(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

export function isAdminRequest(request, rawPath = null, env = process.env) {
  const expectedPassword = env?.ANALYTICS_PASSWORD;
  const authCookie = request?.cookies?.get?.("analytics_auth")?.value;
  if (expectedPassword && authCookie && constantTimeEquals(authCookie, expectedPassword)) {
    return true;
  }

  if (typeof rawPath === "string" && /^\/admin(?:\/|$|\?|#)/i.test(rawPath.trim())) {
    return true;
  }

  const refererHeader = request?.headers?.get?.("referer");
  if (refererHeader) {
    try {
      const refUrl = new URL(refererHeader);
      if (/^\/admin(?:\/|$)/i.test(refUrl.pathname)) {
        return true;
      }
    } catch {
      // Ignore malformed referer
    }
  }

  return false;
}
