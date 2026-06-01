import { NextResponse } from "next/server";

import { autocompleteGooglePlaces, searchGooglePlaces } from "@/lib/places/google";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q") ?? "";
  const kind = searchParams.get("kind") ?? "destination";
  const scope = searchParams.get("scope") ?? "";
  const sessionToken = searchParams.get("sessionToken") ?? undefined;
  const actorKey = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "anonymous";

  if (query.trim().length < 2) {
    return NextResponse.json({ suggestions: [] });
  }

  try {
    const suggestions =
      kind === "place"
        ? await searchGooglePlaces(query, scope, "en", sessionToken, { actorKey })
        : await autocompleteGooglePlaces(query, "en", sessionToken, { source: "places.destinationAutocomplete", actorKey }, { includedPrimaryTypes: ["(cities)"] });
    return NextResponse.json({ suggestions });
  } catch {
    return NextResponse.json({ suggestions: [] });
  }
}
