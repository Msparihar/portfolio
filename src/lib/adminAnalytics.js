// Admin-only analytics helpers: source normalization, privacy sanitization,
// bounded aggregation, and session journey formatting.

import portfolio from "../config/portfolio.json";

export const DEFAULT_SESSIONS_LIMIT = 15;
export const MAX_SESSIONS_LIMIT = 25;
export const MAX_JOURNEY_STEPS = 20;
export const MAX_TRAFFIC_SOURCES = 15;
export const MAX_REFERRER_ROWS = 20;
export const MAX_UTM_ROWS = 15;
export const MAX_EVENT_ROWS = 20;
export const MAX_SESSION_EVENTS_FETCH = 40;
export const MAX_SESSION_PAGEVIEWS_FETCH = 25;
export const MAX_SOURCE_GROUPS_FETCH = 2000;

export const VALID_ALERT_STATUSES = new Set([
  "sent",
  "failed",
  "unconfigured",
  "pending",
]);

export const JOURNEY_ACTION_EVENTS = new Set([
  "project_open",
  "section_view",
  "external_click",
  "resume_request",
  "ghibli_open",
  "ghibli_exit",
  "contact_click",
]);

const SELF_HOSTS = new Set([
  "manishsingh.tech",
  "www.manishsingh.tech",
  "localhost",
  "127.0.0.1",
]);

const PRIVATE_TLDS = new Set([
  "local",
  "localhost",
  "internal",
  "lan",
  "home",
  "corp",
  "arpa",
  "localdomain",
  "intranet",
  "private",
]);

const TWO_PART_TLDS = new Set([
  "co.uk",
  "org.uk",
  "ac.uk",
  "co.in",
  "org.in",
  "net.in",
  "com.au",
  "net.au",
  "org.au",
  "co.jp",
  "ne.jp",
  "com.br",
  "co.nz",
  "co.za",
  "com.sg",
  "com.mx",
  "co.kr",
]);

const SOURCE_ALIASES = {
  // Primary short ref codes and normalized equivalents
  ln: { key: "linkedin", label: "LinkedIn" },
  li: { key: "linkedin", label: "LinkedIn" },
  lnkd: { key: "linkedin", label: "LinkedIn" },
  linkedin: { key: "linkedin", label: "LinkedIn" },

  tw: { key: "twitter", label: "Twitter / X" },
  x: { key: "twitter", label: "Twitter / X" },
  tco: { key: "twitter", label: "Twitter / X" },
  twitter: { key: "twitter", label: "Twitter / X" },

  gh: { key: "github", label: "GitHub" },
  github: { key: "github", label: "GitHub" },

  cv: { key: "resume", label: "Resume" },
  resume: { key: "resume", label: "Resume" },
  pdf: { key: "resume", label: "Resume" },

  em: { key: "email", label: "Email" },
  email: { key: "email", label: "Email" },
  mail: { key: "email", label: "Email" },
  newsletter: { key: "email", label: "Email" },

  bl: { key: "blog", label: "Blog" },
  blog: { key: "blog", label: "Blog" },

  // Common platform sources so tagged links and referrers merge cleanly
  google: { key: "google", label: "Google" },
  bing: { key: "bing", label: "Bing" },
  duckduckgo: { key: "duckduckgo", label: "DuckDuckGo" },
  ddg: { key: "duckduckgo", label: "DuckDuckGo" },
  brave: { key: "brave", label: "Brave Search" },
  reddit: { key: "reddit", label: "Reddit" },
  hn: { key: "hackernews", label: "Hacker News" },
  hackernews: { key: "hackernews", label: "Hacker News" },
  yc: { key: "ycombinator", label: "Y Combinator" },
  ycombinator: { key: "ycombinator", label: "Y Combinator" },
  youtube: { key: "youtube", label: "YouTube" },
  yt: { key: "youtube", label: "YouTube" },
  chatgpt: { key: "chatgpt", label: "ChatGPT" },
  openai: { key: "chatgpt", label: "ChatGPT" },
  perplexity: { key: "perplexity", label: "Perplexity" },
  claude: { key: "claude", label: "Claude" },
  medium: { key: "medium", label: "Medium" },
  substack: { key: "substack", label: "Substack" },
  devto: { key: "devto", label: "DEV.to" },
  hashnode: { key: "hashnode", label: "Hashnode" },
  producthunt: { key: "producthunt", label: "Product Hunt" },
  ph: { key: "producthunt", label: "Product Hunt" },
  facebook: { key: "facebook", label: "Facebook" },
  fb: { key: "facebook", label: "Facebook" },
  instagram: { key: "instagram", label: "Instagram" },
  ig: { key: "instagram", label: "Instagram" },
  threads: { key: "threads", label: "Threads" },
  bluesky: { key: "bluesky", label: "Bluesky" },
  bsky: { key: "bluesky", label: "Bluesky" },
  discord: { key: "discord", label: "Discord" },
  slack: { key: "slack", label: "Slack" },
  whatsapp: { key: "whatsapp", label: "WhatsApp" },
  wa: { key: "whatsapp", label: "WhatsApp" },
  telegram: { key: "telegram", label: "Telegram" },
  wellfound: { key: "wellfound", label: "Wellfound" },
  indeed: { key: "indeed", label: "Indeed" },
  glassdoor: { key: "glassdoor", label: "Glassdoor" },
};

