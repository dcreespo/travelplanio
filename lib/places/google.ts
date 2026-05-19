import type { GeneratedActivity, PersistedItinerary } from "@/lib/itinerary/schema";

type GooglePlace = {
  id?: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  location?: { latitude?: number; longitude?: number };
  types?: string[];
  rating?: number;
  userRatingCount?: number;
  regularOpeningHours?: { openNow?: boolean; weekdayDescriptions?: string[] };
  photos?: GooglePlacePhoto[];
};

type GooglePlacePhotoAuthorAttribution = {
  displayName?: string;
  uri?: string;
  photoUri?: string;
};

type GooglePlacePhoto = {
  name?: string;
  widthPx?: number;
  heightPx?: number;
  authorAttributions?: GooglePlacePhotoAuthorAttribution[];
};

type LegacyPhoto = {
  photo_reference?: string;
  width?: number;
  height?: number;
  html_attributions?: string[];
};

export type GooglePlacePhotoMetadata = {
  provider: "google_places";
  providerPhotoName: string;
  providerReference: string;
  width: number | null;
  height: number | null;
  authorAttributions: GooglePlacePhotoAuthorAttribution[];
  attributionText: string | null;
  attributionHtml: string | null;
};

export type PlaceAutocompleteSuggestion = {
  id: string;
  label: string;
  secondaryText: string | null;
};

export type GooglePlaceDestination = {
  placeId: string;
  label: string;
  secondaryText: string | null;
  description: string;
};

export type GooglePlaceDetails = GooglePlaceDestination & {
  latitude: number | null;
  longitude: number | null;
  providerPayload: unknown;
};

type LegacyPlace = {
  place_id?: string;
  name?: string;
  formatted_address?: string;
  vicinity?: string;
  rating?: number;
  user_ratings_total?: number;
  types?: string[];
  photos?: LegacyPhoto[];
  opening_hours?: { open_now?: boolean; weekday_text?: string[] };
  geometry?: { location?: { lat?: number; lng?: number } };
};

type LegacyAutocompletePrediction = {
  place_id?: string;
  description?: string;
  structured_formatting?: {
    main_text?: string;
    secondary_text?: string;
  };
};

type LegacyPlaceDetails = {
  place_id?: string;
  name?: string;
  formatted_address?: string;
  formatted_phone_number?: string;
  website?: string;
  url?: string;
  rating?: number;
  user_ratings_total?: number;
  types?: string[];
  photos?: LegacyPhoto[];
  opening_hours?: { open_now?: boolean; weekday_text?: string[] };
  geometry?: { location?: { lat?: number; lng?: number } };
};

export type GoogleMapPoi = {
  placeId: string;
  name: string;
  address: string | null;
  latitude: number;
  longitude: number;
  types: string[];
  rating: number | null;
  userRatingsTotal: number | null;
  openNow: boolean | null;
};

export type GoogleMapPoiDetails = GoogleMapPoi & {
  phone: string | null;
  website: string | null;
  googleMapsUrl: string | null;
  weekdayText: string[];
  photoReference: string | null;
  photoAttributionHtml: string | null;
};

function normalizePhotoAttribution(attributions: GooglePlacePhotoAuthorAttribution[] | undefined) {
  const normalized = attributions ?? [];
  const attributionText = normalized.map((attribution) => attribution.displayName).filter(Boolean).join(", ") || null;
  const attributionHtml =
    normalized
      .map((attribution) => {
        if (!attribution.displayName) return null;
        return attribution.uri ? `<a href=\"${attribution.uri}\" rel=\"noreferrer\">${attribution.displayName}</a>` : attribution.displayName;
      })
      .filter(Boolean)
      .join(", ") || null;

  return { authorAttributions: normalized, attributionText, attributionHtml };
}

function chooseBestPhoto(photos: GooglePlacePhoto[] | undefined) {
  const usablePhotos = (photos ?? []).filter((photo) => photo.name);

  if (!usablePhotos.length) {
    return null;
  }

  return (
    usablePhotos.find((photo) => typeof photo.widthPx === "number" && typeof photo.heightPx === "number" && photo.widthPx >= photo.heightPx) ??
    usablePhotos[0]
  );
}

async function getErrorDetail(response: Response) {
  const body = await response.text();

  if (!body) {
    return `status ${response.status}`;
  }

  try {
    const parsed = JSON.parse(body) as { error?: { message?: string }; status?: string; error_message?: string };
    return parsed.error?.message ?? parsed.error_message ?? parsed.status ?? `status ${response.status}`;
  } catch {
    return body.slice(0, 240);
  }
}

