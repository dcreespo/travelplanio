export const DEFAULT_MAX_ITINERARY_DAYS = 7;

export function getRequestedItineraryDayCount(startDate?: string, endDate?: string) {
  if (!startDate || !endDate) {
    return 1;
  }

  const start = new Date(`${startDate}T00:00:00.000Z`);
  const end = new Date(`${endDate}T00:00:00.000Z`);
  const diff = end.getTime() - start.getTime();
  const days = Math.floor(diff / 86_400_000) + 1;

  return Math.max(days, 1);
}

export function getItineraryDayCount(startDate?: string, endDate?: string, maxDays = DEFAULT_MAX_ITINERARY_DAYS) {
  return Math.min(getRequestedItineraryDayCount(startDate, endDate), maxDays);
}

export function addDays(date: string, days: number) {
  const value = new Date(`${date}T00:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

export function getMaxInclusiveEndDate(startDate: string, maxDays: number) {
  return addDays(startDate, Math.max(1, maxDays) - 1);
}
