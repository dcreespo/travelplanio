import Image from "next/image";

import type { ActivityPlaceImage } from "@/components/itinerary/types";
import { cn } from "@/lib/utils";

import { defaultTravelImageSrc } from "./default-travel-image";

type PlaceImageSize = "thumb" | "selected" | "hero";

export function getPlaceImageSrc(image: ActivityPlaceImage | null | undefined, size: PlaceImageSize) {
  if (!image?.id) {
    return defaultTravelImageSrc;
  }

  return `/api/place-images/${image.id}?size=${size}`;
}

export function PlaceImage({
  image,
  alt,
  size,
  className,
  priority = false,
}: {
  image: ActivityPlaceImage | null | undefined;
  alt: string;
  size: PlaceImageSize;
  className?: string;
  priority?: boolean;
}) {
  return (
    <Image
      src={getPlaceImageSrc(image, size)}
      alt={alt}
      fill
      unoptimized
      priority={priority}
      className={cn("object-cover", className)}
      sizes={size === "hero" ? "(min-width: 1024px) 33vw, 100vw" : size === "selected" ? "(min-width: 1024px) 520px, 100vw" : "160px"}
    />
  );
}

export function PhotoAttribution({ image, className }: { image: ActivityPlaceImage | null | undefined; className?: string }) {
  if (!image?.attribution_text) {
    return null;
  }

  return <span className={cn("text-[10px] leading-none text-white/75 drop-shadow", className)}>Photo: {image.attribution_text}</span>;
}
