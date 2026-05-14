"use client";

import { Globe2, LockKeyhole } from "lucide-react";

import { Button } from "@/components/ui/button";
import { updateShareAction } from "@/lib/itinerary/mutations";
import type { Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";

type ShareToggleProps = {
  itineraryId: string;
  locale: Locale;
  isPublic: boolean;
};

export function ShareToggle({ itineraryId, locale, isPublic }: ShareToggleProps) {
  const copy = getDictionary(locale).itinerary;

  return (
    <div className="grid w-full gap-3 rounded-lg border bg-background/70 p-3 text-sm shadow-sm sm:min-w-72">
      <div className="flex items-start gap-3">
        <span className="flex size-9 items-center justify-center rounded-md bg-secondary text-secondary-foreground">
          {isPublic ? <Globe2 className="size-4" /> : <LockKeyhole className="size-4" />}
        </span>
        <div>
          <p className="font-medium">{copy.sharing}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{isPublic ? copy.sharingPublic : copy.sharingPrivate}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <form action={updateShareAction} className="contents">
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="itineraryId" value={itineraryId} />
          <Button type="submit" size="sm" variant={isPublic ? "outline" : "secondary"} className="w-full" name="visibility" value="private">
            <LockKeyhole className="size-4" />
            {copy.private}
          </Button>
          <Button type="submit" size="sm" variant={isPublic ? "secondary" : "outline"} className="w-full" name="visibility" value="public">
            <Globe2 className="size-4" />
            {copy.public}
          </Button>
        </form>
      </div>
    </div>
  );
}
