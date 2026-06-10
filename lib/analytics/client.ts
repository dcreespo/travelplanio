"use client";

import posthog from "posthog-js";

import { analyticsEvents, type AnalyticsEventName, type AnalyticsProperties } from "@/lib/analytics/events";

const utmKeys = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"] as const;

function isAnalyticsConfigured() {
  return Boolean(process.env.NEXT_PUBLIC_POSTHOG_KEY && process.env.NEXT_PUBLIC_POSTHOG_HOST);
}

function isLocalAnalyticsHost(hostname: string) {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1" || hostname.endsWith(".local");
}

function isPreviewAnalyticsHost(hostname: string) {
  const productionHost = getConfiguredProductionHost();
  return hostname.endsWith(".vercel.app") && hostname !== productionHost;
}

function getConfiguredProductionHost() {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (!appUrl) return undefined;

  try {
    return new URL(appUrl).hostname;
  } catch {
    return undefined;
  }
}

export function getAnalyticsEnvironment(): "local" | "preview" | "production" {
  if (typeof window === "undefined") return "production";

  const hostname = window.location.hostname;
  if (isLocalAnalyticsHost(hostname)) return "local";
  if (isPreviewAnalyticsHost(hostname)) return "preview";

  return "production";
}

export function shouldCaptureAnalytics() {
  return isAnalyticsConfigured() && getAnalyticsEnvironment() === "production";
}

function getAcquisitionProperties(): AnalyticsProperties {
  if (typeof window === "undefined") return {};

  const searchParams = new URLSearchParams(window.location.search);
  const properties: AnalyticsProperties = {};

  for (const key of utmKeys) {
    const value = searchParams.get(key);
    if (value) properties[key] = value.slice(0, 160);
  }

  if (document.referrer) {
    try {
      const referrerUrl = new URL(document.referrer);
      properties.referrer_host = referrerUrl.host;
    } catch {
      properties.referrer_host = "unknown";
    }
  }

  return properties;
}

export function trackEvent(event: AnalyticsEventName, properties: AnalyticsProperties = {}) {
  if (!shouldCaptureAnalytics()) return;
  posthog.capture(event, {
    app_environment: getAnalyticsEnvironment(),
    ...getAcquisitionProperties(),
    ...properties,
  });
}

export function trackPageView(url: string, properties: AnalyticsProperties = {}) {
  if (!shouldCaptureAnalytics()) return;
  posthog.capture("$pageview", {
    $current_url: url,
    app_environment: getAnalyticsEnvironment(),
    ...getAcquisitionProperties(),
    ...properties,
  });
}

export function identifyAnalyticsUser(userId: string, properties: AnalyticsProperties = {}) {
  if (!shouldCaptureAnalytics()) return;
  posthog.identify(userId, properties);
}

export function trackRouteViewed(pathname: string) {
  if (pathname === "/") {
    trackEvent(analyticsEvents.landingViewed);
  } else if (pathname === "/new") {
    trackEvent(analyticsEvents.newTripPageViewed, { surface: "public_new" });
  }
}

export { analyticsEvents };
