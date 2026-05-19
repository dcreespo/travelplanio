import { NextResponse } from "next/server";

import { findNearbyGooglePois, getGoogleMapPoiDetails } from "@/lib/places/google";
import { createSupabaseServerClient } from "@/lib/supabase/server";

async function canViewItinerary(itineraryId: string) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: itinerary } = await supabase.from("itineraries").select("id, owner_id, is_public").eq("id", itineraryId).single();

  return Boolean(itinerary && (itinerary.is_public || itinerary.owner_id === user?.id));
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const itineraryId = searchParams.get("itineraryId") ?? "";

  if (!itineraryId || !(await canViewItinerary(itineraryId))) {
    return NextResponse.json({ error: "Itinerary not found." }, { status: 404 });
  }

  const placeId = searchParams.get("placeId");

  try {
    if (placeId) {
      const poi = await getGoogleMapPoiDetails(placeId, "en");
      return NextResponse.json({ poi });
    }

    const latitude = Number.parseFloat(searchParams.get("lat") ?? "");
    const longitude = Number.parseFloat(searchParams.get("lng") ?? "");
    const radiusMeters = Number.parseInt(searchParams.get("radius") ?? "1800", 10);

    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      return NextResponse.json({ pois: [] });
    }

    const pois = await findNearbyGooglePois({ latitude, longitude, radiusMeters, languageCode: "en" });
    return NextResponse.json({ pois });
  } catch (error) {
    console.error("Failed to fetch Google Places POIs.", error);
    return NextResponse.json({ error: "POIs unavailable.", pois: [] }, { status: 200 });
  }
}
