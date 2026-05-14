"use client";

import { CalendarDays, MapPin, MapPinned, PanelsTopLeft } from "lucide-react";
import { useState } from "react";

import { EditableActivityList } from "@/components/itinerary/editable-activity-list";
import { ItineraryMap } from "@/components/itinerary/itinerary-map";
import { ReadonlyActivityList } from "@/components/itinerary/readonly-activity-list";
import type { ItineraryComponentProps } from "@/components/itinerary/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getDictionary } from "@/lib/i18n/dictionaries";

function ItineraryPanel({ itinerary, locale, readonly = false }: ItineraryComponentProps) {
  const copy = getDictionary(locale).itinerary;

  return (
    <div className="grid min-w-0 gap-4">
      {readonly ? <div className="rounded-lg border bg-card p-4 text-sm text-muted-foreground">{copy.readonlyBanner}</div> : null}
      {itinerary.days.map((day) => (
        <Card key={day.id} className="overflow-hidden">
          <CardHeader>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <CardDescription>{day.date ? day.date : `${copy.day} ${day.day_number}`}</CardDescription>
                <CardTitle className="mt-1 text-xl">{day.title ?? `${copy.day} ${day.day_number}`}</CardTitle>
              </div>
              <span className="rounded-md bg-secondary px-2.5 py-1 text-xs font-medium text-secondary-foreground">{copy.day} {day.day_number}</span>
            </div>
            {day.summary ? <CardDescription>{day.summary}</CardDescription> : null}
          </CardHeader>
          <CardContent>
            {readonly ? (
              <ReadonlyActivityList activities={day.activities} locale={locale} />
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
  const copy = getDictionary(locale).itinerary;

  return (
    <div className="grid min-w-0 gap-6">
      <div className="flex min-w-0 flex-wrap items-center gap-3 rounded-lg border bg-card px-4 py-3 text-sm text-muted-foreground shadow-sm">
        <span className="inline-flex items-center gap-2">
          <MapPin className="size-4" />
          {itinerary.destination}
        </span>
        {itinerary.start_date || itinerary.end_date ? (
          <span className="inline-flex items-center gap-2">
            <CalendarDays className="size-4" />
            {[itinerary.start_date, itinerary.end_date].filter(Boolean).join(` ${copy.to} `)}
          </span>
        ) : null}
      </div>

      <div className="grid grid-cols-2 gap-2 rounded-lg border bg-card p-1 lg:hidden">
        <button className={`inline-flex items-center justify-center gap-2 rounded-md px-3 py-2 text-sm transition ${activeView === "itinerary" ? "bg-secondary text-secondary-foreground" : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"}`} type="button" onClick={() => setActiveView("itinerary")}>
          <PanelsTopLeft className="size-4" />
          {copy.itinerary}
        </button>
        <button className={`inline-flex items-center justify-center gap-2 rounded-md px-3 py-2 text-sm transition ${activeView === "map" ? "bg-secondary text-secondary-foreground" : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"}`} type="button" onClick={() => setActiveView("map")}>
          <MapPinned className="size-4" />
          {copy.map}
        </button>
      </div>

      <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,0.92fr)_minmax(360px,1.08fr)] xl:grid-cols-[minmax(0,0.92fr)_minmax(420px,1.08fr)]">
        <div className={activeView === "itinerary" ? "min-w-0" : "hidden min-w-0 lg:block"}>
          <ItineraryPanel itinerary={itinerary} locale={locale} readonly={readonly} />
        </div>
        <div className={activeView === "map" ? "min-w-0" : "hidden min-w-0 lg:block"}>
          <ItineraryMap itinerary={itinerary} locale={locale} />
        </div>
      </div>
    </div>
  );
}
