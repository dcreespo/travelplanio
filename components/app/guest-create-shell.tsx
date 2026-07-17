"use client";

import type { FormEvent } from "react";
import { useState } from "react";
import { ChevronRight, Clock, Sparkles } from "lucide-react";

import { DatePickerField } from "@/components/app/date-picker-field";
import { DestinationAutocomplete, type SelectedDestination } from "@/components/app/destination-autocomplete";
import { ItineraryBaseSelector, type SelectedItineraryBase } from "@/components/app/itinerary-base-selector";
import { openAuthModal } from "@/components/auth/auth-modal";
import { Button } from "@/components/ui/button";
import { analyticsEvents, trackEvent } from "@/lib/analytics/client";
import { getMaxInclusiveEndDate, getRequestedItineraryDayCount } from "@/lib/itinerary/dates";
import { getMaximumBaseCount } from "@/lib/itinerary/geography";

export function GuestCreateShell({
  maxDaysPerTrip = 3,
}: {
  maxDaysPerTrip?: number;
}) {
  const [destination, setDestination] = useState("");
  const [selectedDestination, setSelectedDestination] = useState<SelectedDestination | null>(null);
  const [routeChoice, setRouteChoice] = useState<"automatic" | "custom">("automatic");
  const [itineraryBases, setItineraryBases] = useState<SelectedItineraryBase[]>([]);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [showDestinationError, setShowDestinationError] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  function handleEndDateChange(value: string) {
    const maxEndDate = startDate ? getMaxInclusiveEndDate(startDate, maxDaysPerTrip) : undefined;

    if (value && maxEndDate && value > maxEndDate) {
      setEndDate(maxEndDate);
      return;
    }

    setEndDate(value);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedDestination = destination.trim();
    if (!trimmedDestination || !selectedDestination) {
      setShowDestinationError(true);
      return;
    }

    if (isBroadDestination && routeChoice === "custom" && visibleItineraryBases.length === 0) {
      setRouteError("Add at least one city base for this trip.");
      return;
    }

    trackEvent(analyticsEvents.generateAiItineraryClicked, {
      surface: "public_new",
      day_count: dayCount,
      has_dates: Boolean(startDate || endDate),
      auth_state: "anonymous",
    });

    openAuthModal("signup", {
      destination: selectedDestination.description,
      destinationPlaceId: selectedDestination.placeId,
      destinationSessionToken: selectedDestination.sessionToken,
      destinationKind: selectedDestination.geographicKind,
      routeChoice: isBroadDestination ? routeChoice : "custom",
      itineraryBases: visibleItineraryBases,
      startDate,
      endDate,
    });
  }

  const dayCount = getRequestedItineraryDayCount(startDate, endDate);
  const today = new Date().toISOString().split("T")[0];
  const maxEndDate = startDate ? getMaxInclusiveEndDate(startDate, maxDaysPerTrip) : undefined;
  const maxBaseCount = getMaximumBaseCount(dayCount);
  const visibleItineraryBases = itineraryBases.slice(0, maxBaseCount);
  const isBroadDestination = selectedDestination?.geographicKind === "region" || selectedDestination?.geographicKind === "country";

  return (
    <main className="mx-auto max-w-7xl px-4 pb-16 pt-32 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-2xl">
        <div className="mb-8 text-center">
          <div className="mb-4 inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10">
            <Sparkles className="h-8 w-8 text-primary" />
          </div>
          <h1 className="mb-2 text-2xl font-bold text-foreground">Create New Trip</h1>
          <p className="text-muted-foreground">Choose your destination first. You will create an account when you generate the itinerary.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6 rounded-2xl border border-border bg-card p-6 shadow-2xl shadow-primary/5">
          <div className="space-y-2">
            <label className="text-sm font-medium text-foreground">Where are you going?</label>
            <div className="relative">
              <DestinationAutocomplete
                value={destination}
                onChange={(value) => {
                  setDestination(value);
                  if (showDestinationError) setShowDestinationError(false);
                }}
                selectedDestination={selectedDestination}
                onSelectedDestinationChange={(nextDestination) => {
                  setSelectedDestination(nextDestination);
                  setRouteChoice("automatic");
                  setItineraryBases([]);
                  setRouteError(null);
                  if (nextDestination) setShowDestinationError(false);
                  if (nextDestination) {
                    trackEvent(analyticsEvents.destinationSelected, {
                      surface: "public_new",
                      has_dates: Boolean(startDate || endDate),
                      day_count: dayCount,
                      auth_state: "anonymous",
                    });
                  }
                }}
                invalid={showDestinationError}
                required
              />
            </div>
            {showDestinationError ? <p className="text-sm text-destructive">Select a destination from the suggestions to continue.</p> : null}
          </div>

          {isBroadDestination ? (
            <div className="space-y-4 border-y border-border py-5">
              <div>
                <h2 className="text-sm font-semibold text-foreground">Plan the route</h2>
                <p className="mt-1 text-sm text-muted-foreground">Use a recommended route or choose the city order yourself.</p>
              </div>
              <div className="grid grid-cols-2 rounded-lg bg-secondary p-1" role="group" aria-label="Route planning mode">
                <button type="button" onClick={() => { setRouteChoice("automatic"); setRouteError(null); }} className={`h-10 rounded-md px-3 text-sm font-medium transition-colors ${routeChoice === "automatic" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>Recommended route</button>
                <button type="button" onClick={() => { setRouteChoice("custom"); setRouteError(null); }} className={`h-10 rounded-md px-3 text-sm font-medium transition-colors ${routeChoice === "custom" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>Choose cities</button>
              </div>
              {routeChoice === "custom" ? <ItineraryBaseSelector bases={visibleItineraryBases} maxBases={maxBaseCount} onChange={(bases) => { setItineraryBases(bases); setRouteError(null); }} /> : <p className="text-sm text-muted-foreground">Travelplanio will use up to {maxBaseCount} {maxBaseCount === 1 ? "city" : "cities"}.</p>}
              {routeError ? <p className="text-sm text-destructive">{routeError}</p> : null}
            </div>
          ) : null}

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">
                Start Date <span className="font-normal text-muted-foreground">(optional)</span>
              </label>
              <div className="relative">
                <DatePickerField
                  value={startDate}
                  onChange={(value) => {
                    setStartDate(value);
                    if (endDate && value && endDate < value) {
                      setEndDate("");
                      return;
                    }
                    if (endDate && value) {
                      const cappedEndDate = getMaxInclusiveEndDate(value, maxDaysPerTrip);
                      if (endDate > cappedEndDate) setEndDate(cappedEndDate);
                    }
                  }}
                  min={today}
                  max={endDate || undefined}
                  placeholder="Select start date"
                  label="Select start date"
                  rangeStart={startDate}
                  rangeEnd={endDate}
                />
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">
                End Date <span className="font-normal text-muted-foreground">(optional)</span>
              </label>
              <div className="relative">
                <DatePickerField value={endDate} onChange={handleEndDateChange} min={startDate || today} max={maxEndDate} placeholder="Select end date" label="Select end date" rangeStart={startDate} rangeEnd={endDate} />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-primary/20 bg-primary/10 px-4 py-3">
            <Clock className="h-4 w-4 shrink-0 text-primary" />
            <p className="text-sm text-foreground">
              {startDate && endDate ? (
                <>
                  Your trip will be <span className="font-semibold text-primary">{dayCount} day{dayCount > 1 ? "s" : ""}</span>
                  {dayCount === maxDaysPerTrip ? <span className="text-muted-foreground"> (maximum)</span> : null}
                </>
              ) : (
                <>
                  No dates set - a <span className="font-semibold text-primary">1-day</span> itinerary will be generated. Max is <span className="font-semibold text-primary">{maxDaysPerTrip} days</span>.
                </>
              )}
            </p>
          </div>

          <Button
            type="submit"
            className="group h-12 w-full bg-primary text-primary-foreground transition-all duration-300 hover:bg-primary/90 disabled:opacity-50"
            aria-disabled={!selectedDestination}
          >
            <Sparkles className="mr-2 h-5 w-5 transition-transform duration-300 group-hover:rotate-12" />
            Generate AI Itinerary
            <ChevronRight className="ml-2 h-5 w-5 transition-transform duration-300 group-hover:translate-x-1" />
          </Button>
        </form>
      </div>
    </main>
  );
}
