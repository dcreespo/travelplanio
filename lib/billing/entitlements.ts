import { FREE_LIMITS, PRO_LIMITS, TRIP_PASS_LIMITS, type EntitlementKind, type PlanLimits, type UsageEventType, getLimitsForEntitlement, getUsageLimitForEvent, isActiveProStatus } from "@/lib/billing/plans";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type SupabaseServerClient = Awaited<ReturnType<typeof createSupabaseServerClient>>;

export type UserBillingState = {
  userId: string;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  plan: "free" | "pro";
  subscriptionStatus: string | null;
  currentPeriodEnd: string | null;
};

export type TripPassRecord = {
  id: string;
  userId: string;
  itineraryId: string;
  status: "active" | "refunded" | "revoked";
  purchaseSource: "existing_itinerary" | null;
  purchasedAt: string | null;
  activatedAt: string | null;
};

export type EntitlementState = {
  kind: EntitlementKind;
  limits: PlanLimits;
  tripPassActive: boolean;
  proActive: boolean;
};

export type LimitCheckResult =
  | { allowed: true; remaining?: number; limit?: number; used?: number; entitlement: EntitlementState }
  | { allowed: false; reason: string; limit?: number; used?: number; entitlement: EntitlementState };

async function getClient(supabase?: SupabaseServerClient) {
  return supabase ?? createSupabaseServerClient();
}

function monthWindow(now = new Date()) {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
  return { start: start.toISOString(), end: end.toISOString() };
}

export async function getUserBillingState(userId: string, supabase?: SupabaseServerClient): Promise<UserBillingState> {
  const client = await getClient(supabase);
  const { data, error } = await client
    .from("user_billing")
    .select("stripe_customer_id, stripe_subscription_id, plan, subscription_status, current_period_end")
    .eq("user_id", userId)
    .maybeSingle();

  if (error && error.code !== "42P01") {
    throw new Error(error.message);
  }

  const activePro = data?.plan === "pro" && isActiveProStatus(data.subscription_status);

  return {
    userId,
    stripeCustomerId: (data?.stripe_customer_id as string | null | undefined) ?? null,
    stripeSubscriptionId: (data?.stripe_subscription_id as string | null | undefined) ?? null,
    plan: activePro ? "pro" : "free",
    subscriptionStatus: (data?.subscription_status as string | null | undefined) ?? null,
    currentPeriodEnd: (data?.current_period_end as string | null | undefined) ?? null,
  };
}

export async function hasActivePro(userId: string, supabase?: SupabaseServerClient) {
  const state = await getUserBillingState(userId, supabase);
  return state.plan === "pro";
}

export async function hasTripPass(userId: string, itineraryId: string, supabase?: SupabaseServerClient) {
  const client = await getClient(supabase);
  const { data, error } = await client
    .from("trip_passes")
    .select("id")
    .eq("user_id", userId)
    .eq("itinerary_id", itineraryId)
    .eq("status", "active")
    .maybeSingle();

  if (error && error.code !== "42P01") {
    throw new Error(error.message);
  }

  return Boolean(data);
}

function mapTripPassRecord(row: {
  id: string;
  user_id: string;
  itinerary_id: string;
  status: string;
  purchase_source: string | null;
  purchased_at: string | null;
  activated_at: string | null;
}): TripPassRecord {
  return {
    id: row.id,
    userId: row.user_id,
    itineraryId: row.itinerary_id,
    status: row.status as TripPassRecord["status"],
    purchaseSource: row.purchase_source as TripPassRecord["purchaseSource"],
    purchasedAt: row.purchased_at,
    activatedAt: row.activated_at,
  };
}

export async function getTripPassForItinerary(userId: string, itineraryId: string, supabase?: SupabaseServerClient): Promise<TripPassRecord | null> {
  const client = await getClient(supabase);
  const { data, error } = await client
    .from("trip_passes")
    .select("id, user_id, itinerary_id, status, purchase_source, purchased_at, activated_at")
    .eq("user_id", userId)
    .eq("itinerary_id", itineraryId)
    .eq("status", "active")
    .maybeSingle();

  if (error && error.code !== "42P01") {
    throw new Error(error.message);
  }

  return data ? mapTripPassRecord(data) : null;
}

export async function getTripEntitlement(userId: string, itineraryId?: string | null, supabase?: SupabaseServerClient): Promise<EntitlementState> {
  const client = await getClient(supabase);
  const proActive = await hasActivePro(userId, client);

  if (proActive) {
    return { kind: "pro", limits: PRO_LIMITS, tripPassActive: false, proActive: true };
  }

  const tripPassActive = itineraryId ? await hasTripPass(userId, itineraryId, client) : false;

  if (tripPassActive) {
    return { kind: "trip_pass", limits: TRIP_PASS_LIMITS, tripPassActive: true, proActive: false };
  }

  return { kind: "free", limits: FREE_LIMITS, tripPassActive: false, proActive: false };
}

export async function getPlanLimits(userId: string, itineraryId?: string | null, supabase?: SupabaseServerClient) {
  return (await getTripEntitlement(userId, itineraryId, supabase)).limits;
}

export async function countOwnedTrips(userId: string, supabase?: SupabaseServerClient) {
  const client = await getClient(supabase);
  const { count, error } = await client.from("itineraries").select("id", { count: "exact", head: true }).eq("owner_id", userId);

  if (error) {
    throw new Error(error.message);
  }

  return count ?? 0;
}

