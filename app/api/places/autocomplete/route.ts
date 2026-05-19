import { NextResponse } from "next/server";

import { autocompleteGooglePlaces, searchGooglePlaces } from "@/lib/places/google";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q") ?? "";
  const kind = searchParams.get("kind") ?? "destination";
  const scope = searchParams.get("scope") ?? "";

  if (query.trim().length < 2) {
    return NextResponse.json({ suggestions: [] });
  }

  try {
    const suggestions = kind === "place" ? await searchGooglePlaces(query, scope, "en") : await autocompleteGooglePlaces(query, "en");
    return NextResponse.json({ suggestions });
  } catch {
    return NextResponse.json({ suggestions: [] });
  }
}
