"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import { generateItineraryAction, type GenerateItineraryState } from "@/lib/itinerary/actions";
import type { Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";

const initialState: GenerateItineraryState = {};

type ItineraryGenerationFormProps = {
  locale: Locale;
};

export function ItineraryGenerationForm({ locale }: ItineraryGenerationFormProps) {
  const [state, formAction, pending] = useActionState(generateItineraryAction, initialState);
  const dictionary = getDictionary(locale);
  const copy = dictionary.itinerary;

  return (
    <form action={formAction} className="grid gap-5">
      <input type="hidden" name="locale" value={locale} />
      <label className="grid gap-2 text-sm font-medium">
        {copy.destination}
        <input
          className="h-11 rounded-md border bg-background/70 px-3 text-sm outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/30"
          name="destination"
          placeholder={copy.destinationPlaceholder}
          required
          minLength={2}
          maxLength={120}
          autoComplete="off"
        />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-2 text-sm font-medium">
          {copy.startDate}
          <input className="h-11 rounded-md border bg-background/70 px-3 text-sm outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/30" name="startDate" type="date" />
        </label>
        <label className="grid gap-2 text-sm font-medium">
          {copy.endDate}
          <input className="h-11 rounded-md border bg-background/70 px-3 text-sm outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/30" name="endDate" type="date" />
        </label>
      </div>
      <p className="text-sm text-muted-foreground">{copy.datesEmptyHint}</p>
      {state.error ? <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">{state.error}</p> : null}
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? copy.generatingRoute : copy.generateItinerary}
      </Button>
    </form>
  );
}
