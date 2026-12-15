import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cookies } from "next/headers";
import {
  MAX_EVENT_ROWS,
  MAX_REFERRER_ROWS,
  MAX_SESSION_EVENTS_FETCH,
  MAX_SESSION_PAGEVIEWS_FETCH,
  MAX_SOURCE_GROUPS_FETCH,
  MAX_TRAFFIC_SOURCES,
  MAX_UTM_ROWS,
  aggregateReferrerGroups,
  aggregateTrafficSources,
  clampLimit,
  formatEventDisplayName,
  sanitizePath,
  sanitizeSlug,
  serializeSessionJourney,
} from "@/lib/adminAnalytics";

// Check authentication
async function isAuthenticated() {
  const cookieStore = await cookies();
  const authCookie = cookieStore.get("analytics_auth");
  const expectedPassword = process.env.ANALYTICS_PASSWORD;

  if (!expectedPassword) return false;
  return authCookie?.value === expectedPassword;
}

export async function GET(request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const range = searchParams.get("range") || "7d";
  const metric = searchParams.get("metric") || "overview";

  const startDate = getStartDate(range);

  try {
    switch (metric) {
      case "overview":
        return NextResponse.json(await getOverviewStats(startDate));
      case "pages":
        return NextResponse.json(await getPageStats(startDate));
      case "referrers":
        return NextResponse.json(await getReferrerStats(startDate));
      case "geography":
        return NextResponse.json(await getGeographyStats(startDate));
      case "devices":
        return NextResponse.json(await getDeviceStats(startDate));
      case "events":
        return NextResponse.json(await getEventStats(startDate));
      case "utm":
        return NextResponse.json(await getUtmStats(startDate));
      case "sessions": {
        const limit = clampLimit(searchParams.get("limit"));
        const engagedOnly = searchParams.get("engaged") === "true";
        return NextResponse.json(
          await getRecentSessions(startDate, { limit, engagedOnly })
        );
      }
      default:
        return NextResponse.json({ error: "Invalid metric" }, { status: 400 });
    }
  } catch (error) {
    console.error("Analytics data error:", error);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}

function getStartDate(range) {
  const now = new Date();
  switch (range) {
    case "24h":
      return new Date(now.getTime() - 24 * 60 * 60 * 1000);
    case "7d":
      return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    case "30d":
      return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    case "90d":
      return new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
    default:
      return new Date(0);
  }
}

function mergeSanitizedPaths(rows, limit) {
  const buckets = new Map();
  for (const row of rows) {
    const cleanPath = sanitizePath(row.path);
    const count = row._count?.path || 0;
    const existing = buckets.get(cleanPath);
    if (existing) {
      existing.views += count;
      if (typeof row._avg?.duration === "number") {
        existing.durationWeighted += row._avg.duration * count;
        existing.durationCount += count;
      }
      if (typeof row._avg?.scrollDepth === "number") {
        existing.scrollWeighted += row._avg.scrollDepth * count;
        existing.scrollCount += count;
      }
    } else {
      buckets.set(cleanPath, {
        path: cleanPath,
        views: count,
        durationWeighted:
          typeof row._avg?.duration === "number" ? row._avg.duration * count : 0,
        durationCount: typeof row._avg?.duration === "number" ? count : 0,
        scrollWeighted:
          typeof row._avg?.scrollDepth === "number" ? row._avg.scrollDepth * count : 0,
        scrollCount: typeof row._avg?.scrollDepth === "number" ? count : 0,
      });
    }
  }

  return Array.from(buckets.values())
    .sort((a, b) => b.views - a.views)
    .slice(0, limit);
}

async function getOverviewStats(startDate) {
  const [
    pageViews,
    uniqueVisitors,
    sessions,
    engagedSessions,
    topPages,
    recentPageViews,
  ] = await Promise.all([
    prisma.pageView.count({
      where: { viewedAt: { gte: startDate } },
    }),
    prisma.visitor.count({
      where: { firstSeenAt: { gte: startDate } },
    }),
    prisma.session.count({
      where: { startedAt: { gte: startDate } },
    }),
    prisma.session.count({
      where: {
        startedAt: { gte: startDate },
        events: { some: { name: "engaged" } },
      },
    }),
    prisma.pageView.groupBy({
      by: ["path"],
      where: { viewedAt: { gte: startDate } },
      _count: { path: true },
      orderBy: { _count: { path: "desc" } },
      take: 30,
    }),
    prisma.pageView.findMany({
      where: { viewedAt: { gte: startDate } },
      select: { viewedAt: true },
      orderBy: { viewedAt: "asc" },
    }),
  ]);

  // Group by date for daily chart
  const dailyStats = {};
  recentPageViews.forEach((pv) => {
    const date = pv.viewedAt.toISOString().split("T")[0];
    dailyStats[date] = (dailyStats[date] || 0) + 1;
  });

  const dailyChartData = Object.entries(dailyStats).map(([date, views]) => ({
    date,
    views,
  }));

  const normalizedTopPages = mergeSanitizedPaths(topPages, 10).map((p) => ({
    path: p.path,
    views: p.views,
  }));

  return {
    summary: {
      pageViews,
      uniqueVisitors,
      sessions,
      engagedSessions,
      avgPagesPerSession: sessions > 0 ? (pageViews / sessions).toFixed(1) : 0,
    },
    topPages: normalizedTopPages,
    dailyStats: dailyChartData,
  };
}

async function getPageStats(startDate) {
  const pages = await prisma.pageView.groupBy({
    by: ["path"],
    where: { viewedAt: { gte: startDate } },
    _count: { path: true },
    _avg: { duration: true, scrollDepth: true },
    orderBy: { _count: { path: "desc" } },
    take: 100,
  });

  return {
    pages: mergeSanitizedPaths(pages, 50).map((p) => ({
      path: p.path,
      views: p.views,
      avgDuration:
        p.durationCount > 0 ? Math.round(p.durationWeighted / p.durationCount) : 0,
      avgScrollDepth:
        p.scrollCount > 0 ? Math.round(p.scrollWeighted / p.scrollCount) : 0,
    })),
  };
}

async function getReferrerStats(startDate) {
  const [referrers, directCount] = await Promise.all([
    prisma.session.groupBy({
      by: ["referrer"],
      where: {
        startedAt: { gte: startDate },
        referrer: { not: null },
      },
      _count: { id: true },
      orderBy: { _count: { id: "desc" } },
      take: 1000,
    }),
    prisma.session.count({
      where: {
        startedAt: { gte: startDate },
        referrer: null,
      },
    }),
  ]);

  return {
    referrers: aggregateReferrerGroups(referrers, directCount, MAX_REFERRER_ROWS),
  };
}

async function getGeographyStats(startDate) {
  const countries = await prisma.visitor.groupBy({
    by: ["country"],
    where: {
      firstSeenAt: { gte: startDate },
      country: { not: null },
    },
    _count: { country: true },
    orderBy: { _count: { country: "desc" } },
    take: 20,
  });

  return {
    countries: countries.map((c) => ({
      country: c.country || "Unknown",
      visitors: c._count.country,
    })),
  };
}

async function getDeviceStats(startDate) {
  const [devices, browsers, os] = await Promise.all([
    prisma.visitor.groupBy({
      by: ["device"],
      where: { firstSeenAt: { gte: startDate } },
      _count: { device: true },
    }),
    prisma.visitor.groupBy({
      by: ["browser"],
      where: { firstSeenAt: { gte: startDate } },
      _count: { browser: true },
      orderBy: { _count: { browser: "desc" } },
      take: 10,
    }),
    prisma.visitor.groupBy({
      by: ["os"],
      where: { firstSeenAt: { gte: startDate } },
      _count: { os: true },
      orderBy: { _count: { os: "desc" } },
      take: 10,
    }),
  ]);

  return {
    devices: devices.map((d) => ({
      device: d.device || "Unknown",
      count: d._count.device,
    })),
    browsers: browsers.map((b) => ({
      browser: b.browser || "Unknown",
      count: b._count.browser,
    })),
    operatingSystems: os.map((o) => ({
      os: o.os || "Unknown",
      count: o._count.os,
    })),
  };
}

async function getEventStats(startDate) {
  const events = await prisma.event.groupBy({
    by: ["name"],
    where: { createdAt: { gte: startDate } },
    _count: { name: true },
    orderBy: { _count: { name: "desc" } },
    take: 50,
  });

  const merged = new Map();
  for (const e of events) {
    const safeName = sanitizeSlug(e.name, 48);
    if (!safeName) continue;
    const key = safeName.toLowerCase();
    const existing = merged.get(key);
    if (existing) {
      existing.count += e._count.name;
    } else {
      merged.set(key, {
        name: key,
        label: formatEventDisplayName(key),
        count: e._count.name,
      });
    }
  }

  return {
    events: Array.from(merged.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, MAX_EVENT_ROWS),
  };
}

function aggregateSafeUtmField(rows, fieldKey, maxRows) {
  const buckets = new Map();
  for (const row of rows) {
    const safe = sanitizeSlug(row[fieldKey], 32);
    if (!safe) continue;
    const normalized = safe.toLowerCase();
    const count = row._count?.id || 0;
    if (count <= 0) continue;
    buckets.set(normalized, (buckets.get(normalized) || 0) + count);
  }

  return Array.from(buckets.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, maxRows);
}

async function getUtmStats(startDate) {
  const [sessionSourceGroups, mediums, campaigns, totalSessions] =
    await Promise.all([
      prisma.session.groupBy({
        by: ["utmSource", "referrer"],
        where: { startedAt: { gte: startDate } },
        _count: { id: true },
        orderBy: { _count: { id: "desc" } },
        take: MAX_SOURCE_GROUPS_FETCH,
      }),
      prisma.session.groupBy({
        by: ["utmMedium"],
        where: {
          startedAt: { gte: startDate },
          utmMedium: { not: null },
        },
        _count: { id: true },
        orderBy: { _count: { id: "desc" } },
        take: 50,
      }),
      prisma.session.groupBy({
        by: ["utmCampaign"],
        where: {
          startedAt: { gte: startDate },
          utmCampaign: { not: null },
        },
        _count: { id: true },
        orderBy: { _count: { id: "desc" } },
        take: 50,
      }),
      prisma.session.count({
        where: { startedAt: { gte: startDate } },
      }),
    ]);

  const sources = aggregateTrafficSources(
    sessionSourceGroups,
    totalSessions,
    MAX_TRAFFIC_SOURCES
  );

  return {
    sources,
    mediums: aggregateSafeUtmField(mediums, "utmMedium", MAX_UTM_ROWS).map(
      ([medium, sessions]) => ({ medium, sessions })
    ),
    campaigns: aggregateSafeUtmField(campaigns, "utmCampaign", MAX_UTM_ROWS).map(
      ([campaign, sessions]) => ({ campaign, sessions })
    ),
    totalSessions,
  };
}

async function getRecentSessions(startDate, { limit, engagedOnly }) {
  const baseWhere = { startedAt: { gte: startDate } };
  const listWhere = engagedOnly
    ? { ...baseWhere, events: { some: { name: "engaged" } } }
    : baseWhere;

  const [totalSessions, engagedSessions, rawSessions] = await Promise.all([
    prisma.session.count({ where: baseWhere }),
    prisma.session.count({
      where: {
        ...baseWhere,
        events: { some: { name: "engaged" } },
      },
    }),
    prisma.session.findMany({
      where: listWhere,
      orderBy: { startedAt: "desc" },
      take: limit,
      select: {
        startedAt: true,
        endedAt: true,
        referrer: true,
        utmSource: true,
        entryPage: true,
        visitor: {
          select: {
            device: true,
            browser: true,
            os: true,
            country: true,
          },
        },
        pageViews: {
          orderBy: { viewedAt: "asc" },
          take: MAX_SESSION_PAGEVIEWS_FETCH,
          select: {
            path: true,
            viewedAt: true,
            duration: true,
          },
        },
        events: {
          orderBy: { createdAt: "asc" },
          take: MAX_SESSION_EVENTS_FETCH,
          select: {
            name: true,
            properties: true,
            createdAt: true,
          },
        },
      },
    }),
  ]);

  const sessions = rawSessions.map((session, idx) =>
    serializeSessionJourney(session, idx)
  );

  return {
    sessions,
    summary: {
      totalSessions,
      engagedSessions,
      shown: sessions.length,
      limit,
      engagedOnly,
    },
  };
}