function normalizeLegacyPoi(place: LegacyPlace): GoogleMapPoi | null {
  const latitude = place.geometry?.location?.lat;
  const longitude = place.geometry?.location?.lng;

  if (!place.place_id || !place.name || typeof latitude !== "number" || typeof longitude !== "number") {
    return null;
  }

  return {
    placeId: place.place_id,
    name: place.name,
    address: place.formatted_address ?? place.vicinity ?? null,
    latitude,
    longitude,
    types: place.types ?? [],
    rating: typeof place.rating === "number" ? place.rating : null,
    userRatingsTotal: typeof place.user_ratings_total === "number" ? place.user_ratings_total : null,
    openNow: typeof place.opening_hours?.open_now === "boolean" ? place.opening_hours.open_now : null,
  };
}

function normalizeGoogleMapPoi(place: GooglePlace): GoogleMapPoi | null {
  const latitude = place.location?.latitude;
  const longitude = place.location?.longitude;

  if (!place.id || !place.displayName?.text || typeof latitude !== "number" || typeof longitude !== "number") {
    return null;
  }

  return {
    placeId: place.id,
    name: place.displayName.text,
    address: place.formattedAddress ?? null,
    latitude,
    longitude,
    types: place.types ?? [],
    rating: typeof place.rating === "number" ? place.rating : null,
    userRatingsTotal: typeof place.userRatingCount === "number" ? place.userRatingCount : null,
    openNow: typeof place.regularOpeningHours?.openNow === "boolean" ? place.regularOpeningHours.openNow : null,
  };
}

function mergePois(groups: GoogleMapPoi[][]) {
  const byPlaceId = new Map<string, GoogleMapPoi>();

  groups.flat().forEach((poi) => {
    if (!byPlaceId.has(poi.placeId)) {
      byPlaceId.set(poi.placeId, poi);
    }
  });

  return [...byPlaceId.values()]
    .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || (b.userRatingsTotal ?? 0) - (a.userRatingsTotal ?? 0))
    .slice(0, 24);
}

async function settlePoiSearch(label: string, search: () => Promise<GoogleMapPoi[]>) {
  try {
    return await search();
  } catch (error) {
    console.warn(`Google Places POI ${label} search failed.`, error);
    return [];
  }
}

function normalizeLegacyPoiDetails(place: LegacyPlaceDetails): GoogleMapPoiDetails | null {
  const latitude = place.geometry?.location?.lat;
  const longitude = place.geometry?.location?.lng;

  if (!place.place_id || !place.name || typeof latitude !== "number" || typeof longitude !== "number") {
    return null;
  }

  const photo = place.photos?.[0];

  return {
    placeId: place.place_id,
    name: place.name,
    address: place.formatted_address ?? null,
    latitude,
    longitude,
    types: place.types ?? [],
    rating: typeof place.rating === "number" ? place.rating : null,
    userRatingsTotal: typeof place.user_ratings_total === "number" ? place.user_ratings_total : null,
    openNow: typeof place.opening_hours?.open_now === "boolean" ? place.opening_hours.open_now : null,
    phone: place.formatted_phone_number ?? null,
    website: place.website ?? null,
    googleMapsUrl: place.url ?? null,
    weekdayText: place.opening_hours?.weekday_text ?? [],
    photoReference: photo?.photo_reference ?? null,
    photoAttributionHtml: photo?.html_attributions?.join(", ") ?? null,
  };
}

async function findPlaceWithNewApi(query: string, languageCode: string, apiKey: string): Promise<GooglePlace | null> {
  const response = await fetch("https://places.googleapis.com/v1/places:searchText", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": apiKey,
      "X-Goog-FieldMask": "places.id,places.displayName,places.formattedAddress,places.location",
    },
    body: JSON.stringify({
      textQuery: query,
      languageCode,
      maxResultCount: 1,
    }),
  });

  if (!response.ok) {
    throw new Error(`Google Places API (New) request failed with status ${response.status}: ${await getErrorDetail(response)}`);
  }

  const payload = (await response.json()) as { places?: GooglePlace[] };
  return payload.places?.[0] ?? null;
}

