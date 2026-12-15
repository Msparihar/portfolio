"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import {
  analyticsClient,
  isAdminPath,
  URL_CHANGE_EVENT,
} from "@/lib/analyticsClient";

// Capture initial ref/utm params immediately on client module evaluation
// before any component effect or router update can alter the URL.
if (typeof window !== "undefined" && !isAdminPath(window.location.pathname)) {
  analyticsClient.captureInitialAttribution();
}

export default function AnalyticsTracker() {
  const pathname = usePathname();

  useEffect(() => {
    if (typeof window === "undefined") return;
    const currentPathname = pathname || window.location.pathname || "/";
    if (isAdminPath(currentPathname)) return;

    // Preserve attribution through hydration, then remove only tracking params
    // while keeping app, os, hash, and all other parameters intact.
    analyticsClient.captureInitialAttribution();
    analyticsClient.cleanupTrackingParams();

    const handleRouteSync = () => {
      analyticsClient.syncRoute(window.location.pathname || currentPathname);
    };

    if (analyticsClient.isPageVisible()) {
      analyticsClient.syncRoute(currentPathname);
    }

    const onVisibilityOrPrerender = () => {
      if (analyticsClient.isPageVisible()) {
        handleRouteSync();
      }
    };

    const stopHuman = analyticsClient.watchHuman();
    const stopLinkClicks = analyticsClient.watchLinkClicks();

    window.addEventListener("popstate", handleRouteSync);
    window.addEventListener("hashchange", handleRouteSync);
    window.addEventListener(URL_CHANGE_EVENT, handleRouteSync);
    document.addEventListener("visibilitychange", onVisibilityOrPrerender);
    document.addEventListener("prerenderingchange", onVisibilityOrPrerender);

    return () => {
      stopHuman();
      stopLinkClicks();
      window.removeEventListener("popstate", handleRouteSync);
      window.removeEventListener("hashchange", handleRouteSync);
      window.removeEventListener(URL_CHANGE_EVENT, handleRouteSync);
      document.removeEventListener("visibilitychange", onVisibilityOrPrerender);
      document.removeEventListener("prerenderingchange", onVisibilityOrPrerender);
    };
  }, [pathname]);

  return null;
}
