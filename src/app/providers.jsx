"use client";

import { Suspense } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { ThemeProvider } from "@/components/theme-provider";
import { TerminalProvider } from "@/components/TerminalContext";
import { PostHogProvider } from "@/components/PostHogProvider";
import ImagePreloader from "@/components/ImagePreloader";
import AnalyticsTracker from "@/components/AnalyticsTracker";
import RouteLoadingIndicator from "@/components/RouteLoadingIndicator";

export function Providers({ children }) {
  return (
    <QueryClientProvider client={queryClient}>
      <PostHogProvider>
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem={false}
          storageKey="portfolio-theme"
        >
          <TerminalProvider>
            <ImagePreloader />
            <AnalyticsTracker />
            <Suspense fallback={null}>
              <RouteLoadingIndicator />
            </Suspense>
            {children}
          </TerminalProvider>
        </ThemeProvider>
      </PostHogProvider>
    </QueryClientProvider>
  );
}