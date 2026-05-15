import { redirect } from "next/navigation";

import { V0AppShell, type TripCardView } from "@/components/app/v0-app-shell";
import { defaultTravelImageSrc } from "@/components/travel/default-travel-image";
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
  const [{ data: days }, { data: activities }] = itineraryIds.length
    ? await Promise.all([
        supabase.from("itinerary_days").select("itinerary_id").in("itinerary_id", itineraryIds),
        supabase.from("activities").select("itinerary_id").in("itinerary_id", itineraryIds),
      ])
    : [{ data: [] }, { data: [] }];

  const trips: TripCardView[] = (itineraries ?? []).map((itinerary) => ({
    id: itinerary.id,
    title: itinerary.title,
    destination: itinerary.destination,
    dates: formatTripDates(itinerary.start_date, itinerary.end_date),
    days: (days ?? []).filter((day) => day.itinerary_id === itinerary.id).length || 1,
    activities: (activities ?? []).filter((activity) => activity.itinerary_id === itinerary.id).length,
    image: defaultTravelImageSrc,
    lastEdited: formatLastEdited(itinerary.updated_at),
    isFavorite: itinerary.is_favorite,
  }));

  return <V0AppShell trips={trips} profile={profile ? { ...profile, email: user.email } : { email: user.email }} />;
}
