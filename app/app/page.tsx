import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { V0AppShell, type TripCardView } from "@/components/app/v0-app-shell";
import type { ActivityPlaceImage } from "@/components/itinerary/types";
import { defaultTravelImageSrc } from "@/components/travel/default-travel-image";
import { canGenerateAiTrip, getTripEntitlement } from "@/lib/billing/entitlements";
import { formatDestinationLabel } from "@/lib/format/destination";
import { NOINDEX_ROBOTS } from "@/lib/seo";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Dashboard",
  description: "Your saved Travelplanio itineraries.",
  robots: NOINDEX_ROBOTS,
};

type DashboardPageProps = {
  searchParams: Promise<{ tab?: string }>;
};

function formatTripDates(startDate: string | null, endDate: string | null) {
  if (!startDate && !endDate) {
    return "Flexible dates";
  }

  const formatter = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" });

  if (startDate && endDate && startDate !== endDate) {
    return `${formatter.format(new Date(startDate))} - ${formatter.format(new Date(endDate))}`;
  }

  return formatter.format(new Date(startDate ?? endDate ?? ""));
}

function getCalendarDayValue(date: Date) {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
}

function formatCreatedAt(createdAt: string) {
  const createdDate = new Date(createdAt);

  if (Number.isNaN(createdDate.getTime())) {
    return "created recently";
  }

  const diffDays = Math.max(0, Math.floor((getCalendarDayValue(new Date()) - getCalendarDayValue(createdDate)) / 86_400_000));

  if (diffDays === 0) return "created today";
  if (diffDays === 1) return "created yesterday";
  if (diffDays < 7) return `${diffDays} days ago`;
  if (diffDays < 14) return "1 week ago";
  if (diffDays < 31) return `${Math.floor(diffDays / 7)} weeks ago`;
  return `${Math.floor(diffDays / 30)} months ago`;
}

function selectTripHeroImage(
  itineraryId: string,
  activities: Array<{
    itinerary_id: string;
    sort_order: number;
    itinerary_days?: { day_number?: number | null } | Array<{ day_number?: number | null }> | null;
    activity_place_images?: ActivityPlaceImage[];
  }>,
) {
  const itineraryActivities = activities.filter((activity) => activity.itinerary_id === itineraryId);
  const getDayNumber = (activity: (typeof itineraryActivities)[number]) =>
    Array.isArray(activity.itinerary_days) ? activity.itinerary_days[0]?.day_number : activity.itinerary_days?.day_number;
  const dayOneImage = itineraryActivities
    .filter((activity) => getDayNumber(activity) === 1)
    .sort((a, b) => a.sort_order - b.sort_order)
    .find((activity) => (activity.activity_place_images?.length ?? 0) > 0)?.activity_place_images?.[0];

  if (dayOneImage) {
    return dayOneImage;
  }

  return itineraryActivities
    .sort((a, b) => a.sort_order - b.sort_order)
    .find((activity) => (activity.activity_place_images?.length ?? 0) > 0)?.activity_place_images?.[0] ?? null;
}

