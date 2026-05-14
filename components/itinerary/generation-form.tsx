"use client";

import { useActionState } from "react";

import { generateItineraryAction, type GenerateItineraryState } from "@/lib/itinerary/actions";
import type { Locale } from "@/lib/i18n/config";

const initialState: GenerateItineraryState = {};

type ItineraryGenerationFormProps = {
  locale: Locale;
};

export function ItineraryGenerationForm({ locale }: ItineraryGenerationFormProps) {
  const [state, formAction, pending] = useActionState(generateItineraryAction, initialState);

  return (
    <form action={formAction} className="grid gap-5">
      <input type="hidden" name="locale" value={locale} />
      <label className="grid gap-2 text-sm font-medium">
        Destination
        <input
          className="h-11 rounded-md border bg-background px-3 text-sm outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/30"
          name="destination"
          placeholder="Paris, Tokyo, Mexico City..."
          required
          minLength={2}
          maxLength={120}
          autoComplete="off"
        />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-2 text-sm font-medium">
          Start date optional
          <input className="h-11 rounded-md border bg-background px-3 text-sm outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/30" name="startDate" type="date" />
        </label>
        <label className="grid gap-2 text-sm font-medium">
          End date optional
          <input className="h-11 rounded-md border bg-background px-3 text-sm outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/30" name="endDate" type="date" />
        </label>
      </div>
      <p className="text-sm text-muted-foreground">If you leave dates empty, Travelplanio will generate a focused one-day itinerary.</p>
      {state.error ? <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">{state.error}</p> : null}
      <button
        className="inline-flex h-11 items-center justify-center rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60"
        type="submit"
        disabled={pending}
      >
        {pending ? "Generating route..." : "Generate itinerary"}
      </button>
    </form>
  );
}
