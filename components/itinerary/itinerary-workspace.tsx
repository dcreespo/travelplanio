"use client";

import { CalendarDays, MapPin } from "lucide-react";
import { useState } from "react";

import { EditableActivityList } from "@/components/itinerary/editable-activity-list";
import { ItineraryMap } from "@/components/itinerary/itinerary-map";
import { ReadonlyActivityList } from "@/components/itinerary/readonly-activity-list";
import type { ItineraryComponentProps } from "@/components/itinerary/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

function ItineraryPanel({ itinerary, locale, readonly = false }: ItineraryComponentProps) {
  return (
    <div className="grid gap-5">
      {readonly ? <div className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">Read-only shared itinerary. Only the owner can edit this plan.</div> : null}
      {itinerary.days.map((day) => (
        <Card key={day.id}>
          <CardHeader>
            <CardDescription>{day.date ? day.date : `Day ${day.day_number}`}</CardDescription>
            <CardTitle>{day.title ?? `Day ${day.day_number}`}</CardTitle>
            {day.summary ? <CardDescription>{day.summary}</CardDescription> : null}
          </CardHeader>
          <CardContent>
            {readonly ? (
              <ReadonlyActivityList activities={day.activities} />
            ) : (
              <EditableActivityList key={`${day.id}-${day.activities.map((activity) => `${activity.id}:${activity.sort_order}`).join("|")}`} itineraryId={itinerary.id} dayId={day.id} locale={locale} activities={day.activities} />
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export function ItineraryWorkspace({ itinerary, locale, readonly = false }: ItineraryComponentProps) {
  const [activeView, setActiveView] = useState<"itinerary" | "map">("itinerary");

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <MapPin className="size-4" />
          {itinerary.destination}
        </span>
        {itinerary.start_date || itinerary.end_date ? (
          <span className="inline-flex items-center gap-1">
            <CalendarDays className="size-4" />
            {[itinerary.start_date, itinerary.end_date].filter(Boolean).join(" to ")}
          </span>
        ) : null}
      </div>

      <div className="grid grid-cols-2 gap-2 rounded-xl border bg-card p-1 lg:hidden">
        <button className={`rounded-lg px-3 py-2 text-sm ${activeView === "itinerary" ? "bg-secondary text-secondary-foreground" : "text-muted-foreground"}`} type="button" onClick={() => setActiveView("itinerary")}>
          Itinerary
        </button>
        <button className={`rounded-lg px-3 py-2 text-sm ${activeView === "map" ? "bg-secondary text-secondary-foreground" : "text-muted-foreground"}`} type="button" onClick={() => setActiveView("map")}>
          Map
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,0.95fr)_minmax(420px,1.05fr)]">
        <div className={activeView === "itinerary" ? "block" : "hidden lg:block"}>
          <ItineraryPanel itinerary={itinerary} locale={locale} readonly={readonly} />
        </div>
        <div className={activeView === "map" ? "block" : "hidden lg:block"}>
          <ItineraryMap itinerary={itinerary} />
        </div>
      </div>
    </div>
  );
}
