import { after } from "next/server";
import { prisma } from "@/lib/prisma";
import { isEmailConfigured, sendVisitorAlert } from "@/lib/email";
import { createTrackHandler } from "@/lib/analytics/track-handler";
import { createRateLimiter } from "@/lib/analytics/rate-limit";

const ipRateLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 60, maxKeys: 2000 });
const fpRateLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 40, maxKeys: 2000 });

export const POST = createTrackHandler({
  prisma,
  sendVisitorAlert,
  isEmailConfigured,
  afterFn: after,
  ipRateLimiter,
  fpRateLimiter,
});