const EMPTY_SOURCE_TOKENS = new Set([
  "",
  "direct",
  "(direct)",
  "none",
  "(none)",
  "null",
  "undefined",
  "unknown",
]);

const KNOWN_HOST_RULES = [
  { match: (h) => h === "linkedin.com" || h.endsWith(".linkedin.com") || h === "lnkd.in", result: { key: "linkedin", label: "LinkedIn" } },
  { match: (h) => h === "twitter.com" || h.endsWith(".twitter.com") || h === "x.com" || h.endsWith(".x.com") || h === "t.co", result: { key: "twitter", label: "Twitter / X" } },
  { match: (h) => h === "github.com" || h.endsWith(".github.com") || h === "github.io" || h.endsWith(".github.io"), result: { key: "github", label: "GitHub" } },
  { match: (h) => h === "mail.google.com" || h === "outlook.live.com" || h === "outlook.office.com" || h === "outlook.office365.com" || h === "mail.yahoo.com" || h === "mail.proton.me" || h === "proton.me" || h === "fastmail.com" || h.endsWith(".fastmail.com"), result: { key: "email", label: "Email" } },
  { match: (h) => h === "google.com" || /^google\.[a-z]{2,3}(\.[a-z]{2})?$/.test(h) || /\.google\.[a-z]{2,3}(\.[a-z]{2})?$/.test(h), result: { key: "google", label: "Google" } },
  { match: (h) => h === "bing.com" || h.endsWith(".bing.com"), result: { key: "bing", label: "Bing" } },
  { match: (h) => h === "duckduckgo.com" || h.endsWith(".duckduckgo.com"), result: { key: "duckduckgo", label: "DuckDuckGo" } },
  { match: (h) => h === "search.brave.com" || h === "brave.com", result: { key: "brave", label: "Brave Search" } },
  { match: (h) => h === "reddit.com" || h.endsWith(".reddit.com") || h === "redd.it", result: { key: "reddit", label: "Reddit" } },
  { match: (h) => h === "news.ycombinator.com", result: { key: "hackernews", label: "Hacker News" } },
  { match: (h) => h === "ycombinator.com" || h.endsWith(".ycombinator.com"), result: { key: "ycombinator", label: "Y Combinator" } },
  { match: (h) => h === "youtube.com" || h.endsWith(".youtube.com") || h === "youtu.be", result: { key: "youtube", label: "YouTube" } },
  { match: (h) => h === "chatgpt.com" || h === "chat.openai.com" || h === "openai.com", result: { key: "chatgpt", label: "ChatGPT" } },
  { match: (h) => h === "perplexity.ai" || h.endsWith(".perplexity.ai"), result: { key: "perplexity", label: "Perplexity" } },
  { match: (h) => h === "claude.ai" || h.endsWith(".claude.ai"), result: { key: "claude", label: "Claude" } },
  { match: (h) => h === "medium.com" || h.endsWith(".medium.com"), result: { key: "medium", label: "Medium" } },
  { match: (h) => h === "substack.com" || h.endsWith(".substack.com"), result: { key: "substack", label: "Substack" } },
  { match: (h) => h === "dev.to", result: { key: "devto", label: "DEV.to" } },
  { match: (h) => h === "hashnode.dev" || h.endsWith(".hashnode.dev") || h === "hashnode.com", result: { key: "hashnode", label: "Hashnode" } },
  { match: (h) => h === "producthunt.com" || h.endsWith(".producthunt.com"), result: { key: "producthunt", label: "Product Hunt" } },
  { match: (h) => h === "facebook.com" || h.endsWith(".facebook.com") || h === "fb.com" || h.endsWith(".fb.com"), result: { key: "facebook", label: "Facebook" } },
  { match: (h) => h === "instagram.com" || h.endsWith(".instagram.com"), result: { key: "instagram", label: "Instagram" } },
  { match: (h) => h === "threads.net" || h.endsWith(".threads.net"), result: { key: "threads", label: "Threads" } },
  { match: (h) => h === "bsky.app" || h.endsWith(".bsky.app"), result: { key: "bluesky", label: "Bluesky" } },
  { match: (h) => h === "discord.com" || h.endsWith(".discord.com") || h === "discord.gg", result: { key: "discord", label: "Discord" } },
  { match: (h) => h === "slack.com" || h.endsWith(".slack.com"), result: { key: "slack", label: "Slack" } },
  { match: (h) => h === "wa.me" || h === "whatsapp.com" || h.endsWith(".whatsapp.com"), result: { key: "whatsapp", label: "WhatsApp" } },
  { match: (h) => h === "t.me" || h === "telegram.org" || h.endsWith(".telegram.org"), result: { key: "telegram", label: "Telegram" } },
  { match: (h) => h === "wellfound.com" || h.endsWith(".wellfound.com") || h === "angel.co", result: { key: "wellfound", label: "Wellfound" } },
  { match: (h) => h === "indeed.com" || h.endsWith(".indeed.com"), result: { key: "indeed", label: "Indeed" } },
  { match: (h) => h === "glassdoor.com" || h.endsWith(".glassdoor.com"), result: { key: "glassdoor", label: "Glassdoor" } },
  {
    match: (h) =>
      h === "greenhouse.io" ||
      h.endsWith(".greenhouse.io") ||
      h === "lever.co" ||
      h.endsWith(".lever.co") ||
      h === "ashbyhq.com" ||
      h.endsWith(".ashbyhq.com") ||
      h === "myworkdayjobs.com" ||
      h.endsWith(".myworkdayjobs.com") ||
      h === "workday.com" ||
      h.endsWith(".workday.com") ||
      h === "smartrecruiters.com" ||
      h.endsWith(".smartrecruiters.com") ||
      h === "icims.com" ||
      h.endsWith(".icims.com"),
    result: { key: "jobboard", label: "Job Board / ATS" },
  },
];

