import type { GeneratedActivity, PersistedItinerary } from "@/lib/itinerary/schema";

type GooglePlace = {
  id?: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  location?: { latitude?: number; longitude?: number };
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

type LegacyPlace = {
  place_id?: string;
  name?: string;
  formatted_address?: string;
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
};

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
