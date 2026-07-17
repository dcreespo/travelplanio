"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, MapPin, Plus, X } from "lucide-react";

import { DestinationAutocomplete, type SelectedDestination } from "@/components/app/destination-autocomplete";
import { Button } from "@/components/ui/button";

export type SelectedItineraryBase = Pick<SelectedDestination, "placeId" | "label" | "secondaryText" | "description" | "sessionToken">;

export function ItineraryBaseSelector({
  bases,
  maxBases,
  onChange,
}: {
  bases: SelectedItineraryBase[];
  maxBases: number;
  onChange: (bases: SelectedItineraryBase[]) => void;
}) {
  const [query, setQuery] = useState("");
  const [selectedCity, setSelectedCity] = useState<SelectedDestination | null>(null);

  function addSelectedCity() {
    if (!selectedCity || bases.some((base) => base.placeId === selectedCity.placeId) || bases.length >= maxBases) return;
    onChange([...bases, selectedCity]);
    setQuery("");
    setSelectedCity(null);
  }

  function move(index: number, direction: -1 | 1) {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= bases.length) return;
    const next = [...bases];
    [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
    onChange(next);
  }

  return (
    <div className="space-y-3">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <DestinationAutocomplete
            value={query}
            onChange={setQuery}
            selectedDestination={selectedCity}
            onSelectedDestinationChange={setSelectedCity}
            searchKind="city"
            placeholder="Add a city base"
          />
        </div>
        <Button type="button" size="icon" className="size-12 shrink-0" onClick={addSelectedCity} disabled={!selectedCity || bases.length >= maxBases} aria-label="Add city base">
          <Plus className="size-4" />
        </Button>
      </div>

      <p className="text-xs text-muted-foreground">Choose up to {maxBases} {maxBases === 1 ? "city" : "cities"} for this trip.</p>

      {bases.length > 0 ? (
        <ol className="divide-y divide-border border-y border-border">
          {bases.map((base, index) => (
            <li key={base.placeId} className="flex min-w-0 items-center gap-3 py-3">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">{index + 1}</span>
              <MapPin className="size-4 shrink-0 text-muted-foreground" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-foreground">{base.label}</span>
                {base.secondaryText ? <span className="block truncate text-xs text-muted-foreground">{base.secondaryText}</span> : null}
              </span>
              <div className="flex shrink-0 items-center gap-1">
                <Button type="button" variant="ghost" size="icon-sm" onClick={() => move(index, -1)} disabled={index === 0} aria-label={`Move ${base.label} earlier`}>
                  <ArrowUp className="size-4" />
                </Button>
                <Button type="button" variant="ghost" size="icon-sm" onClick={() => move(index, 1)} disabled={index === bases.length - 1} aria-label={`Move ${base.label} later`}>
                  <ArrowDown className="size-4" />
                </Button>
                <Button type="button" variant="ghost" size="icon-sm" onClick={() => onChange(bases.filter((item) => item.placeId !== base.placeId))} aria-label={`Remove ${base.label}`}>
                  <X className="size-4" />
                </Button>
              </div>
            </li>
          ))}
        </ol>
      ) : null}
    </div>
  );
}

export function serializeItineraryBases(bases: SelectedItineraryBase[]) {
  return JSON.stringify(
    bases.map((base) => ({
      placeId: base.placeId,
      sessionToken: base.sessionToken ?? "",
    })),
  );
}
