"use client";

import Link from "next/link";
import { ArrowRight, Route } from "lucide-react";

import { Button } from "@/components/ui/button";
import { analyticsEvents, trackEvent } from "@/lib/analytics/client";

export function CTA() {
  return (
    <section className="px-4 pb-24 pt-12 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl">
        <div className="group relative overflow-hidden rounded-3xl border border-border bg-card p-8 text-center transition-all duration-500 hover:border-primary/30 hover:shadow-2xl hover:shadow-primary/10 sm:p-10 lg:p-12">
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-primary/10 blur-3xl transition-transform duration-700 group-hover:scale-110 group-hover:bg-primary/15" />
            <div className="absolute -bottom-24 -left-24 h-96 w-96 rounded-full bg-primary/5 blur-3xl transition-transform duration-700 group-hover:scale-110 group-hover:bg-primary/10" />
          </div>

          <div className="relative">
            <p className="mb-3 text-sm font-medium text-primary">Start planning</p>

            <h2 className="text-balance mb-4 text-3xl font-bold text-card-foreground transition-colors duration-500 group-hover:text-primary/90 sm:text-4xl md:text-5xl">Ready to plan your next adventure?</h2>
            <p className="mx-auto mb-8 max-w-xl text-lg text-muted-foreground">Create an AI-generated itinerary for one destination, then refine the days, places, and route before your trip.</p>
            <div className="flex flex-col items-center justify-center gap-4 sm:flex-row">
              <Button asChild size="lg" className="btn-bounce bg-primary px-8 py-6 text-base text-primary-foreground transition-all duration-300 hover:bg-primary/90 hover:shadow-xl hover:shadow-primary/30 group/btn">
                <Link href="/new" onClick={() => trackEvent(analyticsEvents.ctaStartPlanningClicked, { surface: "landing_cta", cta: "start_planning_free" })}>
                  Start Planning Free
                  <ArrowRight className="ml-2 h-5 w-5 transition-transform duration-300 group-hover/btn:translate-x-1" />
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg" className="border-border px-8 py-6 text-base text-foreground transition-all duration-300 hover:border-primary/50 hover:bg-secondary group">
                <Link href="/demo/rome" onClick={() => trackEvent(analyticsEvents.viewExampleItineraryClicked, { surface: "landing_cta", cta: "view_example_trip" })}>
                  <Route className="mr-2 h-4 w-4 transition-transform duration-300 group-hover:scale-110" />
                  View example trip
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