const ANDROID_APP_SOURCES = {
  "com.linkedin.android": { key: "linkedin", label: "LinkedIn" },
  "com.twitter.android": { key: "twitter", label: "Twitter / X" },
  "com.github.android": { key: "github", label: "GitHub" },
  "com.google.android.gm": { key: "email", label: "Email" },
  "com.microsoft.office.outlook": { key: "email", label: "Email" },
  "com.google.android.googlequicksearchbox": { key: "google", label: "Google" },
  "com.reddit.frontpage": { key: "reddit", label: "Reddit" },
  "com.slack": { key: "slack", label: "Slack" },
  "com.whatsapp": { key: "whatsapp", label: "WhatsApp" },
  "org.telegram.messenger": { key: "telegram", label: "Telegram" },
  "com.discord": { key: "discord", label: "Discord" },
};

const WORD_CASING_OVERRIDES = {
  github: "GitHub",
  linkedin: "LinkedIn",
  twitter: "Twitter / X",
  x: "Twitter / X",
  pdf: "PDF",
  cv: "CV",
  ai: "AI",
  api: "API",
  ui: "UI",
  ux: "UX",
  os: "OS",
  devlens: "DevLens",
  ghibli: "Ghibli",
  nextjs: "Next.js",
  ios: "iOS",
  macos: "macOS",
  youtube: "YouTube",
  chatgpt: "ChatGPT",
  email: "Email",
  resume: "Resume",
};

const SAFE_PORTFOLIO_SECTIONS = new Set([
  "work",
  "writing",
  "about",
  "experience",
  "contact",
  "resume",
  "menu",
]);

const KNOWN_OS_WORLDS = new Set(["ghibli", "elden-ring", "got"]);

const OS_WORLD_LABELS = {
  ghibli: "Ghibli OS",
  "elden-ring": "Elden Ring OS",
  got: "Game of Thrones OS",
};

const OS_MODE_LABELS = {
  ghibli: "Ghibli mode",
  "elden-ring": "Elden Ring mode",
  got: "Game of Thrones mode",
};

const PATH_SECTION_ALIASES = {
  "/projects": "work",
  "/blog": "writing",
};

const SECTION_TARGET_ALIASES = {
  me: "about",
  projects: "work",
  blog: "writing",
};

const SAME_DEST_BRIDGE_WINDOW_MS = 5000;

function slugifyProjectName(name) {
  return String(name || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

const PROJECT_LABELS_BY_SLUG = new Map([
  ...(portfolio.projects || [])
    .filter((project) => !project._disabled && typeof project?.name === "string")
    .map((project) => [slugifyProjectName(project.name), project.name.trim()])
    .filter(([slug, name]) => Boolean(slug && name)),
  ["novel-reader", "NovelRaven"],
]);

const KNOWN_PROJECT_SLUGS = new Set(PROJECT_LABELS_BY_SLUG.keys());

const PAGE_LABELS = {
  "/": "Home",
  "/work": "Work",
  "/writing": "Writing",
  "/projects": "Projects",
  "/blog": "Blog",
  "/contact": "Contact",
  "/about": "About",
  "/resume": "Resume",
  "/experience": "Experience",
  "/menu": "Menu",
  "/os/ghibli": OS_WORLD_LABELS.ghibli,
  "/os/elden-ring": OS_WORLD_LABELS["elden-ring"],
  "/os/got": OS_WORLD_LABELS.got,
};

const EVENT_DISPLAY_NAMES = {
  engaged: "Engaged",
  project_open: "Project Opened",
  section_view: "Section Viewed",
  external_click: "External Link Clicked",
  resume_request: "Resume Requested",
  ghibli_open: "Ghibli Mode Opened",
  ghibli_exit: "Ghibli Mode Exited",
  contact_click: "Contact Clicked",
};

const ALERT_STATUS_LABELS = {
  sent: "Email sent",
  failed: "Email failed",
  unconfigured: "Email not configured",
  pending: "Email pending",
  none: "No alert",
};

export function clampLimit(
  rawLimit,
  fallback = DEFAULT_SESSIONS_LIMIT,
  max = MAX_SESSIONS_LIMIT
) {
  const parsed = Number.parseInt(String(rawLimit ?? ""), 10);
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  return Math.min(parsed, max);
}

export function sanitizeSlug(rawValue, maxLength = 48) {
  if (typeof rawValue !== "string") return null;
  const trimmed = rawValue.trim();
  if (!trimmed || trimmed.length > maxLength * 2) return null;

  // Reject anything that looks like a URL, email, query string, or markup.
  if (
    trimmed.includes("://") ||
    trimmed.includes("@") ||
    trimmed.includes("?") ||
    trimmed.includes("#") ||
    trimmed.includes("&") ||
    trimmed.includes("=") ||
    trimmed.includes("..") ||
    /[<>{}\r\n\t]/.test(trimmed)
  ) {
    return null;
  }

  const candidate = trimmed.slice(0, maxLength);
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,47}$/.test(candidate)) {
    return null;
  }
  return candidate;
}