async function findPlaceWithLegacyApi(query: string, languageCode: string, apiKey: string): Promise<GooglePlace | null> {
  const params = new URLSearchParams({
    query,
    key: apiKey,
    language: languageCode,
  });
  const response = await fetch(`https://maps.googleapis.com/maps/api/place/textsearch/json?${params.toString()}`);

  if (!response.ok) {
    throw new Error(`Google Places legacy request failed with status ${response.status}: ${await getErrorDetail(response)}`);
  }

  const payload = (await response.json()) as { status?: string; error_message?: string; results?: LegacyPlace[] };

  if (payload.status && !["OK", "ZERO_RESULTS"].includes(payload.status)) {
    throw new Error(`Google Places legacy request failed with status ${payload.status}: ${payload.error_message ?? "No error message returned."}`);
  }

  const place = payload.results?.[0];

  if (!place) {
    return null;
  }

  return {
    id: place.place_id,
    displayName: place.name ? { text: place.name } : undefined,
    formattedAddress: place.formatted_address,
    location:
      typeof place.geometry?.location?.lat === "number" && typeof place.geometry.location.lng === "number"
        ? { latitude: place.geometry.location.lat, longitude: place.geometry.location.lng }
        : undefined,
  };
}

export async function findGooglePlace(query: string, languageCode = "en"): Promise<GooglePlace | null> {
  const apiKey = process.env.GOOGLE_PLACES_API_KEY;

  if (!apiKey) {
    throw new Error("Google Places API key is not configured.");
  }

  try {
    return await findPlaceWithLegacyApi(query, languageCode, apiKey);
  } catch (error) {
    const legacyMessage = error instanceof Error ? error.message : "Unknown legacy Places API error.";

    try {
      return await findPlaceWithNewApi(query, languageCode, apiKey);
    } catch (newApiError) {
      const newApiMessage = newApiError instanceof Error ? newApiError.message : "Unknown Places API (New) error.";
      throw new Error(`${legacyMessage} Fallback also failed: ${newApiMessage}`);
    }
  }
}

export async function autocompleteGooglePlaces(input: string, languageCode = "en"): Promise<PlaceAutocompleteSuggestion[]> {
  const trimmedInput = input.trim();

  if (trimmedInput.length < 2) {
    return [];
  }

  const apiKey = process.env.GOOGLE_PLACES_API_KEY;

  if (!apiKey) {
    throw new Error("Google Places API key is not configured.");
  }

  const params = new URLSearchParams({
    input: trimmedInput,
    key: apiKey,
    language: languageCode,
    types: "(cities)",
  });
  const response = await fetch(`https://maps.googleapis.com/maps/api/place/autocomplete/json?${params.toString()}`, {
    next: { revalidate: 60 },
  });

  if (!response.ok) {
    throw new Error(`Google Places autocomplete failed with status ${response.status}: ${await getErrorDetail(response)}`);
  }

  const payload = (await response.json()) as { status?: string; error_message?: string; predictions?: LegacyAutocompletePrediction[] };

  if (payload.status && !["OK", "ZERO_RESULTS"].includes(payload.status)) {
    throw new Error(`Google Places autocomplete failed with status ${payload.status}: ${payload.error_message ?? "No error message returned."}`);
  }

  return (payload.predictions ?? [])
    .slice(0, 5)
    .map((prediction, index) => {
      const label = prediction.structured_formatting?.main_text ?? prediction.description ?? "";

      return {
        id: prediction.place_id ?? `${label}-${index}`,
        label,
        secondaryText: prediction.structured_formatting?.secondary_text ?? null,
      };
    })
    .filter((suggestion) => suggestion.label);
}

export async function searchGooglePlaces(input: string, scope: string, languageCode = "en"): Promise<PlaceAutocompleteSuggestion[]> {
  const trimmedInput = input.trim();
  const trimmedScope = scope.trim();

  if (trimmedInput.length < 2) {
    return [];
  }

  const apiKey = process.env.GOOGLE_PLACES_API_KEY;

  if (!apiKey) {
    throw new Error("Google Places API key is not configured.");
  }

  const response = await fetch("https://places.googleapis.com/v1/places:searchText", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": apiKey,
      "X-Goog-FieldMask": "places.id,places.displayName,places.formattedAddress",
    },
    body: JSON.stringify({
      textQuery: [trimmedInput, trimmedScope].filter(Boolean).join(", "),
      languageCode,
      maxResultCount: 5,
    }),
    next: { revalidate: 60 },
  });

  if (!response.ok) {
    throw new Error(`Google Places text search failed with status ${response.status}: ${await getErrorDetail(response)}`);
  }

  const payload = (await response.json()) as { places?: GooglePlace[] };

  return (payload.places ?? [])
    .filter((place) => place.id && place.displayName?.text)
    .map((place) => ({
      id: place.id as string,
      label: place.displayName?.text ?? "",
      secondaryText: place.formattedAddress ?? null,
    }));
}

