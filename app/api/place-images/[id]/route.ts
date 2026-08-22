import { NextRequest, NextResponse } from "next/server";

import { fetchGooglePlacePhotoMedia } from "@/lib/google/gateway";
import { getGooglePlacePhotoMetadata } from "@/lib/places/google";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const SIZE_PRESETS = {
  thumb: 320,
  selected: 900,
  hero: 1200,
} as const;

type ImageSize = keyof typeof SIZE_PRESETS;

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const size = (request.nextUrl.searchParams.get("size") ?? "selected") as ImageSize;
  const maxWidthPx = SIZE_PRESETS[size] ?? SIZE_PRESETS.selected;

  const supabase = await createSupabaseServerClient();
  const { data: image } = await supabase
    .from("activity_place_images")
    .select("id, provider, provider_reference")
    .eq("id", id)
    .single();

  if (!image?.provider_reference || image.provider !== "google_places") {
    return NextResponse.json({ error: "Image not found." }, { status: 404 });
  }

  try {
    const metadata = await getGooglePlacePhotoMetadata(image.provider_reference);

    if (!metadata) {
      return NextResponse.json({ error: "Photo unavailable." }, { status: 404 });
    }

    const providerResponse = await fetchGooglePlacePhotoMedia({
      photoName: metadata.providerPhotoName,
      maxWidthPx,
      context: {
        source: "photoMedia.render",
        placeId: image.provider_reference,
        requestId: id,
      },
    });

    if (!providerResponse.ok || !providerResponse.body) {
      return NextResponse.json({ error: "Image provider is unavailable." }, { status: 502 });
    }

    return new NextResponse(providerResponse.body, {
      status: 200,
      headers: {
        "Content-Type": providerResponse.headers.get("content-type") ?? "image/jpeg",
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return NextResponse.json({ error: "Image provider is unavailable." }, { status: 503 });
  }
}