export function sanitizeShortLabel(rawValue, maxLength = 32) {
  if (typeof rawValue !== "string") return null;
  const trimmed = rawValue.trim();
  if (!trimmed) return null;
  if (
    trimmed.includes("://") ||
    trimmed.includes("@") ||
    trimmed.includes("?") ||
    trimmed.includes("#") ||
    trimmed.includes("=")
  ) {
    return null;
  }
  const cleaned = trimmed.replace(/[^\w .+-]/g, "").trim().slice(0, maxLength);
  return cleaned || null;
}

function resolveSafeHashPath(rawHash) {
  if (typeof rawHash !== "string") return null;
  const trimmed = rawHash.replace(/^#/, "").trim();
  if (!trimmed || trimmed.length > 80) return null;
  if (
    trimmed.includes("://") ||
    trimmed.includes("@") ||
    trimmed.includes("?") ||
    trimmed.includes("&") ||
    trimmed.includes("=") ||
    trimmed.includes("..") ||
    trimmed.includes("%") ||
    /[<>{}\r\n\t]/.test(trimmed)
  ) {
    return null;
  }

  const normalized = trimmed.replace(/\/+$/, "").toLowerCase();
  if (!normalized || normalized === "home") return "/";

  const section = normalized === "me" ? "about" : normalized;
  if (SAFE_PORTFOLIO_SECTIONS.has(section)) {
    return `/${section}`;
  }

  if (normalized.startsWith("project/")) {
    const slug = normalized.slice("project/".length);
    if (KNOWN_PROJECT_SLUGS.has(slug)) {
      return `/project/${slug}`;
    }
  }

  return null;
}

export function sanitizePath(rawPath) {
  if (typeof rawPath !== "string") return "/";
  const trimmed = rawPath.trim();
  if (!trimmed) return "/";
  if (/[\u0000-\u001F\u007F]/.test(trimmed) || trimmed.includes("..")) {
    return "/";
  }

  let parsed;
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      parsed = new URL(trimmed);
    } catch {
      return "/";
    }
  } else {
    if (trimmed.startsWith("//")) return "/";
    const candidate = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
    if (/^\/[a-zA-Z][a-zA-Z0-9+.-]*:/.test(candidate)) return "/";
    try {
      parsed = new URL(candidate, "https://portfolio.local");
    } catch {
      return "/";
    }
    if (parsed.origin !== "https://portfolio.local") {
      return "/";
    }
  }

  const rawPathname = parsed.pathname || "/";
  const normalizedPath = rawPathname.replace(/\/{2,}/g, "/");
  const cleanPath =
    normalizedPath.length > 1 && normalizedPath.endsWith("/")
      ? normalizedPath.slice(0, -1)
      : normalizedPath;

  if (!/^\/[a-zA-Z0-9._/-]{0,63}$/.test(cleanPath)) {
    return "/";
  }

  const lowerPath = cleanPath.toLowerCase();

  // Keep already-normalized virtual routes strictly bounded to known safe slugs/worlds.
  if (lowerPath === "/project" || lowerPath.startsWith("/project/")) {
    const slug = lowerPath.slice("/project/".length);
    return KNOWN_PROJECT_SLUGS.has(slug) ? `/project/${slug}` : "/";
  }
  if (lowerPath === "/os" || lowerPath.startsWith("/os/")) {
    const world = lowerPath.slice("/os/".length);
    return KNOWN_OS_WORLDS.has(world) ? `/os/${world}` : "/";
  }
  if (SAFE_PORTFOLIO_SECTIONS.has(lowerPath.slice(1))) {
    return lowerPath;
  }

  // On "/", map only known safe OS worlds, Blue Horizon sections, or project slugs.
  // Arbitrary query params, private text, and unknown fragments are dropped.
  if (cleanPath === "/") {
    for (const [rawKey, rawValue] of parsed.searchParams.entries()) {
      if (rawKey.toLowerCase() !== "os") continue;
      const world = rawValue.trim().toLowerCase();
      if (KNOWN_OS_WORLDS.has(world)) {
        return `/os/${world}`;
      }
      break;
    }

    if (parsed.hash) {
      const mappedHash = resolveSafeHashPath(parsed.hash);
      if (mappedHash) return mappedHash;
    }

    return "/";
  }

  return cleanPath;
}

function isIpAddress(host) {
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) return true;
  if (host.includes(":")) return true;
  return false;
}

function toBasePublicDomain(host) {
  const parts = host.split(".").filter(Boolean);
  if (parts.length < 2) return null;
  const tld = parts[parts.length - 1];
  if (PRIVATE_TLDS.has(tld) || !/^[a-z]{2,12}$/.test(tld)) return null;

  const lastTwo = parts.slice(-2).join(".");
  if (parts.length >= 3 && TWO_PART_TLDS.has(lastTwo)) {
    return parts.slice(-3).join(".");
  }
  return lastTwo;
}

