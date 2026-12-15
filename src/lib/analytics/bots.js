// Bot, crawler, headless browser, and link-preview detection.
// Patterns adapted from Woodle analytics without sharing any data.

const NAMED_BOTS = [
  [/LinkedInBot/i, "LinkedIn"],
  [/Slackbot|Slack-ImgProxy|Slack-LinkExpanding/i, "Slack"],
  [/WhatsApp/i, "WhatsApp"],
  [/TelegramBot/i, "Telegram"],
  [/Discordbot/i, "Discord"],
  [/Twitterbot/i, "X (Twitter)"],
  [/facebookexternalhit|Facebot|meta-externalagent|meta-externalfetcher/i, "Facebook"],
  [/Pinterestbot|Redditbot|SkypeUriPreview|Embedly|Quora Link Preview|vkShare|AppleNewsBot/i, "Link preview"],
  [/Googlebot|Google-InspectionTool|AdsBot-Google|Mediapartners-Google|GoogleOther|Storebot-Google|Google-Read-Aloud/i, "Google"],
  [/bingbot|BingPreview|msnbot|adidxbot/i, "Bing"],
  [/Applebot/i, "Apple"],
  [/YandexBot|Baiduspider|DuckDuckBot|PetalBot|SeznamBot|Sogou|Qwantify|Exabot/i, "Search engine"],
  [/GPTBot|ChatGPT-User|OAI-SearchBot|ClaudeBot|Claude-User|anthropic-ai|PerplexityBot|Perplexity-User|CCBot|Bytespider|Amazonbot|Meta-ExternalAgent/i, "AI crawler"],
  [/AhrefsBot|SemrushBot|MJ12bot|DotBot|DataForSeoBot|BLEXBot|Screaming Frog|SiteAuditBot/i, "SEO crawler"],
  [/Lighthouse|Chrome-Lighthouse|PageSpeed|GTmetrix|Pingdom|UptimeRobot|uptime-kuma|StatusCake|Better Stack|Datadog/i, "Speed or uptime check"],
  [/HeadlessChrome|PhantomJS|Puppeteer|Playwright|Selenium|WebDriver/i, "Headless browser"],
  [/curl\/|wget|python-requests|python-urllib|httpx|aiohttp|Go-http-client|node-fetch|undici|axios|okhttp|Java\/|libwww-perl|Ruby|PHP\//i, "Script"],
  [/Microsoft Office|Outlook-iOS|YahooMailProxy|GoogleImageProxy|Thunderbird/i, "Mail preview"],
  [/bot\b|bot\/|crawler|spider|scraper|preview|scan|validator|checker|monitor/i, "Bot"],
];

const PREVIEW_HEADER_PATTERN = /prefetch|preview|prerender/i;

export function botFromAgent(userAgent = "") {
  const ua = typeof userAgent === "string" ? userAgent : "";
  const hit = NAMED_BOTS.find(([pattern]) => pattern.test(ua));
  return hit ? hit[1] : null;
}

function getHeader(headers, name) {
  if (!headers) return "";
  if (typeof headers.get === "function") {
    return headers.get(name) || "";
  }
  const lower = name.toLowerCase();
  for (const [key, val] of Object.entries(headers)) {
    if (key.toLowerCase() === lower) return String(val || "");
  }
  return "";
}

export function botSignal({ userAgent = "", webdriver = false, headers = null } = {}) {
  const ua = typeof userAgent === "string" ? userAgent.trim() : "";
  if (!ua) {
    return { signal: "empty_agent", reason: "Missing user agent" };
  }

  const named = botFromAgent(ua);
  if (named) {
    return { signal: "agent", reason: `${named} bot` };
  }

  const secChUa = getHeader(headers, "sec-ch-ua");
  if (webdriver === true || /HeadlessChrome/i.test(secChUa)) {
    return { signal: "automation", reason: "Browser driven by software" };
  }

  const purpose = [
    getHeader(headers, "purpose"),
    getHeader(headers, "x-purpose"),
    getHeader(headers, "sec-purpose"),
    getHeader(headers, "x-moz"),
  ]
    .filter(Boolean)
    .join(" ");

  if (purpose && PREVIEW_HEADER_PATTERN.test(purpose)) {
    return { signal: "preview", reason: "Link preview or prefetch" };
  }

  return { signal: null, reason: null };
}

export function isBotRequest(request, body = null) {
  const userAgent = getHeader(request?.headers, "user-agent");
  const webdriver = body?.webdriver === true;
  const result = botSignal({ userAgent, webdriver, headers: request?.headers });
  return Boolean(result.signal);
}