export default async function DashboardPage({ searchParams }: DashboardPageProps) {
  const resolvedSearchParams = await searchParams;
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const entitlement = await getTripEntitlement(user.id, null, supabase);
  const [{ data: profile }, { data: ownedItineraries }, { data: collaboratorRows }, { data: activeTripPasses }, aiTripGenerationCheck] = await Promise.all([
    supabase.from("profiles").select("username, display_name").eq("id", user.id).single(),
    supabase
      .from("itineraries")
      .select("id, owner_id, title, destination, start_date, end_date, created_at, updated_at, is_public, is_favorite")
      .eq("owner_id", user.id)
      .order("updated_at", { ascending: false }),
    supabase.from("itinerary_collaborators").select("itinerary_id, role").eq("user_id", user.id),
    supabase.from("trip_passes").select("itinerary_id").eq("user_id", user.id).eq("status", "active"),
    canGenerateAiTrip(user.id, null, supabase),
  ]);

  const sharedItineraryIds = (collaboratorRows ?? []).map((row) => row.itinerary_id as string);
  const { data: sharedItineraries } = sharedItineraryIds.length
    ? await supabase
        .from("itineraries")
        .select("id, owner_id, title, destination, start_date, end_date, created_at, updated_at, is_public, is_favorite")
        .in("id", sharedItineraryIds)
    : { data: [] };
  const ownedTripViews = (ownedItineraries ?? []).map((itinerary) => ({ ...itinerary, accessRole: "owner" as const }));
  const ownedIds = new Set(ownedTripViews.map((itinerary) => itinerary.id));
  const sharedTripViews = (sharedItineraries ?? []).filter((itinerary) => !ownedIds.has(itinerary.id)).map((itinerary) => ({ ...itinerary, accessRole: "editor" as const }));
  const itineraries = [...ownedTripViews, ...sharedTripViews].sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());
  const itineraryIds = itineraries.map((itinerary) => itinerary.id);
  const activeTripPassItineraryIds = new Set((activeTripPasses ?? []).map((pass) => pass.itinerary_id as string).filter(Boolean));
  const [{ data: days, error: daysError }, { data: activities, error: activitiesError }] = itineraryIds.length
    ? await Promise.all([
        supabase.from("itinerary_days").select("itinerary_id").in("itinerary_id", itineraryIds),
        supabase
          .from("activities")
          .select("itinerary_id, sort_order, itinerary_days(day_number), activity_place_images(id, provider, width, height, attribution_text, attribution_html)")
          .in("itinerary_id", itineraryIds),
      ])
    : [{ data: [] }, { data: [] }];

  if (daysError) {
    throw new Error(daysError.message);
  }

  if (activitiesError) {
    throw new Error(activitiesError.message);
  }

  const trips: TripCardView[] = (itineraries ?? []).map((itinerary) => ({
    id: itinerary.id,
    title: itinerary.title,
    destination: formatDestinationLabel(itinerary.destination),
    dates: formatTripDates(itinerary.start_date, itinerary.end_date),
    days: (days ?? []).filter((day) => day.itinerary_id === itinerary.id).length || 1,
    activities: (activities ?? []).filter((activity) => activity.itinerary_id === itinerary.id).length,
    image: defaultTravelImageSrc,
    heroImage: selectTripHeroImage(itinerary.id, activities ?? []),
    createdAtLabel: formatCreatedAt(itinerary.created_at),
    isFavorite: itinerary.accessRole === "owner" ? itinerary.is_favorite : false,
    accessRole: itinerary.accessRole,
    sharedLabel: itinerary.accessRole === "editor" ? "Shared with you" : undefined,
    canDelete: itinerary.accessRole === "owner",
    canFavorite: itinerary.accessRole === "owner",
    tripPassActive: activeTripPassItineraryIds.has(itinerary.id),
    canUnlockWithTripPass: itinerary.accessRole === "owner" && entitlement.kind !== "pro" && !activeTripPassItineraryIds.has(itinerary.id),
    canCollaborate: itinerary.accessRole === "owner" && (entitlement.kind === "pro" || activeTripPassItineraryIds.has(itinerary.id)),
  }));

  return (
    <V0AppShell
      trips={trips}
      userId={user.id}
      profile={profile ? { ...profile, email: user.email } : { email: user.email }}
      initialTab={resolvedSearchParams.tab === "create" ? "create" : "trips"}
      maxDaysPerTrip={entitlement.limits.maxDaysPerTrip}
      maxOwnedTrips={entitlement.kind === "pro" ? entitlement.limits.maxPremiumTrips : entitlement.limits.maxTrips}
      ownedTripCount={(ownedItineraries ?? []).length}
      isPro={entitlement.kind === "pro"}
      aiTripGenerationQuota={{
        allowed: aiTripGenerationCheck.allowed,
        used: aiTripGenerationCheck.used,
        limit: aiTripGenerationCheck.limit,
      }}
    />
  );
}
