"use client";

import Link from "next/link";
import { ArrowRight, Camera, Clock, Coffee, MapPin, Route, Sparkles, Star, Utensils } from "lucide-react";

import { Button } from "@/components/ui/button";

export function Hero() {
  return (
    <section className="relative overflow-hidden px-4 pb-20 pt-32 sm:px-6 lg:px-8">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute left-1/4 top-1/4 h-96 w-96 animate-pulse rounded-full bg-primary/20 blur-3xl" />
        <div className="absolute bottom-1/4 right-1/4 h-96 w-96 animate-pulse rounded-full bg-primary/10 blur-3xl [animation-delay:1s]" />
      </div>

      <div className="relative mx-auto max-w-6xl text-center">
        <div className="group mb-8 inline-flex cursor-default items-center gap-2 rounded-full border border-border bg-secondary px-4 py-2 transition-all duration-300 hover:border-primary/50 hover:shadow-lg hover:shadow-primary/10">
          <Sparkles className="h-4 w-4 text-primary transition-transform duration-300 group-hover:scale-110 group-hover:rotate-12" />
          <span className="text-sm text-muted-foreground transition-colors group-hover:text-foreground">AI-Powered Travel Planning</span>
        </div>

        <h1 className="text-balance mb-6 text-4xl font-bold tracking-tight text-foreground sm:text-5xl md:text-6xl lg:text-7xl">
          Plan your perfect trip with{" "}
          <span className="relative text-primary">
            AI precision
            <svg className="absolute -bottom-2 left-0 w-full" viewBox="0 0 200 8" fill="none">
              <path d="M2 6C50 2 150 2 198 6" stroke="currentColor" strokeWidth="3" strokeLinecap="round" className="text-primary/50" />
            </svg>
          </span>
        </h1>

        <p className="text-pretty mx-auto mb-10 max-w-2xl text-lg text-muted-foreground sm:text-xl">
          Create structured day plans with morning activities, lunch, afternoon stops, dinner, and a logical route you can edit before sharing.
        </p>

        <div className="flex flex-col items-center justify-center gap-4 sm:flex-row">
          <Button asChild size="lg" className="btn-bounce bg-primary px-8 py-6 text-base text-primary-foreground transition-all duration-300 hover:bg-primary/90 hover:shadow-xl hover:shadow-primary/25 group">
            <Link href="/new">
              Start Planning Free
              <ArrowRight className="ml-2 h-5 w-5 transition-transform duration-300 group-hover:translate-x-1" />
            </Link>
          </Button>
          <Button asChild variant="outline" size="lg" className="border-border px-8 py-6 text-base text-foreground transition-all duration-300 hover:border-primary/50 hover:bg-secondary group">
            <Link href="/demo/rome">
              <Route className="mr-2 h-4 w-4 transition-transform duration-300 group-hover:scale-110" />
              View example trip
            </Link>
          </Button>
        </div>

        <div className="mt-12 flex flex-col items-center gap-4">
          <div className="flex -space-x-3">
            {[
              "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=80&h=80&fit=crop&crop=face",
              "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=80&h=80&fit=crop&crop=face",
              "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=80&h=80&fit=crop&crop=face",
              "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=80&h=80&fit=crop&crop=face",
              "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=80&h=80&fit=crop&crop=face",
            ].map((src, i) => (
              // eslint-disable-next-line @next/next/no-img-element -- Keep exact v0 avatar markup and remote image behavior for visual parity.
              <img key={src} src={src} alt={`Traveler ${i + 1}`} className="h-10 w-10 cursor-pointer rounded-full border-2 border-background object-cover transition-all duration-300 hover:z-10 hover:scale-110 hover:border-primary hover:shadow-lg" />
            ))}
            <div className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-background bg-primary text-xs font-semibold text-primary-foreground transition-all duration-300 hover:z-10 hover:scale-110">+50k</div>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex">
              {[1, 2, 3, 4, 5].map((star) => (
                <Star key={star} className="h-4 w-4 fill-yellow-500 text-yellow-500" />
              ))}
            </div>
            <span className="text-sm text-muted-foreground">
              <span className="font-semibold text-foreground">4.9/5</span> from 2,000+ reviews
            </span>
          </div>
        </div>

        <div className="relative mx-auto mt-16 max-w-4xl">
          <div className="hover-lift overflow-hidden rounded-xl border border-border bg-card shadow-2xl shadow-primary/10">
            <div className="flex items-center gap-2 border-b border-border bg-secondary/50 px-4 py-3">
              <div className="flex gap-1.5">
                <div className="h-3 w-3 rounded-full bg-red-500/80" />
                <div className="h-3 w-3 rounded-full bg-yellow-500/80" />
                <div className="h-3 w-3 rounded-full bg-green-500/80" />
              </div>
              <div className="mx-4 flex-1">
                <div className="mx-auto flex max-w-md items-center gap-2 rounded-md bg-background px-3 py-1.5 text-xs text-muted-foreground">
                  <div className="h-3 w-3 rounded-full bg-green-500" />
                  <span>travelplanio.com/trip/paris-adventure</span>
                </div>
              </div>
            </div>

            <div className="flex h-[400px] bg-background">
              <div className="w-1/2 overflow-hidden border-r border-border">
                <div className="border-b border-border p-4">
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="font-semibold text-foreground">Paris Adventure</h3>
                    <span className="rounded-full bg-primary/10 px-2 py-1 text-xs text-primary">3 Days</span>
                  </div>
                  <p className="text-xs text-muted-foreground">Oct 15 - Oct 17, 2024</p>
                </div>

                <div className="flex gap-1 border-b border-border p-2">
                  <button className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground">Day 1</button>
                  <button className="rounded-md px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-secondary">Day 2</button>
                  <button className="rounded-md px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-secondary">Day 3</button>
                </div>

                <div className="space-y-2 overflow-y-auto p-3">
                  <ItineraryStop time="9:00 AM" title="Eiffel Tower" type="morning" icon={<Camera className="h-3 w-3" />} />
                  <ItineraryStop time="12:30 PM" title="Cafe de Flore" type="lunch" icon={<Coffee className="h-3 w-3" />} />
                  <ItineraryStop time="2:30 PM" title="Louvre Museum" type="afternoon" icon={<MapPin className="h-3 w-3" />} />
                  <ItineraryStop time="7:00 PM" title="Le Jules Verne" type="dinner" icon={<Utensils className="h-3 w-3" />} />
                </div>
              </div>

              <div className="relative w-1/2 bg-[#1a1a2e]">
                <div className="absolute inset-0 overflow-hidden">
                  <svg className="absolute inset-0 h-full w-full opacity-10">
                    <defs>
                      <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
                        <path d="M 40 0 L 0 0 0 40" fill="none" stroke="currentColor" strokeWidth="0.5" className="text-muted-foreground" />
                      </pattern>
                    </defs>
                    <rect width="100%" height="100%" fill="url(#grid)" />
                  </svg>
                  <svg className="absolute inset-0 h-full w-full">
                    <path d="M 0 200 Q 100 180 200 220 Q 300 260 400 200" fill="none" stroke="oklch(0.5 0.14 214 / 0.3)" strokeWidth="20" strokeLinecap="round" />
                  </svg>
                  <svg className="absolute inset-0 h-full w-full">
                    <path d="M 80 100 L 180 180 L 280 140 L 320 280" fill="none" stroke="oklch(0.5 0.14 214)" strokeWidth="3" strokeDasharray="8,4" strokeLinecap="round" />
                  </svg>
                  <MapMarker x={80} y={100} label="1" color="primary" />
                  <MapMarker x={180} y={180} label="2" color="amber" />
                  <MapMarker x={280} y={140} label="3" color="primary" />
                  <MapMarker x={320} y={280} label="4" color="rose" />
                </div>
                <div className="absolute bottom-4 right-4 flex flex-col gap-2">
                  <button className="flex h-8 w-8 items-center justify-center rounded-md border border-border bg-card text-sm font-medium text-foreground transition-colors hover:bg-secondary">+</button>
                  <button className="flex h-8 w-8 items-center justify-center rounded-md border border-border bg-card text-sm font-medium text-foreground transition-colors hover:bg-secondary">-</button>
                </div>
              </div>
            </div>
          </div>

          <div className="hover-lift absolute -left-4 top-1/4 hidden rounded-lg border border-border bg-card p-3 shadow-lg lg:block">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10">
                <Sparkles className="h-4 w-4 text-primary" />
              </div>
              <div>
                <p className="text-xs font-medium text-foreground">AI Suggested</p>
                <p className="text-xs text-muted-foreground">Best route found</p>
              </div>
            </div>
          </div>

          <div className="hover-lift absolute -right-4 top-1/3 hidden rounded-lg border border-border bg-card p-3 shadow-lg lg:block">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-primary" />
              <div>
                <p className="text-xs font-medium text-foreground">2h 45m saved</p>
                <p className="text-xs text-muted-foreground">Optimized timing</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function ItineraryStop({ time, title, type, icon }: { time: string; title: string; type: string; icon: React.ReactNode }) {
  const colors = {
    morning: "bg-amber-500/10 text-amber-500 border-amber-500/20",
    lunch: "bg-orange-500/10 text-orange-500 border-orange-500/20",
    afternoon: "bg-primary/10 text-primary border-primary/20",
    dinner: "bg-rose-500/10 text-rose-500 border-rose-500/20",
  };

  return (
    <div className="group flex cursor-pointer items-center gap-3 rounded-lg p-2 transition-colors hover:bg-secondary/50">
      <div className={`flex h-8 w-8 items-center justify-center rounded-full border ${colors[type as keyof typeof colors]}`}>{icon}</div>
      <div className="min-w-0 flex-1 text-left">
        <p className="truncate text-sm font-medium text-foreground transition-colors group-hover:text-primary">{title}</p>
        <p className="text-xs text-muted-foreground">{time}</p>
      </div>
    </div>
  );
}

function MapMarker({ x, y, label, color }: { x: number; y: number; label: string; color: string }) {
  const colorClasses = {
    primary: "bg-primary text-primary-foreground",
    amber: "bg-amber-500 text-white",
    rose: "bg-rose-500 text-white",
  };

  return (
    <div className="absolute flex flex-col items-center" style={{ left: x, top: y, transform: "translate(-50%, -100%)" }}>
      <div className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold shadow-lg ${colorClasses[color as keyof typeof colorClasses]}`}>{label}</div>
      <div className={`-mt-1 h-2 w-2 rotate-45 ${colorClasses[color as keyof typeof colorClasses].split(" ")[0]}`} />
    </div>
  );
}
