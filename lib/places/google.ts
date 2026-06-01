import type { GeneratedActivity, PersistedItinerary } from "@/lib/itinerary/schema";
import {
  GoogleApiDisabledError,
  googleEndpoints,
  googleFieldMasks,
  googleJson,
  googleSku,
  isGooglePoiDiscoveryEnabled,
  isGoogleRichPlaceDetailsEnabled,
} from "@/lib/google/gateway";

export { buildGooglePlacePhotoMediaUrl } from "@/lib/google/gateway";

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

type GooglePlacesContext = {
  source?: string;
  userId?: string | null;
  itineraryId?: string | null;
  dayId?: string | null;
  activityId?: string | null;
  placeId?: string | null;
  queryHash?: string | null;
  requestId?: string | null;
  actorKey?: string | null;
};

export function isInvalidGooglePlaceIdError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return message.toLowerCase().includes("place id") && (message.toLowerCase().includes("no longer valid") || message.toLowerCase().includes("not valid"));
}

function contextWithSource(source: string, context?: GooglePlacesContext) {
  return {
    ...context,
    source: context?.source ?? source,
  };
}

function hashForLog(value: string) {
  let hash = 0;

  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0;
  }

  return hash.toString(16);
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

async function getGooglePlaceById(input: {
  placeId: string;
  languageCode: string;
  fieldMask: string;
  revalidate: number;
  sessionToken?: string;
  source: string;
  sku: string;
  context?: GooglePlacesContext;
}): Promise<GooglePlace | null> {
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

  const payload = await googleJson<GooglePlace>({
    api: "places",
    url: googleEndpoints.placeDetails(trimmedPlaceId, params),
    fieldMask: input.fieldMask,
    sku: input.sku,
    context: contextWithSource(input.source, {
      ...input.context,
      placeId: trimmedPlaceId,
    }),
    revalidate: input.revalidate,
  });

  return payload.id || payload.displayName?.text ? payload : null;
}

async function searchTextGooglePlaces(input: {
  textQuery: string;
  languageCode: string;
  fieldMask: string;
  maxResultCount: number;
  locationBias?: unknown;
  revalidate?: number;
  source?: string;
  sku?: string;
  context?: GooglePlacesContext;
}): Promise<GooglePlace[]> {
  const payload = await googleJson<{ places?: GooglePlace[] }>({
    api: "places",
    url: googleEndpoints.placesTextSearch,
    method: "POST",
    fieldMask: input.fieldMask,
    sku: input.sku ?? googleSku.textSearchPro,
    context: contextWithSource(input.source ?? "places.textSearch", {
      ...input.context,
      queryHash: input.context?.queryHash ?? hashForLog(input.textQuery),
    }),
    body: {
      textQuery: input.textQuery,
      languageCode: input.languageCode,
      maxResultCount: input.maxResultCount,
      locationBias: input.locationBias,
    },
    revalidate: input.revalidate,
  });

  return payload.places ?? [];
}

export async function findGooglePlace(query: string, languageCode = "en", context?: GooglePlacesContext): Promise<GooglePlace | null> {
  const trimmedQuery = query.trim();

  if (!trimmedQuery) {
    return null;
  }

  try {
    const places = await searchTextGooglePlaces({
      textQuery: trimmedQuery,
      languageCode,
      fieldMask: googleFieldMasks.textSearchBasic,
      maxResultCount: 1,
      source: context?.source ?? "places.placeResolution",
      sku: googleSku.textSearchPro,
      context,
    });

    return places[0] ?? null;
  } catch (error) {
    if (error instanceof GoogleApiDisabledError) {
      return null;
    }

    throw error;
  }
}

