import { hasGeneratedLogisticsContent, persistedItinerarySchema, type NormalizedGeneratedItinerary, type PersistedItinerary } from "@/lib/itinerary/schema";
import {
  GoogleApiDisabledError,
  googleEndpoints,
  googleFieldMasks,
  googleJson,
  googleSku,
  isGooglePoiDiscoveryEnabled,
  isGoogleRichPlaceDetailsEnabled,
} from "@/lib/google/gateway";
import { classifyGeographicScope, type GeographicScopeKind } from "@/lib/itinerary/geography";

export { buildGooglePlacePhotoMediaUrl } from "@/lib/google/gateway";

type GooglePlaceText = {
  text?: string;
  languageCode?: string;
};

export type GooglePlace = {
  id?: string;
  name?: string;
  displayName?: GooglePlaceText;
  formattedAddress?: string;
  location?: { latitude?: number; longitude?: number };
  viewport?: GooglePlaceViewport;
  types?: string[];
  addressComponents?: GoogleAddressComponent[];
  rating?: number;
  userRatingCount?: number;
  regularOpeningHours?: { openNow?: boolean; weekdayDescriptions?: string[] };
  nationalPhoneNumber?: string;
  websiteUri?: string;
  googleMapsUri?: string;
  photos?: GooglePlacePhoto[];
};