export async function getGooglePlaceDestination(placeId: string, languageCode = "en"): Promise<GooglePlaceDestination | null> {
  const trimmedPlaceId = placeId.trim();

  if (!trimmedPlaceId) {
    return null;
  }

  const apiKey = process.env.GOOGLE_PLACES_API_KEY;

  if (!apiKey) {
    throw new Error("Google Places API key is not configured.");
  }

  const params = new URLSearchParams({
    place_id: trimmedPlaceId,
    key: apiKey,
    language: languageCode,
    fields: "place_id,name,formatted_address",
  });
  const response = await fetch(`https://maps.googleapis.com/maps/api/place/details/json?${params.toString()}`, {
    next: { revalidate: 86_400 },
  });

  if (!response.ok) {
    throw new Error(`Google Places details failed with status ${response.status}: ${await getErrorDetail(response)}`);
  }

  const payload = (await response.json()) as { status?: string; error_message?: string; result?: LegacyPlaceDetails };

  if (payload.status && !["OK", "ZERO_RESULTS", "NOT_FOUND"].includes(payload.status)) {
    throw new Error(`Google Places details failed with status ${payload.status}: ${payload.error_message ?? "No error message returned."}`);
  }

  if (!payload.result?.place_id || !payload.result.name) {
    return null;
  }

  return {
    placeId: payload.result.place_id,
    label: payload.result.name,
    secondaryText: payload.result.formatted_address ?? null,
    description: [payload.result.name, payload.result.formatted_address].filter(Boolean).join(", "),
  };
}

export async function getGooglePlaceDetails(placeId: string, languageCode = "en"): Promise<GooglePlaceDetails | null> {
  const trimmedPlaceId = placeId.trim();

  if (!trimmedPlaceId) {
    return null;
  }

  const apiKey = process.env.GOOGLE_PLACES_API_KEY;

  if (!apiKey) {
    throw new Error("Google Places API key is not configured.");
  }

  const params = new URLSearchParams({
    place_id: trimmedPlaceId,
    key: apiKey,
    language: languageCode,
    fields: "place_id,name,formatted_address,geometry,rating,user_ratings_total,types,opening_hours,formatted_phone_number,website,url,photos",
  });
  const response = await fetch(`https://maps.googleapis.com/maps/api/place/details/json?${params.toString()}`, {
    next: { revalidate: 86_400 },
  });

  if (!response.ok) {
    throw new Error(`Google Places details failed with status ${response.status}: ${await getErrorDetail(response)}`);
  }

  const payload = (await response.json()) as { status?: string; error_message?: string; result?: LegacyPlaceDetails };

  if (payload.status && !["OK", "ZERO_RESULTS", "NOT_FOUND"].includes(payload.status)) {
    throw new Error(`Google Places details failed with status ${payload.status}: ${payload.error_message ?? "No error message returned."}`);
  }

  if (!payload.result?.place_id || !payload.result.name) {
    return null;
  }

  return {
    placeId: payload.result.place_id,
    label: payload.result.name,
    secondaryText: payload.result.formatted_address ?? null,
    description: [payload.result.name, payload.result.formatted_address].filter(Boolean).join(", "),
    latitude: payload.result.geometry?.location?.lat ?? null,
    longitude: payload.result.geometry?.location?.lng ?? null,
    providerPayload: payload.result,
  };
}

