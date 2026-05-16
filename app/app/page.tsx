import { redirect } from "next/navigation";

import { V0AppShell, type TripCardView } from "@/components/app/v0-app-shell";
import type { ActivityPlaceImage } from "@/components/itinerary/types";
import { defaultTravelImageSrc } from "@/components/travel/default-travel-image";
import { formatDestinationLabel } from "@/lib/format/destination";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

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

function formatLastEdited(updatedAt: string) {
  const diffMs = Date.now() - new Date(updatedAt).getTime();
  const diffDays = Math.max(0, Math.floor(diffMs / 86_400_000));

  if (diffDays === 0) return "today";
  if (diffDays === 1) return "1 day ago";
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

export default async function DashboardPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const [{ data: profile }, { data: itineraries }] = await Promise.all([
    supabase.from("profiles").select("username, display_name").eq("id", user.id).single(),
    supabase.from("itineraries").select("id, title, destination, start_date, end_date, updated_at, is_public, is_favorite").order("updated_at", { ascending: false }),
  ]);

  const itineraryIds = (itineraries ?? []).map((itinerary) => itinerary.id);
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
    lastEdited: formatLastEdited(itinerary.updated_at),
    isFavorite: itinerary.is_favorite,
  }));

  return <V0AppShell trips={trips} profile={profile ? { ...profile, email: user.email } : { email: user.email }} />;
}
