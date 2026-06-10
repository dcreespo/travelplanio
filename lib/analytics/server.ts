import "server-only";

import { analyticsEvents, type AnalyticsEventName, type AnalyticsProperties } from "@/lib/analytics/events";

function getServerIngestHost() {
  const configuredHost = process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim();

  if (!configuredHost) return null;
  if (configuredHost.startsWith("/")) return "https://eu.i.posthog.com";

  return configuredHost.replace(/\/$/, "");
}

export async function trackServerEvent({
  event,
  userId,
  properties = {},
}: {
  event: AnalyticsEventName;
  userId?: string | null;
  properties?: AnalyticsProperties;
}) {
  const apiKey = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  const host = getServerIngestHost();

  if (!apiKey || !host) return;

  try {
    await fetch(`${host}/capture/`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        api_key: apiKey,
        event,
        distinct_id: userId ?? "server",
        properties: {
          source: "server",
          ...properties,
        },
      }),
      cache: "no-store",
    });
  } catch (error) {
    console.warn("PostHog server event capture failed.", {
      event,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

export { analyticsEvents };