export async function autocompleteGooglePlaces(
  input: string,
  languageCode = "en",
  sessionToken?: string,
  context?: GooglePlacesContext,
  options?: { includedPrimaryTypes?: string[] },
): Promise<PlaceAutocompleteSuggestion[]> {
  const trimmedInput = input.trim();

  if (trimmedInput.length < 2) {
    return [];
  }

  const body: Record<string, unknown> = {
    input: trimmedInput,
    languageCode,
  };

  if (options?.includedPrimaryTypes) {
    body.includedPrimaryTypes = options.includedPrimaryTypes;
  }

  if (sessionToken) {
    body.sessionToken = sessionToken;
  }

  const payload = await googleJson<{ suggestions?: GoogleAutocompleteSuggestion[] }>({
    api: "places",
    url: googleEndpoints.placesAutocomplete,
    method: "POST",
    fieldMask: googleFieldMasks.placesAutocomplete,
    sku: googleSku.autocompleteNew,
    context: contextWithSource(context?.source ?? "places.autocomplete", {
      ...context,
      queryHash: context?.queryHash ?? hashForLog(trimmedInput),
    }),
    body,
    revalidate: 60,
  });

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

export async function searchGooglePlaces(input: string, scope: string, languageCode = "en", sessionToken?: string, context?: GooglePlacesContext): Promise<PlaceAutocompleteSuggestion[]> {
  const trimmedInput = input.trim();
  const trimmedScope = scope.trim();

  if (trimmedInput.length < 2) {
    return [];
  }

  return autocompleteGooglePlaces(
    [trimmedInput, trimmedScope].filter(Boolean).join(", "),
    languageCode,
    sessionToken,
    contextWithSource("places.activityAutocomplete", context),
  );
}

export async function getGooglePlaceDestination(placeId: string, languageCode = "en", sessionToken?: string, context?: GooglePlacesContext): Promise<GooglePlaceDestination | null> {
  const place = await getGooglePlaceById({
    placeId,
    languageCode,
    fieldMask: googleFieldMasks.destinationDetailsMinimal,
    revalidate: 86_400,
    sessionToken,
    source: "places.destinationDetails",
    sku: googleSku.placeDetailsPro,
    context,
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

export async function getGooglePlaceDetails(placeId: string, languageCode = "en", sessionToken?: string, context?: GooglePlacesContext): Promise<GooglePlaceDetails | null> {
  const place = await getGooglePlaceById({
    placeId,
    languageCode,
    fieldMask: googleFieldMasks.placeDetailsMinimal,
    revalidate: 86_400,
    sessionToken,
    source: "places.placeDetailsMinimal",
    sku: googleSku.placeDetailsPro,
    context,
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
  if (!isGooglePoiDiscoveryEnabled()) {
    return [];
  }

  const radius = Math.min(Math.max(Math.round(input.radiusMeters ?? 1800), 300), 5000);
  const languageCode = input.languageCode ?? "en";
  const locationRestriction = {
    circle: {
      center: { latitude: input.latitude, longitude: input.longitude },
      radius,
    },
  };

  async function searchNearbyNew() {
    const payload = await googleJson<{ places?: GooglePlace[] }>({
      api: "places",
      url: googleEndpoints.placesNearbySearch,
      method: "POST",
      fieldMask: googleFieldMasks.poiSearch,
      sku: googleSku.nearbySearchEnterprise,
      context: {
        source: "places.poiDiscoveryNearby",
        queryHash: hashForLog(`${input.latitude},${input.longitude},${radius}`),
      },
      body: {
        includedTypes: ["tourist_attraction", "museum", "park", "restaurant", "cafe", "church"],
        maxResultCount: 20,
        rankPreference: "POPULARITY",
        languageCode,
        locationRestriction,
      },
      revalidate: 300,
    });

    return (payload.places ?? []).map(normalizeGoogleMapPoi).filter((poi): poi is GoogleMapPoi => Boolean(poi));
  }

  async function searchTextNew(textQuery: string) {
    const places = await searchTextGooglePlaces({
      textQuery,
      maxResultCount: 20,
      languageCode,
      locationBias: locationRestriction,
      fieldMask: googleFieldMasks.poiSearch,
      source: "places.poiDiscoveryTextFallback",
      sku: googleSku.textSearchEnterprise,
      context: {
        queryHash: hashForLog(`${textQuery}:${input.latitude},${input.longitude},${radius}`),
      },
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
  if (!isGoogleRichPlaceDetailsEnabled()) {
    return null;
  }

  let place: GooglePlace | null;

  try {
    place = await getGooglePlaceById({
      placeId,
      languageCode,
      fieldMask: googleFieldMasks.placeDetailsRich,
      revalidate: 3600,
      source: "places.richDetails.poi",
      sku: googleSku.placeDetailsEnterprise,
    });
  } catch (error) {
    if (error instanceof GoogleApiDisabledError || isInvalidGooglePlaceIdError(error)) {
      return null;
    }

    throw error;
  }

  return place ? normalizeGoogleMapPoiDetails(place) : null;
}

export async function getGooglePlacePhotoMetadata(placeId: string): Promise<GooglePlacePhotoMetadata | null> {
  let place: GooglePlace | null;

  try {
    place = await getGooglePlaceById({
      placeId,
      languageCode: "en",
      fieldMask: googleFieldMasks.photoMetadata,
      revalidate: 86_400,
      source: "places.photoMetadata",
      sku: googleSku.placeDetailsEssentialsIdsOnly,
    });
  } catch (error) {
    if (error instanceof GoogleApiDisabledError) {
      return null;
    }

    throw error;
  }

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
