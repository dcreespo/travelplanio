"use client";

import Image from "next/image";
import { memo, useState } from "react";

import type { ActivityPlaceImage } from "@/components/itinerary/types";
import { cn } from "@/lib/utils";

import { defaultTravelImageSrc } from "./default-travel-image";

type PlaceImageSize = "thumb" | "selected" | "hero";

const loadedImageSrcs = new Set<string>();

export function getPlaceImageSrc(image: ActivityPlaceImage | null | undefined, size: PlaceImageSize) {
  if (!image?.id) {
    return defaultTravelImageSrc;
  }

  if (image.provider === "local" && image.id.startsWith("local:")) {
    return image.id.replace(/^local:/, "");
  }

  return `/api/place-images/${image.id}?size=${size}`;
}

export const PlaceImage = memo(function PlaceImage({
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
  const initialSrc = getPlaceImageSrc(image, size);

  return <PlaceImageInner initialSrc={initialSrc} alt={alt} size={size} className={className} priority={priority} />;
}, arePlaceImagePropsEqual);

function arePlaceImagePropsEqual(
  previous: {
    image: ActivityPlaceImage | null | undefined;
    alt: string;
    size: PlaceImageSize;
    className?: string;
    priority?: boolean;
  },
  next: {
    image: ActivityPlaceImage | null | undefined;
    alt: string;
    size: PlaceImageSize;
    className?: string;
    priority?: boolean;
  },
) {
  return previous.image?.id === next.image?.id && previous.alt === next.alt && previous.size === next.size && previous.className === next.className && Boolean(previous.priority) === Boolean(next.priority);
}

function PlaceImageInner({
  initialSrc,
  alt,
  size,
  className,
  priority,
}: {
  initialSrc: string;
  alt: string;
  size: PlaceImageSize;
  className?: string;
  priority: boolean;
}) {
  const [state, setState] = useState(() => ({
    initialSrc,
    src: initialSrc,
    loaded: loadedImageSrcs.has(initialSrc),
  }));
  const src = state.initialSrc === initialSrc ? state.src : initialSrc;
  const loaded = state.initialSrc === initialSrc ? state.loaded : loadedImageSrcs.has(initialSrc);
  const isFallback = src === defaultTravelImageSrc;

  return (
    <>
      <Image
        src={defaultTravelImageSrc}
        alt=""
        fill
        priority={priority}
        className="z-0 object-cover"
        sizes={size === "hero" ? "(min-width: 1024px) 33vw, 100vw" : size === "selected" ? "(min-width: 1024px) 520px, 100vw" : "160px"}
        aria-hidden="true"
      />
      <div
        className={cn(
          "absolute inset-0 z-10 bg-[linear-gradient(110deg,var(--color-secondary)_0%,var(--color-border)_38%,var(--color-secondary)_72%)] bg-[length:220%_100%]",
          loaded ? "opacity-0" : "animate-[shimmer_1.6s_ease-in-out_infinite] opacity-100",
          "transition-opacity duration-500",
        )}
        aria-hidden="true"
      />
      <Image
        src={src}
        alt={alt}
        fill
        unoptimized
        priority={priority}
        onLoad={() => {
          loadedImageSrcs.add(src);
          setState({ initialSrc, src, loaded: true });
        }}
        onError={() => {
          if (!isFallback) {
            setState({
              initialSrc,
              src: defaultTravelImageSrc,
              loaded: loadedImageSrcs.has(defaultTravelImageSrc),
            });
          }
        }}
        className={cn("z-20 object-cover", className, "opacity-0 transition-all duration-500 ease-out will-change-transform", loaded ? "opacity-100" : "opacity-0")}
        sizes={size === "hero" ? "(min-width: 1024px) 33vw, 100vw" : size === "selected" ? "(min-width: 1024px) 520px, 100vw" : "160px"}
      />
      {!loaded && (
        <div className="absolute inset-0 z-10 bg-[radial-gradient(circle_at_30%_20%,color-mix(in_oklch,var(--color-primary)_28%,transparent),transparent_34%),linear-gradient(to_top,color-mix(in_oklch,var(--color-background)_58%,transparent),transparent)]" aria-hidden="true" />
      )}
    </>
  );
}

export function PhotoAttribution({ image, className }: { image: ActivityPlaceImage | null | undefined; className?: string }) {
  if (!image?.attribution_text) {
    return null;
  }

  return <span className={cn("text-[10px] leading-none text-white/75 drop-shadow", className)}>Photo: {image.attribution_text}</span>;
}
