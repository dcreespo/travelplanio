import { CalendarDays, Star } from "lucide-react";

import type { Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";

type LandingRoutePreviewProps = {
  locale: Locale;
};

export function LandingRoutePreview({ locale }: LandingRoutePreviewProps) {
  const dictionary = getDictionary(locale);

  return (
    <div id="workspace" className="rounded-lg border bg-card p-3 shadow-2xl shadow-black/10 dark:shadow-black/30">
      <div className="grid min-h-[500px] overflow-hidden rounded-md border bg-background lg:grid-cols-[0.9fr_1.1fr]">
        <div className="border-b bg-card p-4 lg:border-b-0 lg:border-r">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm text-muted-foreground">{dictionary.preview.day}</p>
              <h2 className="mt-1 text-2xl font-semibold tracking-tight">{dictionary.preview.destination}</h2>
            </div>
            <span className="rounded-md bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">{dictionary.preview.private}</span>
          </div>
          <div className="mt-5 grid gap-3">
            {dictionary.preview.stops.map((stop, index) => (
              <div key={stop} className="grid grid-cols-[auto_1fr] gap-3 rounded-md border bg-background/80 p-3">
                <span className="flex size-7 items-center justify-center rounded-md bg-secondary text-xs font-semibold">{index + 1}</span>
                <span className="min-w-0 text-sm text-muted-foreground">{stop}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="relative min-h-[320px] overflow-hidden bg-[linear-gradient(135deg,rgba(20,184,166,0.16),transparent_35%),linear-gradient(45deg,rgba(14,165,233,0.18),transparent_42%),linear-gradient(180deg,var(--muted),var(--background))]">
          <div className="absolute inset-0 opacity-40 [background-image:linear-gradient(var(--border)_1px,transparent_1px),linear-gradient(90deg,var(--border)_1px,transparent_1px)] [background-size:44px_44px]" />
          <div className="absolute left-[14%] top-[18%] h-2 w-[62%] rotate-6 rounded-md bg-primary/35" />
          <div className="absolute left-[28%] top-[45%] h-2 w-[48%] -rotate-12 rounded-md bg-accent/60" />
          {[
            ["1", "left-[18%] top-[22%]"],
            ["2", "left-[44%] top-[32%]"],
            ["3", "left-[67%] top-[27%]"],
            ["4", "left-[52%] top-[55%]"],
            ["5", "left-[27%] top-[66%]"],
          ].map(([label, position]) => (
            <span key={label} className={`absolute ${position} flex size-9 items-center justify-center rounded-md border-2 border-background bg-primary text-sm font-bold text-primary-foreground shadow-lg`}>
              {label}
            </span>
          ))}
          <div className="absolute inset-x-5 bottom-5 rounded-md border bg-background/88 p-4 shadow-xl backdrop-blur">
            <div className="flex items-center gap-2 text-sm font-medium">
              <CalendarDays className="size-4 text-primary" />
              {dictionary.preview.noteTitle}
            </div>
            <p className="mt-1 text-sm text-muted-foreground">{dictionary.preview.noteBody}</p>
          </div>
        </div>
        <div className="col-span-full flex flex-wrap items-center gap-2 border-t bg-card px-4 py-3 text-sm text-muted-foreground">
          {Array.from({ length: 5 }).map((_, index) => (
            <Star key={index} className="size-4 fill-primary text-primary" />
          ))}
          {dictionary.preview.rating}
        </div>
      </div>
    </div>
  );
}
