import { NextRequest, NextResponse } from "next/server";

import { fetchGooglePlacePhotoMedia } from "@/lib/google/gateway";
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
    .select("id, provider, provider_photo_name")
    .eq("id", id)
    .single();

  if (!image?.provider_photo_name || image.provider !== "google_places") {
    return NextResponse.json({ error: "Image not found." }, { status: 404 });
  }

  try {
    const providerResponse = await fetchGooglePlacePhotoMedia({
      photoName: image.provider_photo_name,
      maxWidthPx,
      context: {
        source: "photoMedia.render",
        requestId: id,
      },
      revalidate: 3600,
    });

    if (!providerResponse.ok || !providerResponse.body) {
      return NextResponse.json({ error: "Image provider is unavailable." }, { status: 502 });
    }

    return new NextResponse(providerResponse.body, {
      status: 200,
      headers: {
        "Content-Type": providerResponse.headers.get("content-type") ?? "image/jpeg",
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch {
    return NextResponse.json({ error: "Image provider is unavailable." }, { status: 503 });
  }
}