export type GoogleAddressComponent = {
  longText?: string;
  shortText?: string;
  types?: string[];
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

export type GooglePlaceViewport = {
  low?: { latitude?: number; longitude?: number };
  high?: { latitude?: number; longitude?: number };
};

type ResolvedGooglePlaceViewport = {
  low: { latitude: number; longitude: number };
  high: { latitude: number; longitude: number };
};

type GoogleAutocompleteSuggestion = {
  placePrediction?: {
    placeId?: string;
    text?: GooglePlaceText;
    structuredFormat?: {
      mainText?: GooglePlaceText;
      secondaryText?: GooglePlaceText;
    };
    types?: string[];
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
  types: string[];
  geographicKind: Exclude<GeographicScopeKind, "unknown"> | null;
};

export type GooglePlaceDestination = {
  placeId: string;
  label: string;
  secondaryText: string | null;
  description: string;
  latitude: number | null;
  longitude: number | null;
  viewport: GooglePlaceViewport | null;
  types: string[];
  addressComponents?: GoogleAddressComponent[];
};

export type GooglePlaceDetails = GooglePlaceDestination & {
  providerPayload: unknown;
};

function addressComponent(place: { addressComponents?: GoogleAddressComponent[] }, type: string) {
  return place.addressComponents?.find((component) => component.types?.includes(type)) ?? null;
}

export function isGoogleCityWithinDestinationScope(city: GooglePlaceDestination, parent: GooglePlaceDestination, parentKind: "region" | "country") {
  if (!isGooglePlaceCityDestination(city)) return false;

  const parentCountry = addressComponent(parent, "country")?.shortText?.toUpperCase();
  const cityCountry = addressComponent(city, "country")?.shortText?.toUpperCase();
  if (parentCountry && cityCountry && parentCountry !== cityCountry) return false;

  if (parentKind === "country") {
    return Boolean(parentCountry && cityCountry && parentCountry === cityCountry);
  }

  const regionTypes = ["administrative_area_level_1", "administrative_area_level_2"];
  const matchingAdministrativeComponent = regionTypes.some((type) => {
    const parentComponent = addressComponent(parent, type);
    const cityComponent = addressComponent(city, type);
    if (!parentComponent || !cityComponent) return false;
    const parentValue = (parentComponent.shortText ?? parentComponent.longText ?? "").toLowerCase();
    const cityValue = (cityComponent.shortText ?? cityComponent.longText ?? "").toLowerCase();
    return Boolean(parentValue && parentValue === cityValue);
  });

  if (matchingAdministrativeComponent) return true;
  if (!isValidViewport(parent.viewport) || typeof city.latitude !== "number" || typeof city.longitude !== "number") return false;
  return isWithinBufferedViewport({ latitude: city.latitude, longitude: city.longitude }, parent.viewport, 8);
}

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

const disallowedGeneratedPlaceTypes = new Set([
  "airport",
  "lodging",
  "hotel",
  "intersection",
  "route",
  "street_address",
  "premise",
  "subpremise",
  "transit_station",
  "train_station",
  "subway_station",
  "bus_station",
  "taxi_stand",
  "parking",
  "country",
  "locality",
  "political",
  "neighborhood",
  "administrative_area_level_1",
  "administrative_area_level_2",
  "administrative_area_level_3",
]);

function normalizeForMatch(value: string | null | undefined) {
  return (value ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function placeNameSimilarity(expectedName: string | null | undefined, resolvedName: string | null | undefined) {
  const expected = normalizeForMatch(expectedName);
  const resolved = normalizeForMatch(resolvedName);
  if (!expected || !resolved) return 0.5;
  if (expected === resolved || expected.includes(resolved) || resolved.includes(expected)) return 1;

  const expectedTokens = new Set(expected.split(" ").filter((token) => token.length > 2));
  const resolvedTokens = new Set(resolved.split(" ").filter((token) => token.length > 2));
  if (!expectedTokens.size || !resolvedTokens.size) return 0;

  let overlap = 0;
  expectedTokens.forEach((token) => {
    if (resolvedTokens.has(token)) overlap += 1;
  });

  return overlap / Math.max(expectedTokens.size, resolvedTokens.size);
}

export function getGooglePlacePrimaryType(place: { types?: string[] } | null | undefined) {
  return place?.types?.find((type) => !["point_of_interest", "establishment"].includes(type)) ?? null;
}

export function formatGooglePlaceType(value: string | null | undefined) {
  return value ? value.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase()) : null;
}

function isDisallowedGeneratedPlace(place: GooglePlace | null | undefined) {
  return (place?.types ?? []).some((type) => disallowedGeneratedPlaceTypes.has(type));
}

function distanceKm(from: { latitude: number; longitude: number }, to: { latitude: number; longitude: number }) {
  const earthRadiusKm = 6371;
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
  const fromLat = toRadians(from.latitude);
  const toLat = toRadians(to.latitude);
  const deltaLat = toRadians(to.latitude - from.latitude);
  const deltaLng = toRadians(to.longitude - from.longitude);
  const haversine = Math.sin(deltaLat / 2) ** 2 + Math.cos(fromLat) * Math.cos(toLat) * Math.sin(deltaLng / 2) ** 2;
  return 2 * earthRadiusKm * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
}

function destinationFallbackRadiusKm(dayCount: number) {
  if (dayCount <= 1) {
    return 18;
  }

  if (dayCount <= 3) {
    return 30;
  }

  return 35;
}

function destinationViewportBufferKm(dayCount: number) {
  if (dayCount <= 1) {
    return 4;
  }

  if (dayCount <= 3) {
    return 6;
  }

  return 8;
}

function isValidViewport(viewport: GooglePlaceViewport | null | undefined): viewport is ResolvedGooglePlaceViewport {
  return (
    typeof viewport?.low?.latitude === "number" &&
    typeof viewport.low.longitude === "number" &&
    typeof viewport.high?.latitude === "number" &&
    typeof viewport.high.longitude === "number"
  );
}

function isWithinBufferedViewport(
  point: { latitude: number; longitude: number },
  viewport: ResolvedGooglePlaceViewport,
  bufferKm: number,
) {
  const lowLatitude = Math.min(viewport.low.latitude, viewport.high.latitude);
  const highLatitude = Math.max(viewport.low.latitude, viewport.high.latitude);
  const lowLongitude = Math.min(viewport.low.longitude, viewport.high.longitude);
  const highLongitude = Math.max(viewport.low.longitude, viewport.high.longitude);
  const centerLatitude = (lowLatitude + highLatitude) / 2;
  const latitudeBuffer = bufferKm / 111;
  const longitudeBuffer = bufferKm / Math.max(Math.cos((centerLatitude * Math.PI) / 180) * 111, 1);

  return (
    point.latitude >= lowLatitude - latitudeBuffer &&
    point.latitude <= highLatitude + latitudeBuffer &&
    point.longitude >= lowLongitude - longitudeBuffer &&
    point.longitude <= highLongitude + longitudeBuffer
  );
}

type DestinationScope = {
  center: { latitude: number; longitude: number };
  viewport: GooglePlaceViewport | null;
  fallbackRadiusKm: number;
  viewportBufferKm: number;
};

export type GooglePlaceDestinationScope = DestinationScope;

export function createGooglePlaceDestinationScope(input: {
  latitude: number | null;
  longitude: number | null;
  viewport?: GooglePlaceViewport | null;
  dayCount: number;
}): DestinationScope {
  if (typeof input.latitude !== "number" || typeof input.longitude !== "number") {
    throw new Error("Selected itinerary destination did not include Google Place coordinates.");
  }

  return {
    center: {
      latitude: input.latitude,
      longitude: input.longitude,
    },
    viewport: input.viewport ?? null,
    fallbackRadiusKm: destinationFallbackRadiusKm(input.dayCount),
    viewportBufferKm: destinationViewportBufferKm(input.dayCount),
  };
}

function buildDestinationLocationBias(scope: DestinationScope) {
  return {
    circle: {
      center: scope.center,
      radius: Math.min(Math.max(Math.round(scope.fallbackRadiusKm * 1000), 1000), 50_000),
    },
  };
}

function isPlaceInDestinationScope(place: GooglePlaceDetails, scope: DestinationScope) {
  if (typeof place.latitude !== "number" || typeof place.longitude !== "number") {
    return false;
  }

  const point = { latitude: place.latitude, longitude: place.longitude };
  if (distanceKm(point, scope.center) > scope.fallbackRadiusKm) {
    return false;
  }

  if (isValidViewport(scope.viewport)) {
    return isWithinBufferedViewport(point, scope.viewport, scope.viewportBufferKm);
  }

  return true;
}

function scoreGeneratedPlaceCandidate(place: GooglePlace, expectedName: string | null | undefined) {
  const latitude = place.location?.latitude;
  const longitude = place.location?.longitude;
  if (!place.id || !place.displayName?.text || typeof latitude !== "number" || typeof longitude !== "number") {
    return -1;
  }

  if (isDisallowedGeneratedPlace(place)) {
    return -1;
  }

  const similarity = placeNameSimilarity(expectedName, place.displayName.text);
  if (expectedName && similarity < 0.22) {
    return -1;
  }

  const primaryType = getGooglePlacePrimaryType(place);
  const typeScore = primaryType ? 0.35 : 0.1;
  return similarity + typeScore;
}

function normalizeGooglePlaceDetails(place: GooglePlace): GooglePlaceDetails | null {
  if (!place.id || !place.displayName?.text) {
    return null;
  }

  return {
    placeId: place.id,
    label: place.displayName.text,
    secondaryText: place.formattedAddress ?? null,
    description: [place.displayName.text, place.formattedAddress].filter(Boolean).join(", "),
    types: place.types ?? [],
    latitude: place.location?.latitude ?? null,
    longitude: place.location?.longitude ?? null,
    viewport: place.viewport ?? null,
    addressComponents: place.addressComponents ?? [],
    providerPayload: place,
  };
}

export function isGooglePlaceCityDestination(place: { types?: string[] } | null | undefined) {
  return classifyGeographicScope(place?.types) === "city";
}

export function isGooglePlaceInDestinationScope(place: GooglePlaceDetails, scope: GooglePlaceDestinationScope) {
  return isPlaceInDestinationScope(place, scope);
}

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

export async function findGooglePlaces(
  query: string,
  languageCode = "en",
  context?: GooglePlacesContext,
  maxResultCount = 5,
  options?: { locationBias?: unknown },
): Promise<GooglePlace[]> {
  const trimmedQuery = query.trim();

  if (!trimmedQuery) {
    return [];
  }

  try {
    return await searchTextGooglePlaces({
      textQuery: trimmedQuery,
      languageCode,
      fieldMask: googleFieldMasks.textSearchBasic,
      maxResultCount,
      locationBias: options?.locationBias,
      source: context?.source ?? "places.placeResolutionCandidates",
      sku: googleSku.textSearchPro,
      context,
    });
  } catch (error) {
    if (error instanceof GoogleApiDisabledError) {
      return [];
    }

    throw error;
  }
}

function compactUniqueStrings(values: Array<string | null | undefined>) {
  const seen = new Set<string>();
  const result: string[] = [];

  values.forEach((value) => {
    const trimmed = value?.trim();
    if (!trimmed) {
      return;
    }

    const key = normalizeForMatch(trimmed);
    if (!key || seen.has(key)) {
      return;
    }

    seen.add(key);
    result.push(trimmed);
  });

  return result;
}

function bestGeneratedPlaceCandidate(places: GooglePlace[], expectedName: string | null | undefined) {
  return places
    .map((place) => ({ place, score: scoreGeneratedPlaceCandidate(place, expectedName) }))
    .filter((candidate) => candidate.score >= 0)
    .sort((a, b) => b.score - a.score)[0]?.place ?? null;
}

export async function findItineraryGooglePlace(input: {
  query: string;
  alternateQueries?: string[];
  expectedName?: string | null;
  languageCode?: string;
  context?: GooglePlacesContext;
}): Promise<GooglePlaceDetails | null> {
  const queries = compactUniqueStrings([input.query, ...(input.alternateQueries ?? [])]);
  const languageCode = input.languageCode ?? "en";
  const searches: Array<{ query: string; places: GooglePlace[] }> = [];

  for (const query of queries) {
    const places = await findGooglePlaces(query, languageCode, input.context, 5);
    searches.push({ query, places });

    const best = bestGeneratedPlaceCandidate(places, input.expectedName);
    if (best) {
      return normalizeGooglePlaceDetails(best);
    }
  }

  for (const search of searches) {
    const best = bestGeneratedPlaceCandidate(search.places, null);
    if (best) {
      return normalizeGooglePlaceDetails(best);
    }
  }

  return null;
}

export function isUsableGeneratedPlaceDetails(place: GooglePlaceDetails | null, expectedName?: string | null) {
  if (!place) return false;
  const payload = place.providerPayload as GooglePlace | null;
  return scoreGeneratedPlaceCandidate(
    {
      id: place.placeId,
      displayName: { text: place.label },
      formattedAddress: place.secondaryText ?? undefined,
      location: typeof place.latitude === "number" && typeof place.longitude === "number" ? { latitude: place.latitude, longitude: place.longitude } : undefined,
      types: payload?.types,
      rating: payload?.rating,
    },
    expectedName,
  ) >= 0;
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
        types: prediction?.types ?? [],
        geographicKind: classifyGeographicScope(prediction?.types),
      };
    })
    .filter((suggestion) => suggestion.id && suggestion.label);
}