export async function findNearbyGooglePois(input: { latitude: number; longitude: number; radiusMeters?: number; languageCode?: string }): Promise<GoogleMapPoi[]> {
  const apiKey = process.env.GOOGLE_PLACES_API_KEY;

  if (!apiKey) {
    throw new Error("Google Places API key is not configured.");
  }

  const googleApiKey = apiKey;
  const radius = Math.min(Math.max(Math.round(input.radiusMeters ?? 1800), 300), 5000);
  const languageCode = input.languageCode ?? "en";
  const locationRestriction = {
    circle: {
      center: { latitude: input.latitude, longitude: input.longitude },
      radius,
    },
  };

  async function searchNearbyNew() {
    const response = await fetch("https://places.googleapis.com/v1/places:searchNearby", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": googleApiKey,
        "X-Goog-FieldMask": "places.id,places.displayName,places.formattedAddress,places.location,places.types,places.rating,places.userRatingCount,places.regularOpeningHours",
      },
      body: JSON.stringify({
        includedTypes: ["tourist_attraction", "museum", "park", "restaurant", "cafe", "church"],
        maxResultCount: 20,
        rankPreference: "POPULARITY",
        languageCode,
        locationRestriction,
      }),
      next: { revalidate: 300 },
    });

    if (!response.ok) {
      throw new Error(`Google Places nearby search failed with status ${response.status}: ${await getErrorDetail(response)}`);
    }

    const payload = (await response.json()) as { places?: GooglePlace[] };
    return (payload.places ?? []).map(normalizeGoogleMapPoi).filter((poi): poi is GoogleMapPoi => Boolean(poi));
  }

  async function searchTextNew(textQuery = "top attractions restaurants cafes museums parks landmarks") {
    const response = await fetch("https://places.googleapis.com/v1/places:searchText", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": googleApiKey,
        "X-Goog-FieldMask": "places.id,places.displayName,places.formattedAddress,places.location,places.types,places.rating,places.userRatingCount,places.regularOpeningHours",
      },
      body: JSON.stringify({
        textQuery,
        maxResultCount: 20,
        languageCode,
        locationBias: locationRestriction,
      }),
      next: { revalidate: 300 },
    });

    if (!response.ok) {
      throw new Error(`Google Places POI text search failed with status ${response.status}: ${await getErrorDetail(response)}`);
    }

    const payload = (await response.json()) as { places?: GooglePlace[] };
    return (payload.places ?? []).map(normalizeGoogleMapPoi).filter((poi): poi is GoogleMapPoi => Boolean(poi));
  }

  async function searchNearbyLegacy() {
    const poiTypes = ["tourist_attraction", "museum", "park", "restaurant", "cafe", "church"];
    const results = await Promise.allSettled(
      poiTypes.map(async (type) => {
        const params = new URLSearchParams({
          location: `${input.latitude},${input.longitude}`,
          radius: String(radius),
          type,
          key: googleApiKey,
          language: languageCode,
        });
        const response = await fetch(`https://maps.googleapis.com/maps/api/place/nearbysearch/json?${params.toString()}`, {
          next: { revalidate: 300 },
        });

        if (!response.ok) {
          throw new Error(`Google Places legacy nearby search failed with status ${response.status}: ${await getErrorDetail(response)}`);
        }

        const payload = (await response.json()) as { status?: string; error_message?: string; results?: LegacyPlace[] };

        if (payload.status && !["OK", "ZERO_RESULTS"].includes(payload.status)) {
          throw new Error(`Google Places legacy nearby search failed with status ${payload.status}: ${payload.error_message ?? "No error message returned."}`);
        }

        return (payload.results ?? []).map(normalizeLegacyPoi).filter((poi): poi is GoogleMapPoi => Boolean(poi));
      }),
    );

    return results.flatMap((result) => (result.status === "fulfilled" ? result.value : []));
  }

  const nearbyPois = await settlePoiSearch("nearby", searchNearbyNew);
  const textPois =
    nearbyPois.length >= 8
      ? []
      : await Promise.all([
          settlePoiSearch("attractions text", () => searchTextNew("top tourist attractions")),
          settlePoiSearch("food text", () => searchTextNew("best restaurants cafes")),
          settlePoiSearch("landmarks text", () => searchTextNew("museums parks landmarks")),
        ]).then(mergePois);
  const legacyPois = nearbyPois.length + textPois.length >= 8 ? [] : await settlePoiSearch("legacy nearby", searchNearbyLegacy);
  const pois = mergePois([nearbyPois, textPois, legacyPois]);

  if (!pois.length) {
    console.warn("Google Places POI search returned no results.", {
      latitude: input.latitude,
      longitude: input.longitude,
      radius,
    });
  }

  return pois;
}

