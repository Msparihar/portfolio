"use client";

import { useEffect, useRef, useState } from "react";
import { Bell, X } from "lucide-react";

export const POLL_INTERVAL_MS = 30_000;
export const POLL_URL = "/api/analytics/data?metric=sessions&range=24h&engaged=true&limit=15";
const MAX_VISIBLE = 3;
const SAFE_DEVICES = { desktop: "Desktop", mobile: "Mobile", tablet: "Tablet" };
const EMPTY = { count: 0, items: [] };

export function formatSafeSource(source) {
  if (source && typeof source === "object" && source.key?.startsWith("ref:")) return "Tagged link";
  const raw = typeof source === "string" ? source : source?.label;
  const trimmed = typeof raw === "string" ? raw.trim() : "";
  return !trimmed || trimmed.length > 32 || /(:\/\/|[?#@<>&=\r\n\t]|^\/)/.test(trimmed) ? "Direct" : trimmed;
}

export function formatSafeDevice(device) {
  const raw = typeof device === "string" ? device : device?.type || device?.label;
  return SAFE_DEVICES[typeof raw === "string" ? raw.trim().toLowerCase() : ""] || "Unknown device";
}

export function collectNewEngagedSessions(sessions, seen, initialized) {
  if (!Array.isArray(sessions)) return [];
  const fresh = [];
  for (const s of sessions) {
    if (s?.engagement?.engaged !== true) continue;
    const startedAt = typeof s.startedAt === "string" ? s.startedAt : "";
    const engagedAt = typeof s.engagement?.engagedAt === "string" ? s.engagement.engagedAt : "";
    if (!startedAt && !engagedAt) continue;
    const source = formatSafeSource(s.source), device = formatSafeDevice(s.device);
    const key = `${startedAt}|${engagedAt}|${source}|${device}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (initialized) fresh.push({ key, source, device });
  }
  return fresh;
}

export default function VisitAlert() {
  const [alert, setAlert] = useState(EMPTY);
  const seenRef = useRef(new Set());
  const initializedRef = useRef(false);

  useEffect(() => {
    let active = true, inFlight = false, timerId = null, controller = null;
    const schedule = () => { if (active) { clearTimeout(timerId); timerId = setTimeout(poll, POLL_INTERVAL_MS); } };
    const poll = async () => {
      if (!active || inFlight) return;
      if (document.visibilityState === "hidden") return schedule();
      inFlight = true;
      controller = new AbortController();
      try {
        const res = await fetch(POLL_URL, { cache: "no-store", signal: controller.signal });
        if (res.status === 401 || res.status === 403) { active = false; return; }
        if (!res.ok) return;
        const data = await res.json();
        if (!active || !Array.isArray(data?.sessions)) return;
        const fresh = collectNewEngagedSessions(data.sessions, seenRef.current, initializedRef.current);
        initializedRef.current = true;
        if (fresh.length > 0) setAlert((prev) => ({ count: prev.count + fresh.length, items: [...fresh, ...prev.items].slice(0, MAX_VISIBLE) }));
      } catch { /* ignore transient errors/aborts */ } finally {
        inFlight = false;
        controller = null;
        if (active) schedule();
      }
    };
    const onVisibility = () => { if (document.visibilityState === "visible" && active && !inFlight) { clearTimeout(timerId); poll(); } };
    poll();
    document.addEventListener("visibilitychange", onVisibility);
    return () => { active = false; clearTimeout(timerId); controller?.abort(); document.removeEventListener("visibilitychange", onVisibility); };
  }, []);

  return (
    <div className="fixed bottom-4 left-4 right-4 sm:left-auto z-50 sm:w-80 pointer-events-none" aria-live="polite" aria-atomic="true">
      {alert.count > 0 && (
        <div role="status" className="pointer-events-auto border border-green-500/40 bg-background/95 backdrop-blur-md rounded-lg p-3 shadow-lg font-mono text-xs">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 text-green-500 font-semibold">
              <Bell className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{alert.count === 1 ? "New engaged visit" : `${alert.count} new engaged visits`}</span>
            </div>
            <button type="button" onClick={() => setAlert(EMPTY)} aria-label="Dismiss visit alert" className="p-0.5 rounded text-muted-foreground hover:text-foreground hover:bg-green-500/10 focus:outline-none focus:ring-2 focus:ring-green-500/50">
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
          <ul className="mt-1.5 space-y-1">{alert.items.map((item) => <li key={item.key} className="truncate text-foreground/90">{item.source} · {item.device}</li>)}</ul>
          {alert.count > alert.items.length && <p className="mt-1 text-[11px] text-muted-foreground">+{alert.count - alert.items.length} more</p>}
        </div>
      )}
    </div>
  );
}
