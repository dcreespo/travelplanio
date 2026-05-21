export const MAX_ACTIVITIES_PER_DAY = 12;

export const BILLING_PLANS = ["free", "pro"] as const;
export type BillingPlan = (typeof BILLING_PLANS)[number];

export const ENTITLEMENT_KINDS = ["free", "trip_pass", "pro"] as const;
export type EntitlementKind = (typeof ENTITLEMENT_KINDS)[number];

export const USAGE_EVENT_TYPES = ["ai_trip_generation", "smart_ai_edit", "full_trip_recreation"] as const;
export type UsageEventType = (typeof USAGE_EVENT_TYPES)[number];

export type PlanLimits = {
  maxTrips?: number;
  maxPremiumTrips?: number;
  maxDaysPerTrip: number;
  maxActivitiesPerDay: number;
  aiTripsPerMonth?: number;
  smartAiEditsPerMonth?: number;
  fullTripRecreationsPerMonth?: number;
  aiTripsForTrip?: number;
  smartAiEditsForTrip?: number;
  fullTripRecreationsForTrip?: number;
  readOnlySharing: boolean;
  collaboration: boolean;
};

export const FREE_LIMITS: PlanLimits = {
  maxTrips: 5,
  maxDaysPerTrip: 3,
  maxActivitiesPerDay: MAX_ACTIVITIES_PER_DAY,
  aiTripsPerMonth: 1,
  smartAiEditsPerMonth: 3,
  fullTripRecreationsPerMonth: 0,
  readOnlySharing: true,
  collaboration: false,
};

export const TRIP_PASS_LIMITS: PlanLimits = {
  maxPremiumTrips: 1,
  maxDaysPerTrip: 21,
  maxActivitiesPerDay: MAX_ACTIVITIES_PER_DAY,
  aiTripsForTrip: 1,
  smartAiEditsForTrip: 30,
  fullTripRecreationsForTrip: 1,
  readOnlySharing: true,
  collaboration: true,
};

export const PRO_LIMITS: PlanLimits = {
  maxPremiumTrips: 20,
  maxDaysPerTrip: 21,
  maxActivitiesPerDay: MAX_ACTIVITIES_PER_DAY,
  aiTripsPerMonth: 10,
  smartAiEditsPerMonth: 100,
  fullTripRecreationsPerMonth: 5,
  readOnlySharing: true,
  collaboration: true,
};

export const ACTIVE_PRO_STATUSES = new Set(["active", "trialing"]);

export function isActiveProStatus(status: string | null | undefined) {
  return ACTIVE_PRO_STATUSES.has(status ?? "");
}

export function getLimitsForEntitlement(kind: EntitlementKind): PlanLimits {
  if (kind === "pro") return PRO_LIMITS;
  if (kind === "trip_pass") return TRIP_PASS_LIMITS;
  return FREE_LIMITS;
}

export function getUsageLimitForEvent(limits: PlanLimits, eventType: UsageEventType, scopedToTrip: boolean) {
  if (eventType === "ai_trip_generation") {
    return scopedToTrip ? limits.aiTripsForTrip : limits.aiTripsPerMonth;
  }

  if (eventType === "smart_ai_edit") {
    return scopedToTrip ? limits.smartAiEditsForTrip : limits.smartAiEditsPerMonth;
  }

  return scopedToTrip ? limits.fullTripRecreationsForTrip : limits.fullTripRecreationsPerMonth;
}

export function classifyAiEditUsage(action: string): UsageEventType {
  if (action === "regenerate_trip") {
    return "full_trip_recreation";
  }

  return "smart_ai_edit";
}
