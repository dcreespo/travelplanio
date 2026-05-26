import { NextResponse } from "next/server";

import { buildGooglePlacePhotoMediaUrl } from "@/lib/places/google";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const reference = searchParams.get("reference") ?? "";
  const width = Number.parseInt(searchParams.get("width") ?? "420", 10);

  if (!reference || reference.length > 1000) {
    return NextResponse.json({ error: "Invalid photo reference." }, { status: 400 });
  }

  try {
    return NextResponse.redirect(buildGooglePlacePhotoMediaUrl(reference, Number.isFinite(width) ? Math.min(Math.max(width, 160), 1000) : 420));
  } catch {
    return NextResponse.json({ error: "Photo unavailable." }, { status: 404 });
  }
}
