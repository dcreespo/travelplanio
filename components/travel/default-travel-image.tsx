import Image from "next/image";

export const defaultTravelImageSrc = "/default-travel.svg";

type DefaultTravelImageProps = {
  alt?: string;
  className?: string;
  priority?: boolean;
};

export function DefaultTravelImage({ alt = "Travel itinerary placeholder", className, priority = false }: DefaultTravelImageProps) {
  return <Image src={defaultTravelImageSrc} alt={alt} fill priority={priority} className={className ?? "object-cover"} sizes="(min-width: 1024px) 33vw, 100vw" />;
}
