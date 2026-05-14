const maxMvpDays = 10;

export function getItineraryDayCount(startDate?: string, endDate?: string) {
  if (!startDate || !endDate) {
    return 1;
  }

  const start = new Date(`${startDate}T00:00:00.000Z`);
  const end = new Date(`${endDate}T00:00:00.000Z`);
  const diff = end.getTime() - start.getTime();
  const days = Math.floor(diff / 86_400_000) + 1;

  return Math.min(Math.max(days, 1), maxMvpDays);
}

export function addDays(date: string, days: number) {
  const value = new Date(`${date}T00:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}
