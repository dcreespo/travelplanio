import { countOwnedTrips, countUsageEvents, getTripEntitlement } from "@/lib/billing/entitlements";
import { TRIP_PASS_LIMITS } from "@/lib/billing/plans";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type SupabaseServerClient = Awaited<ReturnType<typeof createSupabaseServerClient>>;

type UsageMetricId = "owned_trips" | "ai_trip_generation" | "ai_edit" | "max_trip_days" | "max_day_activities";

export type UsageMetric = {
  id: UsageMetricId;
  label: string;
  used: number;
  limit: number;
  description: string;
  period?: string;
  notIncluded?: boolean;
};

export type TripPassUsageSummary = {
  itineraryId: string;
  title: string;
  destination: string;
  metrics: UsageMetric[];
};

export type AccountUsageSummary = {
  planLabel: "Free" | "Pro";
  monthLabel: string;
  accountMetrics: UsageMetric[];
  structureMetrics: UsageMetric[];
  tripPasses: TripPassUsageSummary[];
};

async function getClient(supabase?: SupabaseServerClient) {
  return supabase ?? createSupabaseServerClient();
}

function currentMonthLabel() {
  return new Intl.DateTimeFormat("en", { month: "long", year: "numeric" }).format(new Date());
}

function usageMetric(input: UsageMetric): UsageMetric {
  return input;
}

function normalizeLimit(value: number | undefined) {
  return typeof value === "number" ? value : 0;
}

async function getOwnedTripStructureUsage(userId: string, supabase: SupabaseServerClient) {
  const [{ data: itineraries, error: itineraryError }, { data: activePasses, error: passesError }] = await Promise.all([
    supabase.from("itineraries").select("id").eq("owner_id", userId),
    supabase.from("trip_passes").select("itinerary_id").eq("user_id", userId).eq("status", "active"),
  ]);

  if (itineraryError) {
    throw new Error(itineraryError.message);
  }

  if (passesError && passesError.code !== "42P01") {
    throw new Error(passesError.message);
  }

  const tripPassItineraryIds = new Set((activePasses ?? []).map((pass) => pass.itinerary_id as string | null).filter((itineraryId): itineraryId is string => Boolean(itineraryId)));
  const itineraryIds = (itineraries ?? []).map((itinerary) => itinerary.id as string).filter((itineraryId) => !tripPassItineraryIds.has(itineraryId));

  if (!itineraryIds.length) {
    return { largestTripDayCount: 0, busiestDayActivityCount: 0 };
  }

  const { data: days, error: daysError } = await supabase.from("itinerary_days").select("id, itinerary_id").in("itinerary_id", itineraryIds);

  if (daysError) {
    throw new Error(daysError.message);
  }

  const dayRows = (days ?? []) as Array<{ id: string; itinerary_id: string }>;
  const daysByItinerary = new Map<string, number>();
  const dayIds = dayRows.map((day) => day.id);

  for (const day of dayRows) {
    daysByItinerary.set(day.itinerary_id, (daysByItinerary.get(day.itinerary_id) ?? 0) + 1);
  }

  if (!dayIds.length) {
    return {
      largestTripDayCount: Math.max(0, ...Array.from(daysByItinerary.values())),
      busiestDayActivityCount: 0,
    };
  }

  const { data: activities, error: activitiesError } = await supabase.from("activities").select("day_id").in("day_id", dayIds);

  if (activitiesError) {
    throw new Error(activitiesError.message);
  }

  const activitiesByDay = new Map<string, number>();

  for (const activity of activities ?? []) {
    const dayId = activity.day_id as string;
    activitiesByDay.set(dayId, (activitiesByDay.get(dayId) ?? 0) + 1);
  }

  return {
    largestTripDayCount: Math.max(0, ...Array.from(daysByItinerary.values())),
    busiestDayActivityCount: Math.max(0, ...Array.from(activitiesByDay.values())),
  };
}

