import type { ItineraryActivity } from "@/components/itinerary/types";

type ReadonlyActivityListProps = {
  activities: ItineraryActivity[];
};

export function ReadonlyActivityList({ activities }: ReadonlyActivityListProps) {
  return (
    <div className="grid gap-3">
      {[...activities].sort((a, b) => a.sort_order - b.sort_order).map((activity, index) => (
        <div key={activity.id} className="grid gap-2 rounded-xl border bg-background/70 p-4 sm:grid-cols-[auto_1fr]">
          <span className="flex size-8 items-center justify-center rounded-full bg-secondary text-sm font-medium">{index + 1}</span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-medium">{activity.title}</h3>
              <span className="rounded-full border px-2 py-0.5 text-xs text-muted-foreground">{activity.time_slot}</span>
              {activity.category ? <span className="rounded-full border px-2 py-0.5 text-xs text-muted-foreground">{activity.category}</span> : null}
            </div>
            {activity.description ? <p className="mt-1 text-sm text-muted-foreground">{activity.description}</p> : null}
            {activity.place_name ? <p className="mt-2 text-sm text-muted-foreground">{activity.place_name}{activity.address ? `, ${activity.address}` : ""}</p> : null}
          </div>
        </div>
      ))}
    </div>
  );
}