export async function canCreateTrip(userId: string, supabase?: SupabaseServerClient): Promise<LimitCheckResult> {
  const client = await getClient(supabase);
  const entitlement = await getTripEntitlement(userId, null, client);
  const used = await countOwnedTrips(userId, client);
  const limit = entitlement.kind === "pro" ? entitlement.limits.maxPremiumTrips : entitlement.limits.maxTrips;

  if (typeof limit === "number" && used >= limit) {
    return {
      allowed: false,
      reason: entitlement.kind === "pro" ? "Your Pro plan supports up to 20 premium trips." : "The Free plan supports up to 5 basic trips.",
      limit,
      used,
      entitlement,
    };
  }

  return { allowed: true, remaining: typeof limit === "number" ? limit - used : undefined, limit, used, entitlement };
}

export async function getItineraryOwnerId(itineraryId: string, supabase?: SupabaseServerClient) {
  const client = await getClient(supabase);
  const { data, error } = await client.from("itineraries").select("owner_id").eq("id", itineraryId).single();

  if (error || !data?.owner_id) {
    throw new Error("Itinerary not found.");
  }

  return data.owner_id as string;
}

export async function canAddDay(billingUserId: string, itineraryId: string, supabase?: SupabaseServerClient): Promise<LimitCheckResult> {
  const client = await getClient(supabase);
  const entitlement = await getTripEntitlement(billingUserId, itineraryId, client);
  const { count, error } = await client.from("itinerary_days").select("id", { count: "exact", head: true }).eq("itinerary_id", itineraryId);

  if (error) {
    throw new Error(error.message);
  }

  const used = count ?? 0;
  const limit = entitlement.limits.maxDaysPerTrip;

  if (used >= limit) {
    return {
      allowed: false,
      reason: entitlement.kind === "free" ? "The Free plan supports up to 3 days per trip." : "Premium trips support up to 21 days.",
      limit,
      used,
      entitlement,
    };
  }

  return { allowed: true, remaining: limit - used, limit, used, entitlement };
}

export async function canAddActivityToDay(billingUserId: string, dayId: string, supabase?: SupabaseServerClient): Promise<LimitCheckResult & { itineraryId?: string }> {
  const client = await getClient(supabase);
  const { data: day, error: dayError } = await client.from("itinerary_days").select("itinerary_id").eq("id", dayId).single();

  if (dayError || !day?.itinerary_id) {
    throw new Error("Day not found.");
  }

  const itineraryId = day.itinerary_id as string;
  const entitlement = await getTripEntitlement(billingUserId, itineraryId, client);
  const { count, error } = await client.from("activities").select("id", { count: "exact", head: true }).eq("day_id", dayId);

  if (error) {
    throw new Error(error.message);
  }

  const used = count ?? 0;
  const limit = entitlement.limits.maxActivitiesPerDay;

  if (used >= limit) {
    return {
      allowed: false,
      reason: "A day can have at most 12 activities.",
      limit,
      used,
      entitlement,
      itineraryId,
    };
  }

  return { allowed: true, remaining: limit - used, limit, used, entitlement, itineraryId };
}

export async function countUsageEvents(input: { userId: string; eventType: UsageEventType; itineraryId?: string | null; monthly: boolean; supabase?: SupabaseServerClient }) {
  const client = await getClient(input.supabase);
  let query = client.from("usage_events").select("quantity", { count: "exact" }).eq("user_id", input.userId).eq("event_type", input.eventType);

  if (input.itineraryId) {
    query = query.eq("itinerary_id", input.itineraryId);
  }

  if (input.monthly) {
    const { start, end } = monthWindow();
    query = query.gte("created_at", start).lt("created_at", end);
  }

  const { data, error } = await query;

  if (error && error.code !== "42P01") {
    throw new Error(error.message);
  }

  return (data ?? []).reduce((total, event) => total + Number(event.quantity ?? 1), 0);
}

export async function canUseUsageEvent(userId: string, eventType: UsageEventType, itineraryId?: string | null, supabase?: SupabaseServerClient): Promise<LimitCheckResult> {
  const client = await getClient(supabase);
  const entitlement = await getTripEntitlement(userId, itineraryId, client);
  const scopedToTrip = entitlement.kind === "trip_pass";
  const limit = getUsageLimitForEvent(getLimitsForEntitlement(entitlement.kind), eventType, scopedToTrip);

  if (typeof limit !== "number") {
    return { allowed: true, entitlement };
  }

  const used = await countUsageEvents({
    userId,
    eventType,
    itineraryId: scopedToTrip ? itineraryId : null,
    monthly: !scopedToTrip,
    supabase: client,
  });

  if (used >= limit) {
    const reason =
      eventType === "ai_trip_generation"
        ? "You have reached your AI trip generation limit."
        : "You have reached your AI edit limit.";
    return { allowed: false, reason, limit, used, entitlement };
  }

  return { allowed: true, remaining: limit - used, limit, used, entitlement };
}

export function canGenerateAiTrip(userId: string, itineraryId?: string | null, supabase?: SupabaseServerClient) {
  return canUseUsageEvent(userId, "ai_trip_generation", itineraryId, supabase);
}

export function canUseAiEdit(userId: string, itineraryId?: string | null, supabase?: SupabaseServerClient) {
  return canUseUsageEvent(userId, "ai_edit", itineraryId, supabase);
}

export async function canUseCollaboration(userId: string, itineraryId: string, supabase?: SupabaseServerClient): Promise<LimitCheckResult> {
  const entitlement = await getTripEntitlement(userId, itineraryId, supabase);

  if (!entitlement.limits.collaboration) {
    return {
      allowed: false,
      reason: "Upgrade to Pro or unlock this trip with Trip Pass to invite collaborators.",
      entitlement,
    };
  }

  return { allowed: true, entitlement };
}

export async function assertLimitAllowed(check: Promise<LimitCheckResult>) {
  const result = await check;

  if (!result.allowed) {
    throw new Error(result.reason);
  }

  return result;
}