async function getTripPassUsage(userId: string, supabase: SupabaseServerClient): Promise<TripPassUsageSummary[]> {
  const { data: passes, error } = await supabase
    .from("trip_passes")
    .select("itinerary_id, itineraries(id, title, destination)")
    .eq("user_id", userId)
    .eq("status", "active")
    .not("itinerary_id", "is", null)
    .order("purchased_at", { ascending: false, nullsFirst: false });

  if (error && error.code !== "42P01") {
    throw new Error(error.message);
  }

  const passRows = (passes ?? []) as Array<{
    itinerary_id: string;
    itineraries?: { id?: string | null; title?: string | null; destination?: string | null } | Array<{ id?: string | null; title?: string | null; destination?: string | null }> | null;
  }>;

  return Promise.all(
    passRows.map(async (pass) => {
      const itinerary = Array.isArray(pass.itineraries) ? pass.itineraries[0] : pass.itineraries;
      const itineraryId = pass.itinerary_id;
      const [aiTrips, aiEdits] = await Promise.all([
        countUsageEvents({ userId, eventType: "ai_trip_generation", itineraryId, monthly: false, supabase }),
        countUsageEvents({ userId, eventType: "ai_edit", itineraryId, monthly: false, supabase }),
      ]);

      return {
        itineraryId,
        title: itinerary?.title ?? "Unlocked trip",
        destination: itinerary?.destination ?? "Specific itinerary",
        metrics: [
          usageMetric({
            id: "ai_trip_generation",
            label: "AI trip generations",
            used: aiTrips,
            limit: normalizeLimit(TRIP_PASS_LIMITS.aiTripsForTrip),
            description: "AI itinerary generations and full-trip regenerations for this unlocked trip.",
          }),
          usageMetric({
            id: "ai_edit",
            label: "AI edits",
            used: aiEdits,
            limit: normalizeLimit(TRIP_PASS_LIMITS.aiEditsForTrip),
            description: "AI edits available only on this trip.",
          }),
        ],
      };
    }),
  );
}

export async function getAccountUsageSummary(userId: string, supabase?: SupabaseServerClient): Promise<AccountUsageSummary> {
  const client = await getClient(supabase);
  const entitlement = await getTripEntitlement(userId, null, client);
  const limits = entitlement.limits;
  const planLabel = entitlement.kind === "pro" ? "Pro" : "Free";
  const tripLimit = entitlement.kind === "pro" ? limits.maxPremiumTrips : limits.maxTrips;
  const [ownedTrips, aiTrips, aiEdits, structureUsage, tripPasses] = await Promise.all([
    countOwnedTrips(userId, client),
    countUsageEvents({ userId, eventType: "ai_trip_generation", monthly: true, supabase: client }),
    countUsageEvents({ userId, eventType: "ai_edit", monthly: true, supabase: client }),
    getOwnedTripStructureUsage(userId, client),
    getTripPassUsage(userId, client),
  ]);

  return {
    planLabel,
    monthLabel: currentMonthLabel(),
    accountMetrics: [
      usageMetric({
        id: "owned_trips",
        label: entitlement.kind === "pro" ? "Premium trips" : "Basic trips",
        used: ownedTrips,
        limit: normalizeLimit(tripLimit),
        description: entitlement.kind === "pro" ? "Owned premium trips available on Pro." : "Owned basic trips available on Free.",
      }),
      usageMetric({
        id: "ai_trip_generation",
        label: "AI trips this month",
        used: aiTrips,
        limit: normalizeLimit(limits.aiTripsPerMonth),
        description: "New AI-generated trips and full-trip regenerations this month.",
        period: "Monthly",
      }),
      usageMetric({
        id: "ai_edit",
        label: "AI edits this month",
        used: aiEdits,
        limit: normalizeLimit(limits.aiEditsPerMonth),
        description: "AI edits used across your account this month.",
        period: "Monthly",
      }),
    ],
    structureMetrics: [
      usageMetric({
        id: "max_trip_days",
        label: "Longest owned trip",
        used: structureUsage.largestTripDayCount,
        limit: limits.maxDaysPerTrip,
        description: "Largest day count among your owned trips.",
      }),
      usageMetric({
        id: "max_day_activities",
        label: "Busiest day",
        used: structureUsage.busiestDayActivityCount,
        limit: limits.maxActivitiesPerDay,
        description: "Most stops found on a single day in your owned trips.",
      }),
    ],
    tripPasses,
  };
}
