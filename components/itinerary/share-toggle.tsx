"use client";

import { updateShareAction } from "@/lib/itinerary/mutations";
import type { Locale } from "@/lib/i18n/config";

type ShareToggleProps = {
  itineraryId: string;
  locale: Locale;
  isPublic: boolean;
};

export function ShareToggle({ itineraryId, locale, isPublic }: ShareToggleProps) {
  return (
    <form action={updateShareAction} className="flex items-center gap-3 rounded-full border bg-card px-4 py-2 text-sm">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="itineraryId" value={itineraryId} />
      <label className="flex cursor-pointer items-center gap-2">
        <input className="size-4 accent-current" type="checkbox" name="isPublic" defaultChecked={isPublic} onChange={(event) => event.currentTarget.form?.requestSubmit()} />
        Public sharing
      </label>
    </form>
  );
}
