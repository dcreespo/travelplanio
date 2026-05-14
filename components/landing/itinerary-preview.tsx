"use client";

import { useState } from "react";
import { ChevronRight, Coffee, MapPin, Moon, Sun, UtensilsCrossed } from "lucide-react";

const itinerary = [
  {
    time: "9:00 AM",
    icon: Sun,
    title: "Morning at the Louvre",
    location: "Louvre Museum",
    description: "Start your day at the world's largest art museum. Pro tip: Enter through the Carrousel entrance to skip the main pyramid line.",
  },
  {
    time: "12:30 PM",
    icon: Coffee,
    title: "Lunch in Le Marais",
    location: "Cafe Charlot",
    description: "A charming Parisian bistro known for its croque monsieur and people-watching opportunities.",
  },
  {
    time: "2:30 PM",
    icon: MapPin,
    title: "Afternoon Stroll",
    location: "Ile de la Cite & Notre-Dame",
    description: "Walk along the Seine, explore the historic island, and see Notre-Dame's ongoing restoration.",
  },
  {
    time: "5:00 PM",
    icon: UtensilsCrossed,
    title: "Evening Aperitif",
    location: "Pont des Arts",
    description: "Watch the sunset over Paris with a glass of wine from a nearby wine bar.",
  },
  {
    time: "8:00 PM",
    icon: Moon,
    title: "Dinner Experience",
    location: "Le Comptoir du Pantheon",
    description: "End your day with traditional French cuisine in the Latin Quarter, with views of the Pantheon.",
  },
];

export function ItineraryPreview() {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  return (
    <section className="px-4 py-24 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <div>
            <p className="mb-3 text-sm font-medium text-primary">See it in action</p>
            <h2 className="text-balance mb-4 text-3xl font-bold text-foreground sm:text-4xl">A day in Paris, planned to perfection</h2>
            <p className="mb-8 text-lg text-muted-foreground">
              Here&apos;s an example of what Travelplanio can create for you — a full day itinerary with logical routing, local recommendations, and perfect timing.
            </p>
            <div className="hover-scale group flex cursor-pointer items-center gap-4 rounded-xl border border-border bg-secondary p-4 transition-all duration-300 hover:border-primary/50">
              <div className="shrink-0">
                <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 transition-all duration-300 group-hover:scale-110 group-hover:bg-primary/20">
                  <span className="text-2xl transition-transform duration-300 group-hover:scale-110">🗼</span>
                </div>
              </div>
              <div className="grow">
                <p className="font-medium text-foreground transition-colors group-hover:text-primary">Paris, France</p>
                <p className="text-sm text-muted-foreground">1 day | 5 activities | 8.2 km walking</p>
              </div>
              <ChevronRight className="h-5 w-5 text-muted-foreground transition-all duration-300 group-hover:translate-x-1 group-hover:text-primary" />
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card p-6 shadow-xl transition-all duration-500 hover:border-primary/30 hover:shadow-2xl hover:shadow-primary/5">
            <div className="mb-6 flex items-center justify-between">
              <h3 className="font-semibold text-card-foreground">Day 1 Itinerary</h3>
              <span className="animate-pulse rounded bg-primary/10 px-2 py-1 font-mono text-xs text-primary">AI Generated</span>
            </div>

            <div className="space-y-4">
              {itinerary.map((item, index) => (
                <div
                  key={index}
                  className={`relative -mx-2 flex cursor-pointer gap-4 rounded-lg p-2 transition-all duration-300 ${activeIndex === index ? "bg-primary/5" : "hover:bg-secondary/50"}`}
                  onMouseEnter={() => setActiveIndex(index)}
                  onMouseLeave={() => setActiveIndex(null)}
                >
                  <div className="flex flex-col items-center">
                    <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary transition-all duration-300 ${activeIndex === index ? "scale-110 bg-primary/20 shadow-lg shadow-primary/20" : ""}`}>
                      <item.icon className={`h-5 w-5 text-primary transition-all duration-300 ${activeIndex === index ? "scale-110" : ""}`} />
                    </div>
                    {index < itinerary.length - 1 ? <div className={`mt-2 h-full w-px transition-colors duration-300 ${activeIndex === index ? "bg-primary/50" : "bg-border"}`} /> : null}
                  </div>

                  <div className="pb-6">
                    <p className={`mb-1 font-mono text-xs transition-colors duration-300 ${activeIndex === index ? "text-primary" : "text-muted-foreground"}`}>{item.time}</p>
                    <h4 className={`font-medium transition-colors duration-300 ${activeIndex === index ? "text-primary" : "text-card-foreground"}`}>{item.title}</h4>
                    <p className="text-sm text-primary">{item.location}</p>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{item.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
