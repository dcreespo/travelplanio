import type { ItineraryActivity } from "@/components/itinerary/types";
import type { Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";

type ReadonlyActivityListProps = {
  activities: ItineraryActivity[];
  locale: Locale;
};

type ItineraryCopy = ReturnType<typeof getDictionary>["itinerary"];

function getTimeSlotLabel(value: string, copy: ItineraryCopy) {
  const labels: Record<string, string> = {
    morning: copy.morning,
    lunch: copy.lunch,
    afternoon: copy.afternoon,
    dinner: copy.dinner,
  };

  return labels[value] ?? value;
}

export function ReadonlyActivityList({ activities, locale }: ReadonlyActivityListProps) {
  const copy = getDictionary(locale).itinerary;

  return (
    <div className="grid gap-3">
      {[...activities].sort((a, b) => a.sort_order - b.sort_order).map((activity, index) => (
        <div key={activity.id} className="grid gap-3 rounded-lg border bg-background/70 p-4 sm:grid-cols-[auto_1fr]">
          <span className="flex size-8 items-center justify-center rounded-md bg-secondary text-sm font-semibold">{index + 1}</span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-medium">{activity.title}</h3>
              <span className="rounded-md border bg-secondary px-2 py-0.5 text-xs text-secondary-foreground">{getTimeSlotLabel(activity.time_slot, copy)}</span>
              {activity.category ? <span className="rounded-md border px-2 py-0.5 text-xs text-muted-foreground">{activity.category}</span> : null}
            </div>
            {activity.description ? <p className="mt-1 text-sm text-muted-foreground">{activity.description}</p> : null}
            {activity.place_name ? <p className="mt-2 text-sm text-muted-foreground">{activity.place_name}{activity.address ? `, ${activity.address}` : ""}</p> : null}
          </div>
        </div>
      ))}
    </div>
  );
}
