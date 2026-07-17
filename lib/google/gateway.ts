type GoogleApiKind = "places" | "photo";

type GoogleRequestContext = {
  source: string;
  userId?: string | null;
  itineraryId?: string | null;
  dayId?: string | null;
  activityId?: string | null;
  placeId?: string | null;
  queryHash?: string | null;
  requestId?: string | null;
  actorKey?: string | null;
};

type GoogleJsonRequest = {
  api: GoogleApiKind;
  url: string;
  method?: "GET" | "POST";
  fieldMask?: string;
  sku: string;
  body?: unknown;
  context: GoogleRequestContext;
  revalidate?: number;
};

type GoogleMediaRequest = {
  photoName: string;
  maxWidthPx: number;
  context: GoogleRequestContext;
  revalidate?: number;
};

type RateBucket = {
  resetAt: number;
  count: number;
};

type GoogleApiLogLevel = "off" | "error" | "compact" | "debug";

const minuteMs = 60_000;
const defaultRateLimitPerMinute = 120;
const pendingJsonRequests = new Map<string, Promise<unknown>>();
const rateBuckets = new Map<string, RateBucket>();

export const googleEndpoints = {
  placeDetails(placeId: string, params: URLSearchParams) {
    return `https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}?${params.toString()}`;
  },
  placesAutocomplete: "https://places.googleapis.com/v1/places:autocomplete",
  placesTextSearch: "https://places.googleapis.com/v1/places:searchText",
  placesNearbySearch: "https://places.googleapis.com/v1/places:searchNearby",
} as const;

export const googleFieldMasks = {
  placesAutocomplete: [
    "suggestions.placePrediction.placeId",
    "suggestions.placePrediction.text.text",
    "suggestions.placePrediction.structuredFormat.mainText.text",
    "suggestions.placePrediction.structuredFormat.secondaryText.text",
    "suggestions.placePrediction.types",
  ].join(","),
  textSearchBasic: "places.id,places.displayName,places.formattedAddress,places.location,places.types",
  destinationDetailsMinimal: "id,displayName,formattedAddress,location,viewport,types,addressComponents",
  placeDetailsMinimal: "id,displayName,formattedAddress,location,types",
  placeDetailsRich: [
    "id",
    "displayName",
    "formattedAddress",
    "location",
    "rating",
    "userRatingCount",
    "types",
    "regularOpeningHours",
    "nationalPhoneNumber",
    "websiteUri",
    "googleMapsUri",
    "photos",
  ].join(","),
  poiSearch: [
    "places.id",
    "places.displayName",
    "places.formattedAddress",
    "places.location",
    "places.types",
    "places.rating",
    "places.userRatingCount",
    "places.regularOpeningHours",
  ].join(","),
  photoMetadata: "id,photos",
} as const;

export const googleSku = {
  autocompleteNew: "Places API New Autocomplete",
  textSearchPro: "Places API New Text Search Pro",
  textSearchEnterprise: "Places API New Text Search Enterprise",
  nearbySearchEnterprise: "Places API New Nearby Search Enterprise",
  placeDetailsPro: "Places API New Place Details Pro",
  placeDetailsEnterprise: "Places API New Place Details Enterprise",
  placeDetailsEssentialsIdsOnly: "Places API New Place Details Essentials IDs Only",
  placePhotos: "Places API New Place Photos",
} as const;

export class GoogleApiDisabledError extends Error {
  constructor(public readonly feature: string) {
    super(`${feature} is disabled.`);
  }
}

export class GoogleApiRateLimitError extends Error {
  constructor(public readonly source: string) {
    super(`Google API rate limit exceeded for ${source}.`);
  }
}

function envEnabled(name: string, defaultValue = true) {
  const value = process.env[name];
  if (value === undefined || value === "") {
    return defaultValue;
  }

  return !["0", "false", "off", "no"].includes(value.trim().toLowerCase());
}

export function isGooglePlacesEnabled() {
  return envEnabled("GOOGLE_PLACES_ENABLED", true);
}

export function isGooglePlacePhotosEnabled() {
  return isGooglePlacesEnabled() && envEnabled("GOOGLE_PLACE_PHOTOS_ENABLED", true);
}

export function isGoogleRichPlaceDetailsEnabled() {
  return isGooglePlacesEnabled() && envEnabled("GOOGLE_RICH_PLACE_DETAILS_ENABLED", true);
}