export function extractSafeReferrerHost(rawReferrer) {
  if (typeof rawReferrer !== "string") return null;
  const trimmed = rawReferrer.trim();
  if (!trimmed) return null;

  // Handle Android in-app referrers like android-app://com.linkedin.android/
  if (trimmed.toLowerCase().startsWith("android-app://")) {
    const rest = trimmed.slice("android-app://".length).split(/[/?#]/)[0].toLowerCase();
    if (/^[a-z0-9._-]{3,64}$/.test(rest)) {
      return { androidApp: rest };
    }
    return { invalid: true };
  }

  let hostname = null;
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      hostname = new URL(trimmed).hostname.toLowerCase();
    } catch {
      return { invalid: true };
    }
  } else if (/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,12}$/.test(trimmed)) {
    hostname = trimmed.toLowerCase();
  } else {
    return { invalid: true };
  }

  if (!hostname || hostname.length > 128) return { invalid: true };
  if (SELF_HOSTS.has(hostname) || hostname.endsWith(".manishsingh.tech")) {
    return { self: true };
  }
  if (isIpAddress(hostname)) return { invalid: true };

  // Strip common mobile/link-shim prefixes for matching.
  const normalized = hostname.replace(/^(www|m|l|lm|mobile|old)\./, "");
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(normalized)) {
    return { invalid: true };
  }

  const parts = normalized.split(".");
  if (PRIVATE_TLDS.has(parts[parts.length - 1])) {
    return { invalid: true };
  }

  return { host: normalized };
}

function matchKnownHost(host) {
  for (const rule of KNOWN_HOST_RULES) {
    if (rule.match(host)) {
      return rule.result;
    }
  }
  const baseDomain = toBasePublicDomain(host);
  if (!baseDomain) {
    return { key: "other", label: "Other website" };
  }
  return { key: `host:${baseDomain}`, label: baseDomain };
}