export async function autocompleteGoogleDestinations(
  input: string,
  languageCode = "en",
  sessionToken?: string,
  context?: GooglePlacesContext,
): Promise<PlaceAutocompleteSuggestion[]> {
  const [cities, regions] = await Promise.all([
    autocompleteGooglePlaces(input, languageCode, sessionToken, contextWithSource("places.destinationAutocomplete.cities", context), {
      includedPrimaryTypes: ["(cities)"],
    }),
    autocompleteGooglePlaces(input, languageCode, sessionToken, contextWithSource("places.destinationAutocomplete.regions", context), {
      includedPrimaryTypes: ["(regions)"],
    }),
  ]);

  const suggestions = new Map<string, PlaceAutocompleteSuggestion>();
  for (const suggestion of [...cities, ...regions]) {
    if (suggestion.geographicKind && !suggestions.has(suggestion.id)) {
      suggestions.set(suggestion.id, suggestion);
    }
  }

  return [...suggestions.values()].slice(0, 6);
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
    latitude: place.location?.latitude ?? null,
    longitude: place.location?.longitude ?? null,
    viewport: place.viewport ?? null,
    types: place.types ?? [],
    addressComponents: place.addressComponents ?? [],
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
    types: place.types ?? [],
    latitude: place.location?.latitude ?? null,
    longitude: place.location?.longitude ?? null,
    viewport: place.viewport ?? null,
    addressComponents: place.addressComponents ?? [],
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

type GoogleResolvableActivityCandidate = {
  type: "activity" | "meal";
  timeSlot: "morning" | "lunch" | "afternoon" | "dinner";
  title: string;
  description?: string | null;
  category?: string | null;
  placeQuery: string;
  place: {
    name: string;
    address?: string | null;
  };
};

function buildGeneratedPlaceQueries(activity: GoogleResolvableActivityCandidate, destination: string) {
  return compactUniqueStrings([
    activity.placeQuery,
    [activity.placeQuery, destination].filter(Boolean).join(", "),
    [activity.place.name, destination].filter(Boolean).join(", "),
    [activity.title, destination].filter(Boolean).join(", "),
    [activity.place.name, activity.place.address, destination].filter(Boolean).join(", "),
  ]);
}

function buildGeneratedRepairQueries(activity: GoogleResolvableActivityCandidate, destination: string) {
  if (activity.type === "meal") {
    const meal = activity.timeSlot === "dinner" ? "dinner" : "lunch";
    return compactUniqueStrings([
      `${meal} restaurants in ${destination}`,
      `restaurants in ${destination}`,
      `cafes in ${destination}`,
      `food markets in ${destination}`,
    ]);
  }

  return compactUniqueStrings([
    [activity.category, destination].filter(Boolean).join(", "),
    `museums in ${destination}`,
    `landmarks in ${destination}`,
    `parks in ${destination}`,
    `viewpoints in ${destination}`,
    `things to do in ${destination}`,
  ]);
}

async function findGeneratedPlaceFromQueries(input: {
  queries: string[];
  expectedName?: string | null;
  languageCode: string;
  context: GooglePlacesContext;
  destinationScope: DestinationScope;
  seenPlaceIds: Set<string>;
}) {
  for (const query of input.queries.slice(0, 2)) {
    const places = await findGooglePlaces(query, input.languageCode, input.context, 8, {
      locationBias: buildDestinationLocationBias(input.destinationScope),
    });
    const ranked = places
      .map((place) => ({ place, score: scoreGeneratedPlaceCandidate(place, input.expectedName) }))
      .filter((candidate) => candidate.score >= 0)
      .sort((a, b) => b.score - a.score);

    for (const candidate of ranked) {
      const place = normalizeGooglePlaceDetails(candidate.place);
      if (!place || input.seenPlaceIds.has(place.placeId) || !isPlaceInDestinationScope(place, input.destinationScope)) {
        continue;
      }

      return place;
    }
  }

  return null;
}

function repairedGeneratedActivity<TActivity extends GoogleResolvableActivityCandidate>(activity: TActivity, place: GooglePlaceDetails, googleCategory: string | null): TActivity {
  if (activity.type === "meal") {
    const mealLabel = activity.timeSlot === "dinner" ? "Dinner" : "Lunch";
    return {
      ...activity,
      title: `${mealLabel} at ${place.label}`.slice(0, 180),
      description: `Take a relaxed ${mealLabel.toLowerCase()} at ${place.label} before continuing the day's route.`.slice(0, 700),
      category: googleCategory ?? activity.category ?? "Restaurant",
    } as TActivity;
  }

  return {
    ...activity,
    title: place.label.slice(0, 180),
    description: `Explore ${place.label}, with time to enjoy the area and nearby highlights before continuing the route.`.slice(0, 700),
    category: googleCategory ?? activity.category ?? "Place",
  } as TActivity;
}

export async function resolveGeneratedActivityPlace<TActivity extends GoogleResolvableActivityCandidate>(input: {
  activity: TActivity;
  destination: string;
  locale: string;
  destinationScope: DestinationScope;
  seenPlaceIds: Set<string>;
  source: string;
  context?: GooglePlacesContext;
}): Promise<{ activity: TActivity; place: GooglePlaceDetails; repaired: boolean } | null> {
  const needsRepair = hasGeneratedLogisticsContent(
    input.activity.title,
    input.activity.description,
    input.activity.category,
    input.activity.placeQuery,
    input.activity.place.name,
    input.activity.place.address,
  );
  let place = needsRepair
    ? null
    : await findGeneratedPlaceFromQueries({
        queries: buildGeneratedPlaceQueries(input.activity, input.destination),
        expectedName: input.activity.place.name,
        languageCode: input.locale,
        context: { ...input.context, source: input.source },
        destinationScope: input.destinationScope,
        seenPlaceIds: input.seenPlaceIds,
      });
  let repaired = needsRepair;

  if (!place) {
    place = await findGeneratedPlaceFromQueries({
      queries: buildGeneratedRepairQueries(input.activity, input.destination),
      expectedName: null,
      languageCode: input.locale,
      context: { ...input.context, source: `${input.source}.repair` },
      destinationScope: input.destinationScope,
      seenPlaceIds: input.seenPlaceIds,
    });
    repaired = Boolean(place);
  }

  if (!place) {
    return null;
  }

  const providerPayload = place.providerPayload as GooglePlace | null;
  const googleCategory = formatGooglePlaceType(getGooglePlacePrimaryType(providerPayload));

  return {
    activity: repaired ? repairedGeneratedActivity(input.activity, place, googleCategory) : ({ ...input.activity, category: googleCategory ?? input.activity.category } as TActivity),
    place,
    repaired,
  };
}

export async function enrichItineraryPlaces(
  itinerary: NormalizedGeneratedItinerary,
  destinationAnchor: { latitude: number | null; longitude: number | null; viewport?: GooglePlaceViewport | null },
): Promise<PersistedItinerary> {
  const destinationScope = createGooglePlaceDestinationScope({
    latitude: destinationAnchor.latitude,
    longitude: destinationAnchor.longitude,
    viewport: destinationAnchor.viewport,
    dayCount: itinerary.days.length,
  });

  const days = await Promise.all(
    itinerary.days.map(async (day) => {
      const seenPlaceIds = new Set<string>();
      const activities = [];

      for (const [activityIndex, activity] of day.activities.entries()) {
        const resolved = await resolveGeneratedActivityPlace({
          activity,
          destination: itinerary.destination,
          locale: itinerary.locale,
          destinationScope,
          seenPlaceIds,
          source: "places.generatedActivityResolution",
        });

        if (!resolved) {
          throw new Error(`Generated stop ${activityIndex + 1} on day ${day.dayNumber} could not be resolved to a Google Place with coordinates.`);
        }

        const { activity: resolvedActivity, place } = resolved;
        seenPlaceIds.add(place.placeId);

        activities.push({
          ...resolvedActivity,
          place: {
            name: place.label,
            address: place.secondaryText ?? null,
            latitude: place.latitude,
            longitude: place.longitude,
            googlePlaceId: place.placeId,
            providerPayload: place.providerPayload,
          },
        });
      }

      return {
        ...day,
        activities,
      };
    }),
  );

  return persistedItinerarySchema.parse({ ...itinerary, days });
}
