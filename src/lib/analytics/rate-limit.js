// Memory-bounded sliding/fixed window rate limiter for analytics ingestion.

export function getClientIp(headers) {
  if (!headers || typeof headers.get !== "function") return null;
  const cfIp = headers.get("cf-connecting-ip")?.trim();
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const realIp = headers.get("x-real-ip")?.trim();
  const raw = cfIp || forwarded || realIp || "";
  const cleaned = raw.replace(/^::ffff:/, "").slice(0, 64);
  return cleaned || null;
}

export function createRateLimiter({
  windowMs = 60_000,
  maxRequests = 60,
  maxKeys = 2000,
  now = () => Date.now(),
} = {}) {
  const buckets = new Map();

  function pruneExpired(currentTime) {
    for (const [key, entry] of buckets) {
      if (currentTime >= entry.resetAt) {
        buckets.delete(key);
      }
    }
  }

  function evictOldestIfFull(currentTime) {
    if (buckets.size < maxKeys) return;
    pruneExpired(currentTime);
    while (buckets.size >= maxKeys) {
      const oldestKey = buckets.keys().next().value;
      if (oldestKey === undefined) break;
      buckets.delete(oldestKey);
    }
  }

  function consume(key) {
    if (!key) {
      return { allowed: true, remaining: maxRequests, retryAfterSeconds: 0 };
    }
    const currentTime = now();
    let entry = buckets.get(key);

    if (entry && currentTime >= entry.resetAt) {
      buckets.delete(key);
      entry = undefined;
    }

    if (!entry) {
      evictOldestIfFull(currentTime);
      entry = { count: 1, resetAt: currentTime + windowMs };
      buckets.set(key, entry);
      return {
        allowed: true,
        remaining: Math.max(0, maxRequests - entry.count),
        retryAfterSeconds: 0,
      };
    }

    // Refresh insertion order for approximate LRU eviction
    buckets.delete(key);
    buckets.set(key, entry);

    if (entry.count >= maxRequests) {
      const retryAfterSeconds = Math.max(1, Math.ceil((entry.resetAt - currentTime) / 1000));
      return { allowed: false, remaining: 0, retryAfterSeconds };
    }

    entry.count += 1;
    return {
      allowed: true,
      remaining: Math.max(0, maxRequests - entry.count),
      retryAfterSeconds: 0,
    };
  }

  function size() {
    return buckets.size;
  }

  function clear() {
    buckets.clear();
  }

  return { consume, size, clear };
}