function resolveUtmSourceValue(rawUtmSource) {
  if (typeof rawUtmSource !== "string") return null;
  const trimmed = rawUtmSource.trim();
  if (!trimmed) return null;

  const lower = trimmed.toLowerCase();
  if (EMPTY_SOURCE_TOKENS.has(lower)) return null;

  if (SOURCE_ALIASES[lower]) {
    return { ...SOURCE_ALIASES[lower], via: "tag" };
  }

  // If a full URL or hostname was stored in utmSource, infer from its host safely.
  if (trimmed.includes("://") || /^[a-z0-9.-]+\.[a-z]{2,12}$/i.test(trimmed)) {
    const parsed = extractSafeReferrerHost(trimmed);
    if (parsed?.self) return null;
    if (parsed?.host) {
      return { ...matchKnownHost(parsed.host), via: "tag" };
    }
    return null;
  }

  // Strip any accidental query/fragment suffix before validating as a slug.
  const beforeQuery = trimmed.split(/[?#]/)[0].trim();
  const normalizedPrefix = beforeQuery.toLowerCase();
  if (EMPTY_SOURCE_TOKENS.has(normalizedPrefix)) return null;
  if (SOURCE_ALIASES[normalizedPrefix]) {
    return { ...SOURCE_ALIASES[normalizedPrefix], via: "tag" };
  }

  const safeSlug = sanitizeSlug(beforeQuery, 32);
  if (!safeSlug) return null;

  const slugLower = safeSlug.toLowerCase();
  if (SOURCE_ALIASES[slugLower]) {
    return { ...SOURCE_ALIASES[slugLower], via: "tag" };
  }

  return {
    key: `ref:${slugLower}`,
    label: `Link: ${slugLower}`,
    via: "tag",
  };
}

export function resolveReferrerOnly(rawReferrer) {
  const parsed = extractSafeReferrerHost(rawReferrer);
  if (!parsed || parsed.self) {
    return { key: "direct", label: "Direct" };
  }
  if (parsed.androidApp) {
    return (
      ANDROID_APP_SOURCES[parsed.androidApp] || {
        key: "other_app",
        label: "Mobile app",
      }
    );
  }
  if (parsed.invalid || !parsed.host) {
    return { key: "other", label: "Other website" };
  }
  return matchKnownHost(parsed.host);
}

/**
 * Resolves a session to exactly ONE canonical traffic source (avoiding double counting).
 * Precedence:
 *   1. Valid utmSource / ?ref= tag (normalized across short codes & full names)
 *   2. Inferred from referrer hostname (never exposing raw URLs or query strings)
 *   3. Direct
 */
export function resolveTrafficSource({ utmSource, referrer } = {}) {
  const fromTag = resolveUtmSourceValue(utmSource);
  if (fromTag) return fromTag;

  const parsedRef = extractSafeReferrerHost(referrer);
  if (!parsedRef || parsedRef.self) {
    return { key: "direct", label: "Direct", via: "direct" };
  }
  if (parsedRef.androidApp) {
    const matched = ANDROID_APP_SOURCES[parsedRef.androidApp] || {
      key: "other_app",
      label: "Mobile app",
    };
    return { ...matched, via: "referrer" };
  }
  if (parsedRef.invalid || !parsedRef.host) {
    return { key: "other", label: "Other website", via: "referrer" };
  }
  return { ...matchKnownHost(parsedRef.host), via: "referrer" };
}

/**
 * Aggregates grouped session counts into canonical, deduplicated traffic sources.
 * Guarantees each session is counted once and caps the number of rows returned.
 */
export function aggregateTrafficSources(
  sessionGroups,
  totalSessions,
  maxSources = MAX_TRAFFIC_SOURCES
) {
  const buckets = new Map();
  let accounted = 0;

  for (const group of sessionGroups || []) {
    const count = Number(group.count ?? group._count?.id ?? 0);
    if (count <= 0) continue;
    accounted += count;

    const resolved = resolveTrafficSource({
      utmSource: group.utmSource,
      referrer: group.referrer,
    });

    const existing = buckets.get(resolved.key);
    if (existing) {
      existing.sessions += count;
    } else {
      buckets.set(resolved.key, {
        key: resolved.key,
        source: resolved.label,
        label: resolved.label,
        sessions: count,
      });
    }
  }

  // If the DB query hit its fetch cap, fold unaccounted sessions into "Other"
  // rather than inflating Direct.
  if (typeof totalSessions === "number" && totalSessions > accounted) {
    const remainder = totalSessions - accounted;
    const existingOther = buckets.get("other");
    if (existingOther) {
      existingOther.sessions += remainder;
    } else {
      buckets.set("other", {
        key: "other",
        source: "Other",
        label: "Other",
        sessions: remainder,
      });
    }
  }

  const sorted = Array.from(buckets.values()).sort((a, b) => {
    if (b.sessions !== a.sessions) return b.sessions - a.sessions;
    return a.label.localeCompare(b.label);
  });

  if (sorted.length <= maxSources) {
    return sorted;
  }

  const top = sorted.slice(0, maxSources);
  const overflowCount = sorted
    .slice(maxSources)
    .reduce((sum, item) => sum + item.sessions, 0);

  if (overflowCount > 0) {
    const existingOther = top.find((item) => item.key === "other");
    if (existingOther) {
      existingOther.sessions += overflowCount;
    } else {
      top.push({
        key: "other",
        source: "Other",
        label: "Other",
        sessions: overflowCount,
      });
    }
  }

  return top;
}

export function aggregateReferrerGroups(
  referrerGroups,
  directCount = 0,
  maxRows = MAX_REFERRER_ROWS
) {
  const buckets = new Map();

  if (directCount > 0) {
    buckets.set("direct", {
      key: "direct",
      referrer: "Direct",
      sessions: directCount,
    });
  }

  for (const group of referrerGroups || []) {
    const count = Number(group.count ?? group._count?.id ?? group._count?.referrer ?? 0);
    if (count <= 0) continue;

    const resolved = resolveReferrerOnly(group.referrer);
    const existing = buckets.get(resolved.key);
    if (existing) {
      existing.sessions += count;
    } else {
      buckets.set(resolved.key, {
        key: resolved.key,
        referrer: resolved.label,
        sessions: count,
      });
    }
  }

  return Array.from(buckets.values())
    .sort((a, b) => {
      if (b.sessions !== a.sessions) return b.sessions - a.sessions;
      return a.referrer.localeCompare(b.referrer);
    })
    .slice(0, maxRows)
    .map(({ referrer, sessions }) => ({ referrer, sessions }));
}

export function humanizeSlug(slug) {
  if (!slug) return "";
  const cleaned = slug.replace(/^\/+|\/+$/g, "");
  if (!cleaned) return "";

  const lower = cleaned.toLowerCase();
  if (WORD_CASING_OVERRIDES[lower]) {
    return WORD_CASING_OVERRIDES[lower];
  }

  return cleaned
    .split(/[-_/:]+/)
    .filter(Boolean)
    .map((part) => {
      const pLower = part.toLowerCase();
      if (WORD_CASING_OVERRIDES[pLower]) return WORD_CASING_OVERRIDES[pLower];
      return part.charAt(0).toUpperCase() + part.slice(1);
    })
    .join(" ");
}

export function formatPageLabel(rawPath) {
  const path = sanitizePath(rawPath);
  if (PAGE_LABELS[path]) return PAGE_LABELS[path];
  if (path.startsWith("/project/")) {
    const slug = path.slice("/project/".length);
    const projectName = PROJECT_LABELS_BY_SLUG.get(slug);
    if (projectName) return `Project: ${projectName}`;
  }
  const segments = path.split("/").filter(Boolean);
  if (segments.length === 0) return "Home";
  return segments.map(humanizeSlug).join(" / ");
}

export function formatEventDisplayName(rawName) {
  if (typeof rawName !== "string") return "Event";
  const slug = sanitizeSlug(rawName, 48);
  if (!slug) return "Event";
  const lower = slug.toLowerCase();
  if (EVENT_DISPLAY_NAMES[lower]) return EVENT_DISPLAY_NAMES[lower];
  return humanizeSlug(lower);
}

function readSafeProperties(rawProperties) {
  if (!rawProperties || typeof rawProperties !== "object" || Array.isArray(rawProperties)) {
    return { target: null, alertStatus: null };
  }

  const target =
    typeof rawProperties.target === "string"
      ? sanitizeSlug(rawProperties.target, 48)
      : null;

  let alertStatus = null;
  if (typeof rawProperties.alertStatus === "string") {
    const normalized = rawProperties.alertStatus.trim().toLowerCase();
    if (VALID_ALERT_STATUSES.has(normalized)) {
      alertStatus = normalized;
    }
  }

  return { target, alertStatus };
}

export function formatJourneyAction(type, target, isFirst = false) {
  const prettyTarget = target ? humanizeSlug(target) : null;

  switch (type) {
    case "pageview": {
      const pageName = formatPageLabel(target || "/");
      return isFirst ? `Landed on ${pageName}` : `Visited ${pageName}`;
    }
    case "section_view":
      return prettyTarget ? `Viewed ${prettyTarget}` : "Viewed section";
    case "project_open": {
      const projectName = target
        ? PROJECT_LABELS_BY_SLUG.get(target.toLowerCase()) || prettyTarget
        : null;
      return projectName ? `Opened project: ${projectName}` : "Opened a project";
    }
    case "external_click":
      return prettyTarget ? `Clicked link: ${prettyTarget}` : "Clicked external link";
    case "resume_request": {
      if (prettyTarget && prettyTarget.toLowerCase() !== "resume") {
        return `Requested resume (${prettyTarget})`;
      }
      return "Requested resume";
    }
    case "ghibli_open": {
      const world = typeof target === "string" ? target.toLowerCase() : "ghibli";
      return `Entered ${OS_MODE_LABELS[world] || OS_MODE_LABELS.ghibli}`;
    }
    case "ghibli_exit": {
      const world = typeof target === "string" ? target.toLowerCase() : "ghibli";
      return `Exited ${OS_MODE_LABELS[world] || OS_MODE_LABELS.ghibli}`;
    }
    case "contact_click":
      return prettyTarget ? `Clicked contact: ${prettyTarget}` : "Clicked contact";
    default:
      return null;
  }
}

export function resolveEngagementAndAlert(events) {
  const engagedEvents = (events || []).filter(
    (e) => typeof e?.name === "string" && e.name.trim().toLowerCase() === "engaged"
  );

  if (engagedEvents.length === 0) {
    return {
      engagement: {
        engaged: false,
        label: "Brief visit",
        engagedAt: null,
      },
      emailAlert: {
        status: "none",
        label: ALERT_STATUS_LABELS.none,
      },
    };
  }

  const firstEngagedAt = engagedEvents[0]?.createdAt
    ? new Date(engagedEvents[0].createdAt).toISOString()
    : null;

  // Prefer "sent" if any engaged event succeeded; otherwise use the latest valid status.
  let resolvedStatus = "none";
  for (const evt of engagedEvents) {
    const { alertStatus } = readSafeProperties(evt.properties);
    if (!alertStatus) continue;
    if (alertStatus === "sent") {
      resolvedStatus = "sent";
      break;
    }
    resolvedStatus = alertStatus;
  }

  return {
    engagement: {
      engaged: true,
      label: "Engaged",
      engagedAt: firstEngagedAt,
    },
    emailAlert: {
      status: resolvedStatus,
      label: ALERT_STATUS_LABELS[resolvedStatus] || ALERT_STATUS_LABELS.none,
    },
  };
}

function normalizeDeviceInfo(visitor) {
  const rawType = typeof visitor?.device === "string" ? visitor.device.trim().toLowerCase() : "";
  let type = "unknown";
  let label = "Unknown";
  if (rawType === "mobile") {
    type = "mobile";
    label = "Mobile";
  } else if (rawType === "tablet") {
    type = "tablet";
    label = "Tablet";
  } else if (rawType === "desktop") {
    type = "desktop";
    label = "Desktop";
  }

  const browser = sanitizeShortLabel(visitor?.browser, 24);
  const os = sanitizeShortLabel(visitor?.os, 24);
  const country = sanitizeShortLabel(visitor?.country, 24);

  return {
    type,
    label,
    browser: browser && browser.toLowerCase() !== "unknown" ? browser : null,
    os: os && os.toLowerCase() !== "unknown" ? os : null,
    country: country && country.toLowerCase() !== "unknown" ? country : null,
  };
}

function getTimelineDestinationKey(item) {
  if (!item) return null;

  if (item.type === "pageview") {
    const path = typeof item.target === "string" ? item.target.toLowerCase() : "/";
    if (PATH_SECTION_ALIASES[path]) {
      return `section:${PATH_SECTION_ALIASES[path]}`;
    }
    const bare = path.slice(1);
    if (SAFE_PORTFOLIO_SECTIONS.has(bare)) {
      return `section:${bare}`;
    }
    if (path.startsWith("/project/")) {
      const slug = path.slice("/project/".length);
      return KNOWN_PROJECT_SLUGS.has(slug) ? `project:${slug}` : null;
    }
    if (path.startsWith("/os/")) {
      const world = path.slice("/os/".length);
      return KNOWN_OS_WORLDS.has(world) ? `os:${world}` : null;
    }
    return null;
  }

  if (item.type === "section_view" && typeof item.target === "string") {
    const raw = item.target.trim().toLowerCase();
    const normalized = SECTION_TARGET_ALIASES[raw] || raw;
    return SAFE_PORTFOLIO_SECTIONS.has(normalized) ? `section:${normalized}` : null;
  }

  if (item.type === "project_open" && typeof item.target === "string") {
    const slug = item.target.trim().toLowerCase();
    return KNOWN_PROJECT_SLUGS.has(slug) ? `project:${slug}` : null;
  }

  if (item.type === "ghibli_open") {
    const world =
      typeof item.target === "string" && item.target.trim()
        ? item.target.trim().toLowerCase()
        : "ghibli";
    return KNOWN_OS_WORLDS.has(world) ? `os:${world}` : null;
  }

  return null;
}

function collapseTimelineDuplicates(rawTimeline) {
  const deduped = [];

  for (const item of rawTimeline) {
    const prev = deduped[deduped.length - 1];
    if (prev && prev.type === item.type && prev.target === item.target) {
      continue;
    }

    const itemDest = getTimelineDestinationKey(item);
    const prevDest = getTimelineDestinationKey(prev);

    if (itemDest && prev && prevDest && itemDest === prevDest) {
      if (prev.type === "pageview" && item.type !== "pageview") {
        // Preserve the initial landing pageview ("Landed on ...") instead of
        // duplicating it with the paired route event; for later steps, keep the
        // richer action event instead of "Visited ...".
        if (deduped.length === 1) {
          continue;
        }
        deduped[deduped.length - 1] = item;
        continue;
      }

      if (prev.type !== "pageview" && item.type === "pageview") {
        // If an action event slightly preceded the initial landing pageview,
        // restore the landing pageview at index 0.
        if (
          deduped.length === 1 &&
          Math.abs(item.ts - prev.ts) <= SAME_DEST_BRIDGE_WINDOW_MS
        ) {
          deduped[0] = { ...item, ts: Math.min(prev.ts, item.ts) };
        }
        continue;
      }
    }

    // Handle exiting OS mode directly into a section/project (e.g. Back button):
    // client emits [pageview /work, ghibli_exit, section_view work] together.
    if (
      itemDest &&
      item.type !== "pageview" &&
      prev?.type === "ghibli_exit" &&
      deduped.length >= 3
    ) {
      const beforeExit = deduped[deduped.length - 2];
      if (
        beforeExit?.type === "pageview" &&
        getTimelineDestinationKey(beforeExit) === itemDest &&
        Math.abs(item.ts - beforeExit.ts) <= SAME_DEST_BRIDGE_WINDOW_MS
      ) {
        deduped.splice(deduped.length - 2, 1);
      }
    }

    deduped.push(item);
  }

  return deduped;
}

/**
 * Serializes a Prisma Session (with visitor, pageViews, events) into a strictly
 * sanitized, bounded, anonymous session journey for the admin dashboard.
 * Never exposes fingerprints, DB IDs, raw referrers, query strings, or raw inputs.
 */
export function serializeSessionJourney(session, index = 0) {
  const startedAtDate = session?.startedAt ? new Date(session.startedAt) : new Date();
  const startedAtMs = startedAtDate.getTime();

  const source = resolveTrafficSource({
    utmSource: session?.utmSource,
    referrer: session?.referrer,
  });

  const device = normalizeDeviceInfo(session?.visitor);
  const entryPage = sanitizePath(session?.entryPage || session?.pageViews?.[0]?.path || "/");

  const { engagement, emailAlert } = resolveEngagementAndAlert(session?.events);

  // Build unified chronological timeline of sanitized pageviews + allowed journey events.
  const rawTimeline = [];
  let maxActivityMs = startedAtMs;
  let summedDurationSec = 0;

  if (session?.endedAt) {
    const endMs = new Date(session.endedAt).getTime();
    if (Number.isFinite(endMs) && endMs > maxActivityMs) {
      maxActivityMs = endMs;
    }
  }

  for (const pv of session?.pageViews || []) {
    const ts = pv?.viewedAt ? new Date(pv.viewedAt).getTime() : startedAtMs;
    if (Number.isFinite(ts) && ts > maxActivityMs) maxActivityMs = ts;
    if (typeof pv?.duration === "number" && pv.duration > 0 && pv.duration <= 3600) {
      summedDurationSec += Math.round(pv.duration);
    }

    const cleanPath = sanitizePath(pv?.path);
    rawTimeline.push({
      type: "pageview",
      target: cleanPath,
      ts: Number.isFinite(ts) ? ts : startedAtMs,
      order: 0,
    });
  }

  for (const evt of session?.events || []) {
    const ts = evt?.createdAt ? new Date(evt.createdAt).getTime() : startedAtMs;
    if (Number.isFinite(ts) && ts > maxActivityMs) maxActivityMs = ts;

    const name = typeof evt?.name === "string" ? evt.name.trim().toLowerCase() : "";
    if (!JOURNEY_ACTION_EVENTS.has(name)) continue;

    const { target } = readSafeProperties(evt.properties);
    rawTimeline.push({
      type: name,
      target,
      ts: Number.isFinite(ts) ? ts : startedAtMs,
      order: 1,
    });
  }

  // Fallback to entry page if session had neither pageviews nor journey events.
  if (rawTimeline.length === 0 && entryPage) {
    rawTimeline.push({
      type: "pageview",
      target: entryPage,
      ts: startedAtMs,
      order: 0,
    });
  }

  rawTimeline.sort((a, b) => (a.ts !== b.ts ? a.ts - b.ts : a.order - b.order));

  // Collapse consecutive identical steps and duplicate same-destination
  // pageview + route-action pairs so journeys stay concise and accurate.
  const deduped = collapseTimelineDuplicates(rawTimeline);

  const totalActions = deduped.length;
  const cappedSteps = deduped.slice(0, MAX_JOURNEY_STEPS).map((item, idx) => {
    const offsetSec = Math.max(0, Math.round((item.ts - startedAtMs) / 1000));
    const label = formatJourneyAction(item.type, item.target, idx === 0);
    return {
      type: item.type,
      label,
      target: item.type === "pageview" ? item.target : item.target || null,
      offsetSec,
      at: new Date(item.ts).toISOString(),
    };
  });

  const elapsedSec = Math.max(0, Math.round((maxActivityMs - startedAtMs) / 1000));
  const durationSec = Math.min(3600, Math.max(summedDurationSec, elapsedSec));

  return {
    key: `session-${index + 1}`,
    source,
    startedAt: startedAtDate.toISOString(),
    durationSec,
    device,
    entryPage,
    pageCount: (session?.pageViews || []).length,
    actionCount: totalActions,
    actions: cappedSteps,
    hasMoreActions: totalActions > MAX_JOURNEY_STEPS,
    engagement,
    emailAlert,
  };
}