export async function getGoogleMapPoiDetails(placeId: string, languageCode = "en"): Promise<GoogleMapPoiDetails | null> {
  const trimmedPlaceId = placeId.trim();

  if (!trimmedPlaceId) {
    return null;
  }

  const apiKey = process.env.GOOGLE_PLACES_API_KEY;

  if (!apiKey) {
    throw new Error("Google Places API key is not configured.");
  }

  const params = new URLSearchParams({
    place_id: trimmedPlaceId,
    key: apiKey,
    language: languageCode,
    fields: "place_id,name,formatted_address,geometry,rating,user_ratings_total,types,opening_hours,formatted_phone_number,website,url,photos",
  });
  const response = await fetch(`https://maps.googleapis.com/maps/api/place/details/json?${params.toString()}`, {
    next: { revalidate: 3600 },
  });

  if (!response.ok) {
    throw new Error(`Google Places POI details failed with status ${response.status}: ${await getErrorDetail(response)}`);
  }

  const payload = (await response.json()) as { status?: string; error_message?: string; result?: LegacyPlaceDetails };

  if (payload.status && !["OK", "ZERO_RESULTS", "NOT_FOUND"].includes(payload.status)) {
    throw new Error(`Google Places POI details failed with status ${payload.status}: ${payload.error_message ?? "No error message returned."}`);
  }

  return payload.result ? normalizeLegacyPoiDetails(payload.result) : null;
}

export function buildLegacyPlacePhotoUrl(photoReference: string, maxWidthPx = 420) {
  const apiKey = process.env.GOOGLE_PLACES_API_KEY;

  if (!apiKey) {
    throw new Error("Google Places API key is not configured.");
  }

  const params = new URLSearchParams({
    photoreference: photoReference,
    maxwidth: String(maxWidthPx),
    key: apiKey,
  });

  return `https://maps.googleapis.com/maps/api/place/photo?${params.toString()}`;
}

export async function getGooglePlacePhotoMetadata(placeId: string): Promise<GooglePlacePhotoMetadata | null> {
  const trimmedPlaceId = placeId.trim();

  if (!trimmedPlaceId) {
    return null;
  }

  const apiKey = process.env.GOOGLE_PLACES_API_KEY;

  if (!apiKey) {
    throw new Error("Google Places API key is not configured.");
  }

  const response = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(trimmedPlaceId)}`, {
    headers: {
      "X-Goog-Api-Key": apiKey,
      "X-Goog-FieldMask": "id,photos",
    },
    next: { revalidate: 86_400 },
  });

  if (!response.ok) {
    throw new Error(`Google Places photo details failed with status ${response.status}: ${await getErrorDetail(response)}`);
  }

  const payload = (await response.json()) as GooglePlace;
  const photo = chooseBestPhoto(payload.photos);

  if (!photo?.name) {
    return null;
  }

  const attribution = normalizePhotoAttribution(photo.authorAttributions);

  return {
    provider: "google_places",
    providerPhotoName: photo.name,
    providerReference: trimmedPlaceId,
    width: photo.widthPx ?? null,
    height: photo.heightPx ?? null,
    ...attribution,
  };
}

export function buildGooglePlacePhotoMediaUrl(photoName: string, maxWidthPx: number) {
  const apiKey = process.env.GOOGLE_PLACES_API_KEY;

  if (!apiKey) {
    throw new Error("Google Places API key is not configured.");
  }

  const params = new URLSearchParams({
    maxWidthPx: String(maxWidthPx),
    skipHttpRedirect: "false",
    key: apiKey,
  });

  return `https://places.googleapis.com/v1/${photoName}/media?${params.toString()}`;
}

function buildPlaceQuery(activity: GeneratedActivity, destination: string) {
  return [activity.place.name, activity.place.address, destination].filter(Boolean).join(", ");
}

export async function enrichItineraryPlaces(itinerary: PersistedItinerary): Promise<PersistedItinerary> {
  let enrichedCount = 0;
  const days = await Promise.all(
    itinerary.days.map(async (day) => ({
      ...day,
      activities: await Promise.all(
        day.activities.map(async (activity) => {
          const place = await findGooglePlace(buildPlaceQuery(activity, itinerary.destination), itinerary.locale);

          if (!place) {
            return activity;
          }

          if (typeof place.location?.latitude === "number" && typeof place.location?.longitude === "number") {
            enrichedCount += 1;
          }

          return {
            ...activity,
            place: {
              ...activity.place,
              name: place.displayName?.text ?? activity.place.name,
              address: place.formattedAddress ?? activity.place.address,
              latitude: place.location?.latitude ?? activity.place.latitude,
              longitude: place.location?.longitude ?? activity.place.longitude,
              googlePlaceId: place.id ?? activity.place.googlePlaceId,
              providerPayload: place,
            },
          };
        }),
      ),
    })),
  );

  if (enrichedCount === 0) {
    throw new Error("Google Places did not return coordinates for the generated itinerary.");
  }

  return { ...itinerary, days };
}
