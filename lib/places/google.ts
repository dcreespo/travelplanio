import type { GeneratedActivity, PersistedItinerary } from "@/lib/itinerary/schema";

type GooglePlaceText = {
  text?: string;
  languageCode?: string;
};

type GooglePlace = {
  id?: string;
  name?: string;
  displayName?: GooglePlaceText;
  formattedAddress?: string;
  location?: { latitude?: number; longitude?: number };
  types?: string[];
  rating?: number;
  userRatingCount?: number;
  regularOpeningHours?: { openNow?: boolean; weekdayDescriptions?: string[] };
  nationalPhoneNumber?: string;
  websiteUri?: string;
  googleMapsUri?: string;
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

type GoogleAutocompleteSuggestion = {
  placePrediction?: {
    placeId?: string;
    text?: GooglePlaceText;
    structuredFormat?: {
      mainText?: GooglePlaceText;
      secondaryText?: GooglePlaceText;
    };
  };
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

const placesAutocompleteFieldMask = [
  "suggestions.placePrediction.placeId",
  "suggestions.placePrediction.text.text",
  "suggestions.placePrediction.structuredFormat.mainText.text",
  "suggestions.placePrediction.structuredFormat.secondaryText.text",
].join(",");

const textSearchBasicFieldMask = "places.id,places.displayName,places.formattedAddress,places.location";
const activitySearchFieldMask = "places.id,places.displayName,places.formattedAddress";
const destinationDetailsFieldMask = "id,displayName,formattedAddress";
const richPlaceDetailsFieldMask = [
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
].join(",");
const poiSearchFieldMask = [
  "places.id",
  "places.displayName",
  "places.formattedAddress",
  "places.location",
  "places.types",
  "places.rating",
  "places.userRatingCount",
  "places.regularOpeningHours",
].join(",");
const photoMetadataFieldMask = "id,photos";

function getPlacesApiKey() {
  const apiKey = process.env.GOOGLE_PLACES_API_KEY;

  if (!apiKey) {
    throw new Error("Google Places API key is not configured.");
  }

  return apiKey;
}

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
    const parsed = JSON.parse(body) as { error?: { message?: string }; status?: string };
    return parsed.error?.message ?? parsed.status ?? `status ${response.status}`;
  } catch {
    return body.slice(0, 240);
  }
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

function normalizeGoogleMapPoiDetails(place: GooglePlace): GoogleMapPoiDetails | null {
  const poi = normalizeGoogleMapPoi(place);

  if (!poi) {
    return null;
  }

  const photo = chooseBestPhoto(place.photos);
  const attribution = normalizePhotoAttribution(photo?.authorAttributions);

  return {
    ...poi,
    phone: place.nationalPhoneNumber ?? null,
    website: place.websiteUri ?? null,
    googleMapsUrl: place.googleMapsUri ?? null,
    weekdayText: place.regularOpeningHours?.weekdayDescriptions ?? [],
    photoReference: photo?.name ?? null,
    photoAttributionHtml: attribution.attributionHtml,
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
    console.warn(`Google Places API (New) POI ${label} search failed.`, error);
    return [];
  }
}

async function getGooglePlaceById(input: { placeId: string; languageCode: string; fieldMask: string; revalidate: number; sessionToken?: string }): Promise<GooglePlace | null> {
  const trimmedPlaceId = input.placeId.trim();

  if (!trimmedPlaceId) {
    return null;
  }

  const params = new URLSearchParams({
    languageCode: input.languageCode,
  });

  if (input.sessionToken) {
    params.set("sessionToken", input.sessionToken);
  }

  const response = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(trimmedPlaceId)}?${params.toString()}`, {
    headers: {
      "X-Goog-Api-Key": getPlacesApiKey(),
      "X-Goog-FieldMask": input.fieldMask,
    },
    next: { revalidate: input.revalidate },
  });

  if (!response.ok) {
    throw new Error(`Google Places API (New) details failed with status ${response.status}: ${await getErrorDetail(response)}`);
  }

  const payload = (await response.json()) as GooglePlace;
  return payload.id || payload.displayName?.text ? payload : null;
}

async function searchTextGooglePlaces(input: {
  textQuery: string;
  languageCode: string;
  fieldMask: string;
  maxResultCount: number;
  locationBias?: unknown;
  revalidate?: number;
}): Promise<GooglePlace[]> {
  const response = await fetch("https://places.googleapis.com/v1/places:searchText", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": getPlacesApiKey(),
      "X-Goog-FieldMask": input.fieldMask,
    },
    body: JSON.stringify({
      textQuery: input.textQuery,
      languageCode: input.languageCode,
      maxResultCount: input.maxResultCount,
      locationBias: input.locationBias,
    }),
    next: input.revalidate ? { revalidate: input.revalidate } : undefined,
  });

  if (!response.ok) {
    throw new Error(`Google Places API (New) text search failed with status ${response.status}: ${await getErrorDetail(response)}`);
  }

  const payload = (await response.json()) as { places?: GooglePlace[] };
  return payload.places ?? [];
}

export async function findGooglePlace(query: string, languageCode = "en"): Promise<GooglePlace | null> {
  const trimmedQuery = query.trim();

  if (!trimmedQuery) {
    return null;
  }

  const places = await searchTextGooglePlaces({
    textQuery: trimmedQuery,
    languageCode,
    fieldMask: textSearchBasicFieldMask,
    maxResultCount: 1,
  });

  return places[0] ?? null;
}

export async function autocompleteGooglePlaces(input: string, languageCode = "en", sessionToken?: string): Promise<PlaceAutocompleteSuggestion[]> {
  const trimmedInput = input.trim();

  if (trimmedInput.length < 2) {
    return [];
  }

  const body: Record<string, unknown> = {
    input: trimmedInput,
    languageCode,
    includedPrimaryTypes: ["(cities)"],
  };

  if (sessionToken) {
    body.sessionToken = sessionToken;
  }

  const response = await fetch("https://places.googleapis.com/v1/places:autocomplete", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": getPlacesApiKey(),
      "X-Goog-FieldMask": placesAutocompleteFieldMask,
    },
    body: JSON.stringify(body),
    next: { revalidate: 60 },
  });

  if (!response.ok) {
    throw new Error(`Google Places API (New) autocomplete failed with status ${response.status}: ${await getErrorDetail(response)}`);
  }

  const payload = (await response.json()) as { suggestions?: GoogleAutocompleteSuggestion[] };

  return (payload.suggestions ?? [])
    .slice(0, 5)
    .map((suggestion) => {
      const prediction = suggestion.placePrediction;
      const label = prediction?.structuredFormat?.mainText?.text ?? prediction?.text?.text ?? "";

      return {
        id: prediction?.placeId ?? "",
        label,
        secondaryText: prediction?.structuredFormat?.secondaryText?.text ?? null,
      };
    })
    .filter((suggestion) => suggestion.id && suggestion.label);
}

export async function searchGooglePlaces(input: string, scope: string, languageCode = "en"): Promise<PlaceAutocompleteSuggestion[]> {
  const trimmedInput = input.trim();
  const trimmedScope = scope.trim();

  if (trimmedInput.length < 2) {
    return [];
  }

  const places = await searchTextGooglePlaces({
    textQuery: [trimmedInput, trimmedScope].filter(Boolean).join(", "),
    languageCode,
    fieldMask: activitySearchFieldMask,
    maxResultCount: 5,
    revalidate: 60,
  });

  return places
    .filter((place) => place.id && place.displayName?.text)
    .map((place) => ({
      id: place.id as string,
      label: place.displayName?.text ?? "",
      secondaryText: place.formattedAddress ?? null,
    }));
}

export async function getGooglePlaceDestination(placeId: string, languageCode = "en", sessionToken?: string): Promise<GooglePlaceDestination | null> {
  const place = await getGooglePlaceById({
    placeId,
    languageCode,
    fieldMask: destinationDetailsFieldMask,
    revalidate: 86_400,
    sessionToken,
  });

  if (!place?.id || !place.displayName?.text) {
    return null;
  }

  return {
    placeId: place.id,
    label: place.displayName.text,
    secondaryText: place.formattedAddress ?? null,
    description: [place.displayName.text, place.formattedAddress].filter(Boolean).join(", "),
  };
}

export async function getGooglePlaceDetails(placeId: string, languageCode = "en"): Promise<GooglePlaceDetails | null> {
  const place = await getGooglePlaceById({
    placeId,
    languageCode,
    fieldMask: richPlaceDetailsFieldMask,
    revalidate: 86_400,
  });

  if (!place?.id || !place.displayName?.text) {
    return null;
  }

  return {
    placeId: place.id,
    label: place.displayName.text,
    secondaryText: place.formattedAddress ?? null,
    description: [place.displayName.text, place.formattedAddress].filter(Boolean).join(", "),
    latitude: place.location?.latitude ?? null,
    longitude: place.location?.longitude ?? null,
    providerPayload: place,
  };
}

export async function findNearbyGooglePois(input: { latitude: number; longitude: number; radiusMeters?: number; languageCode?: string }): Promise<GoogleMapPoi[]> {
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
        "X-Goog-Api-Key": getPlacesApiKey(),
        "X-Goog-FieldMask": poiSearchFieldMask,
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
      throw new Error(`Google Places API (New) nearby search failed with status ${response.status}: ${await getErrorDetail(response)}`);
    }

    const payload = (await response.json()) as { places?: GooglePlace[] };
    return (payload.places ?? []).map(normalizeGoogleMapPoi).filter((poi): poi is GoogleMapPoi => Boolean(poi));
  }

  async function searchTextNew(textQuery: string) {
    const places = await searchTextGooglePlaces({
      textQuery,
      maxResultCount: 20,
      languageCode,
      locationBias: locationRestriction,
      fieldMask: poiSearchFieldMask,
      revalidate: 300,
    });

    return places.map(normalizeGoogleMapPoi).filter((poi): poi is GoogleMapPoi => Boolean(poi));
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
  const pois = mergePois([nearbyPois, textPois]);

  if (!pois.length) {
    console.warn("Google Places API (New) POI search returned no results.", {
      latitude: input.latitude,
      longitude: input.longitude,
      radius,
    });
  }

  return pois;
}

export async function getGoogleMapPoiDetails(placeId: string, languageCode = "en"): Promise<GoogleMapPoiDetails | null> {
  const place = await getGooglePlaceById({
    placeId,
    languageCode,
    fieldMask: richPlaceDetailsFieldMask,
    revalidate: 3600,
  });

  return place ? normalizeGoogleMapPoiDetails(place) : null;
}

export async function getGooglePlacePhotoMetadata(placeId: string): Promise<GooglePlacePhotoMetadata | null> {
  const place = await getGooglePlaceById({
    placeId,
    languageCode: "en",
    fieldMask: photoMetadataFieldMask,
    revalidate: 86_400,
  });
  const photo = chooseBestPhoto(place?.photos);

  if (!photo?.name) {
    return null;
  }

  const attribution = normalizePhotoAttribution(photo.authorAttributions);

  return {
    provider: "google_places",
    providerPhotoName: photo.name,
    providerReference: placeId.trim(),
    width: photo.widthPx ?? null,
    height: photo.heightPx ?? null,
    ...attribution,
  };
}

export function buildGooglePlacePhotoMediaUrl(photoName: string, maxWidthPx: number) {
  const params = new URLSearchParams({
    maxWidthPx: String(maxWidthPx),
    skipHttpRedirect: "false",
    key: getPlacesApiKey(),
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
    throw new Error("Google Places API (New) did not return coordinates for the generated itinerary.");
  }

  return { ...itinerary, days };
}
