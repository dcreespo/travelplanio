export const geographicScopeKinds = ["city", "region", "country", "unknown"] as const;
export type GeographicScopeKind = (typeof geographicScopeKinds)[number];

export const planningModes = ["single_base", "multi_base"] as const;
export type PlanningMode = (typeof planningModes)[number];

export const transferModes = ["train", "driving", "flight", "ferry", "bus", "other"] as const;
export type TransferMode = (typeof transferModes)[number];

const cityTypes = new Set(["locality", "postal_town", "administrative_area_level_3"]);
const regionTypes = new Set(["administrative_area_level_1", "administrative_area_level_2", "archipelago", "colloquial_area"]);

export function classifyGeographicScope(types: string[] | null | undefined): Exclude<GeographicScopeKind, "unknown"> | null {
  const normalizedTypes = types ?? [];

  if (normalizedTypes.includes("country")) return "country";
  if (normalizedTypes.some((type) => cityTypes.has(type))) return "city";
  if (normalizedTypes.some((type) => regionTypes.has(type))) return "region";
  return null;
}

export function getMaximumBaseCount(dayCount: number) {
  if (dayCount <= 3) return 1;
  if (dayCount <= 6) return 2;
  if (dayCount <= 10) return 3;
  if (dayCount <= 14) return 4;
  return 5;
}

export function getPlanningMode(baseCount: number): PlanningMode {
  return baseCount > 1 ? "multi_base" : "single_base";
}

export function isMultiScopeItinerariesEnabled() {
  return process.env.MULTI_SCOPE_ITINERARIES_ENABLED !== "false";
}