export function isGooglePoiDiscoveryEnabled() {
  return isGooglePlacesEnabled() && envEnabled("GOOGLE_POI_DISCOVERY_ENABLED", true);
}

export function isGoogleMapsBrowserEnabled() {
  return envEnabled("GOOGLE_MAPS_BROWSER_ENABLED", true);
}

function getGooglePlacesApiKey() {
  const apiKey = process.env.GOOGLE_PLACES_API_KEY;

  if (!apiKey) {
    throw new Error("Google Places API key is not configured.");
  }

  return apiKey;
}

function getApiKey(api: GoogleApiKind) {
  void api;
  return getGooglePlacesApiKey();
}

function assertFeatureEnabled(api: GoogleApiKind, source: string) {
  if ((api === "places" || api === "photo") && !isGooglePlacesEnabled()) {
    throw new GoogleApiDisabledError("Google Places");
  }

  if (api === "photo" && !isGooglePlacePhotosEnabled()) {
    throw new GoogleApiDisabledError("Google Place Photos");
  }

  if (source.includes("richDetails") && !isGoogleRichPlaceDetailsEnabled()) {
    throw new GoogleApiDisabledError("Google rich place details");
  }

  if (source.includes("poiDiscovery") && !isGooglePoiDiscoveryEnabled()) {
    throw new GoogleApiDisabledError("Google POI discovery");
  }
}

function getRateLimitPerMinute(source: string) {
  const sourceKey = `GOOGLE_API_RATE_LIMIT_${source.replace(/[^a-zA-Z0-9]/g, "_").toUpperCase()}_PER_MINUTE`;
  const workflowDefault = source.includes("ActivityResolution")
    ? process.env.GOOGLE_API_RATE_LIMIT_ACTIVITY_RESOLUTION_PER_MINUTE ?? "300"
    : process.env.GOOGLE_API_RATE_LIMIT_PER_MINUTE;
  const raw = process.env[sourceKey] ?? workflowDefault;
  const parsed = raw ? Number.parseInt(raw, 10) : NaN;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : defaultRateLimitPerMinute;
}

function assertRateLimit(context: GoogleRequestContext) {
  const actor = context.userId ?? context.actorKey ?? context.itineraryId ?? "anonymous";
  const key = `${context.source}:${actor}`;
  const now = Date.now();
  const bucket = rateBuckets.get(key);
  const limit = getRateLimitPerMinute(context.source);

  if (!bucket || bucket.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + minuteMs });
    return;
  }

  if (bucket.count >= limit) {
    throw new GoogleApiRateLimitError(context.source);
  }

  bucket.count += 1;
}

function buildDedupeKey(input: GoogleJsonRequest) {
  return JSON.stringify({
    method: input.method ?? "GET",
    url: input.url,
    fieldMask: input.fieldMask ?? null,
    body: input.body ?? null,
  });
}

function getGoogleApiLogLevel(): GoogleApiLogLevel {
  const value = process.env.GOOGLE_API_LOG_LEVEL?.trim().toLowerCase();

  if (value === "off" || value === "error" || value === "compact" || value === "debug") {
    return value;
  }

  return "error";
}

function logGoogleCall(input: {
  context: GoogleRequestContext;
  api: GoogleApiKind;
  url: string;
  fieldMask?: string;
  sku: string;
  status: "ok" | "error" | "deduped";
  httpStatus?: number;
  latencyMs?: number;
  resultCount?: number | null;
  error?: unknown;
}) {
  const level = getGoogleApiLogLevel();

  if (level === "off" || (level === "error" && input.status !== "error")) {
    return;
  }

  const url = new URL(input.url);
  const errorMessage = input.error instanceof Error ? input.error.message : input.error ? String(input.error) : undefined;
  const payload = {
    api: input.api,
    endpoint: `${url.origin}${url.pathname}`,
    source: input.context.source,
    fieldMask: input.fieldMask ?? null,
    sku: input.sku,
    status: input.status,
    httpStatus: input.httpStatus ?? null,
    latencyMs: input.latencyMs ?? null,
    resultCount: input.resultCount ?? null,
    userId: input.context.userId ?? null,
    itineraryId: input.context.itineraryId ?? null,
    dayId: input.context.dayId ?? null,
    activityId: input.context.activityId ?? null,
    placeId: input.context.placeId ?? null,
    queryHash: input.context.queryHash ?? null,
    requestId: input.context.requestId ?? null,
    error: errorMessage ?? null,
  };

  if (input.status === "error") {
    console.warn("google_api_request_error", payload);
    return;
  }

  if (level === "compact") {
    console.info(
      `google_api_request ${input.status} ${input.context.source} ${input.sku} ${input.httpStatus ?? "-"} ${input.latencyMs ?? "-"}ms ${payload.endpoint}`,
    );
    return;
  }

  console.info("google_api_request", payload);
}

