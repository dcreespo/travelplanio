"use client";

import posthog from "posthog-js";
import { PostHogProvider as PHProvider, usePostHog } from "posthog-js/react";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, Suspense } from "react";

import { getAnalyticsEnvironment, identifyAnalyticsUser, shouldCaptureAnalytics, trackPageView, trackRouteViewed } from "@/lib/analytics/client";
import type { AnalyticsProperties } from "@/lib/analytics/events";

let posthogInitialized = false;

function PostHogPageview() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const posthogClient = usePostHog();

  useEffect(() => {
    if (pathname && posthogClient) {
      let url = window.origin + pathname;
      const search = searchParams.toString();
      if (search) url += `?${search}`;
      trackPageView(url);
      trackRouteViewed(pathname);
    }
  }, [pathname, searchParams, posthogClient]);

  return null;
}

export function AnalyticsIdentify({
  userId,
  properties = {},
}: {
  userId?: string | null;
  properties?: AnalyticsProperties;
}) {
  useEffect(() => {
    if (!userId) return;
    identifyAnalyticsUser(userId, {
      is_authenticated: true,
      ...properties,
    });
  }, [userId, properties]);

  return null;
}

export function PostHogProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const posthogKey = process.env.NEXT_PUBLIC_POSTHOG_KEY;
    const posthogHost = process.env.NEXT_PUBLIC_POSTHOG_HOST;

    if (posthogInitialized || !posthogKey || !posthogHost || !shouldCaptureAnalytics()) return;

    posthog.init(posthogKey, {
      api_host: posthogHost,
      ui_host: "https://eu.posthog.com",
      capture_pageview: false,
      capture_pageleave: true,
      loaded: (posthogClient) => {
        posthogClient.register({ app_environment: getAnalyticsEnvironment() });
      },
    });
    posthogInitialized = true;
  }, []);

  return (
    <PHProvider client={posthog}>
      <Suspense fallback={null}>
        <PostHogPageview />
      </Suspense>
      {children}
    </PHProvider>
  );
}
