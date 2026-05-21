import type { Metadata } from "next";

export const SITE_NAME = "Travelplanio";
export const SITE_TITLE = "Travelplanio | AI Trip Planner for Editable Itineraries";
export const SITE_DESCRIPTION =
  "Generate editable, map-based travel itineraries with AI. Plan days, activities, walking routes, and trip details in minutes with Travelplanio.";
export const SITE_OG_IMAGE = "/og/travelplanio-og.png";

export const DEFAULT_OG_IMAGE: NonNullable<Metadata["openGraph"]>["images"] = [
  {
    url: SITE_OG_IMAGE,
    width: 1200,
    height: 630,
    alt: "Travelplanio AI trip planner with editable map-based itineraries",
  },
];

export const NOINDEX_ROBOTS: Metadata["robots"] = {
  index: false,
  follow: false,
  googleBot: {
    index: false,
    follow: false,
  },
};