function getResultCount(payload: unknown) {
  if (payload && typeof payload === "object") {
    const record = payload as { places?: unknown[]; suggestions?: unknown[]; routes?: unknown[] };
    return record.places?.length ?? record.suggestions?.length ?? record.routes?.length ?? null;
  }

  return null;
}

async function executeGoogleJson<T>(input: GoogleJsonRequest): Promise<T> {
  assertFeatureEnabled(input.api, input.context.source);
  assertRateLimit(input.context);

  const startedAt = Date.now();

  try {
    const response = await fetch(input.url, {
      method: input.method ?? "GET",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": getApiKey(input.api),
        ...(input.fieldMask ? { "X-Goog-FieldMask": input.fieldMask } : {}),
      },
      body: input.body === undefined ? undefined : JSON.stringify(input.body),
      next: input.revalidate ? { revalidate: input.revalidate } : undefined,
    });

    const text = await response.text();
    let payload: unknown = null;

    if (text) {
      try {
        payload = JSON.parse(text);
      } catch {
        payload = text;
      }
    }

    if (!response.ok) {
      throw new Error(getGoogleErrorDetail(response.status, payload));
    }

    logGoogleCall({
      ...input,
      status: "ok",
      httpStatus: response.status,
      latencyMs: Date.now() - startedAt,
      resultCount: getResultCount(payload),
    });

    return payload as T;
  } catch (error) {
    logGoogleCall({
      ...input,
      status: "error",
      latencyMs: Date.now() - startedAt,
      error,
    });
    throw error;
  }
}

function getGoogleErrorDetail(status: number, payload: unknown) {
  if (payload && typeof payload === "object") {
    const parsed = payload as { error?: { message?: string }; status?: string };
    return parsed.error?.message ?? parsed.status ?? `status ${status}`;
  }

  if (typeof payload === "string" && payload) {
    return payload.slice(0, 240);
  }

  return `status ${status}`;
}

export async function googleJson<T>(input: GoogleJsonRequest): Promise<T> {
  const dedupeKey = buildDedupeKey(input);
  const pending = pendingJsonRequests.get(dedupeKey);

  if (pending) {
    logGoogleCall({
      ...input,
      status: "deduped",
    });
    return pending as Promise<T>;
  }

  const request = executeGoogleJson<T>(input).finally(() => {
    pendingJsonRequests.delete(dedupeKey);
  });

  pendingJsonRequests.set(dedupeKey, request);
  return request;
}

export function buildGooglePlacePhotoMediaUrl(photoName: string, maxWidthPx: number) {
  assertFeatureEnabled("photo", "photoMedia.url");

  const params = new URLSearchParams({
    maxWidthPx: String(maxWidthPx),
    skipHttpRedirect: "false",
    key: getGooglePlacesApiKey(),
  });

  return `https://places.googleapis.com/v1/${photoName}/media?${params.toString()}`;
}

export async function fetchGooglePlacePhotoMedia(input: GoogleMediaRequest) {
  assertFeatureEnabled("photo", input.context.source);
  assertRateLimit(input.context);

  const url = buildGooglePlacePhotoMediaUrl(input.photoName, input.maxWidthPx);
  const startedAt = Date.now();

  try {
    const response = await fetch(url, {
      next: input.revalidate ? { revalidate: input.revalidate } : undefined,
    });

    logGoogleCall({
      api: "photo",
      url,
      context: input.context,
      sku: googleSku.placePhotos,
      status: response.ok ? "ok" : "error",
      httpStatus: response.status,
      latencyMs: Date.now() - startedAt,
    });

    return response;
  } catch (error) {
    logGoogleCall({
      api: "photo",
      url,
      context: input.context,
      sku: googleSku.placePhotos,
      status: "error",
      latencyMs: Date.now() - startedAt,
      error,
    });
    throw error;
  }
}
