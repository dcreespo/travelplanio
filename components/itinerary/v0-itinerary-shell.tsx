"use client";

import Link from "next/link";
import { useOptimistic, useState } from "react";
import {
  Calendar,
  Check,
  ChevronLeft,
  Clock,
  Copy,
  ExternalLink,
  Globe,
  Heart,
  Lock,
  MapPin,
  Moon,
  MoreHorizontal,
  Navigation,
  Plus,
  Share2,
  Sun,
  Sunset,
  Trash2,
  Users,
  UtensilsCrossed,
} from "lucide-react";

import { ItineraryMap } from "@/components/itinerary/itinerary-map";
import type { ItineraryActivity, ItineraryViewModel } from "@/components/itinerary/types";
import { defaultTravelImageSrc } from "@/components/travel/default-travel-image";
import { Button } from "@/components/ui/button";
import { deleteItineraryAction, toggleItineraryFavoriteAction, updateShareAction } from "@/lib/itinerary/mutations";

type StopType = "morning" | "lunch" | "afternoon" | "dinner";

const STOP_CONFIG: Record<StopType, { label: string; icon: React.ElementType; color: string; bgColor: string }> = {
  morning: { label: "Morning", icon: Sun, color: "text-amber-500", bgColor: "bg-amber-500" },
  lunch: { label: "Lunch", icon: UtensilsCrossed, color: "text-emerald-500", bgColor: "bg-emerald-500" },
  afternoon: { label: "Afternoon", icon: Sunset, color: "text-blue-500", bgColor: "bg-blue-500" },
  dinner: { label: "Dinner", icon: Moon, color: "text-violet-500", bgColor: "bg-violet-500" },
};

function getStopType(activity: ItineraryActivity): StopType {
  if (activity.time_slot === "lunch" || activity.time_slot === "dinner") return activity.time_slot;
  if (activity.time_slot === "morning") return "morning";
  return "afternoon";
}

function formatDate(date: string | null, fallbackDay: number) {
  if (!date) return `Day ${fallbackDay}`;
  return new Intl.DateTimeFormat("en", { weekday: "short", month: "short", day: "numeric" }).format(new Date(date));
}

function formatMetaDates(itinerary: ItineraryViewModel) {
  const formatter = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" });
  if (itinerary.start_date && itinerary.end_date && itinerary.start_date !== itinerary.end_date) {
    return `${formatter.format(new Date(itinerary.start_date))} - ${formatter.format(new Date(itinerary.end_date))}`;
  }
  if (itinerary.start_date || itinerary.end_date) {
    return formatter.format(new Date(itinerary.start_date ?? itinerary.end_date ?? ""));
  }
  return "Flexible dates";
}

export function V0ItineraryShell({ itinerary, readonly = false }: { itinerary: ItineraryViewModel; readonly?: boolean }) {
  const [activeDay, setActiveDay] = useState(0);
  const [activeStop, setActiveStop] = useState<number | null>(null);
  const [linkCopied, setLinkCopied] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [optimisticFavorite, setOptimisticFavorite] = useOptimistic(itinerary.is_favorite, (_current, next: boolean) => next);
  const [optimisticDeleting, setOptimisticDeleting] = useOptimistic(false, (_current, next: boolean) => next);

  const sortedDays = [...itinerary.days].sort((a, b) => a.sort_order - b.sort_order || a.day_number - b.day_number);
  const currentDay = sortedDays[activeDay] ?? sortedDays[0];
  const stops = currentDay ? [...currentDay.activities].sort((a, b) => a.sort_order - b.sort_order) : [];

  function handleCopyLink() {
    navigator.clipboard.writeText(window.location.href);
    setLinkCopied(true);
    setTimeout(() => setLinkCopied(false), 2000);
  }

  return (
    <div className="flex h-screen flex-col bg-background">
      <header className="sticky top-0 z-30 shrink-0 border-b border-border bg-background/95 backdrop-blur-sm">
        <div className="flex h-14 items-center justify-between px-4 lg:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Link href="/app" className="flex shrink-0 items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground">
              <ChevronLeft className="h-4 w-4" />
              <span className="hidden sm:inline">My Trips</span>
            </Link>

            <div className="hidden h-4 w-px bg-border sm:block" />

            <div className="flex min-w-0 items-center gap-2">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                <MapPin className="h-4 w-4 text-primary" />
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-sm font-semibold text-foreground">{itinerary.title}</h1>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="truncate">{itinerary.destination}</span>
                  <span className="hidden sm:inline">-</span>
                  <span className="hidden items-center gap-1 sm:flex">
                    <Calendar className="h-3 w-3" />
                    {formatMetaDates(itinerary)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 sm:gap-2">
            {!readonly ? (
              <form
                action={async (formData) => {
                  setOptimisticFavorite(!optimisticFavorite);
                  await toggleItineraryFavoriteAction(formData);
                }}
              >
                <input type="hidden" name="itineraryId" value={itinerary.id} />
                <input type="hidden" name="isFavorite" value={String(!optimisticFavorite)} />
                <Button
                  type="submit"
                  variant="ghost"
                  size="sm"
                  className={`transition-colors ${optimisticFavorite ? "text-red-500 hover:text-red-600" : "text-muted-foreground hover:text-foreground"}`}
                >
                  <Heart className={`h-4 w-4 ${optimisticFavorite ? "fill-current" : ""}`} />
                  <span className="ml-1.5 hidden sm:inline">Favorite</span>
                </Button>
              </form>
            ) : null}

            <details className="group relative">
              <summary className="flex cursor-pointer list-none items-center rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground [&::-webkit-details-marker]:hidden">
                <Share2 className="h-4 w-4" />
                <span className="ml-1.5 hidden sm:inline">Share</span>
              </summary>
              <div className="absolute right-0 top-full z-50 mt-2 w-64 rounded-xl border border-border bg-card p-1 shadow-xl">
                <div className="px-3 py-2">
                  <p className="mb-1 text-sm font-medium">Share this trip</p>
                  <p className="text-xs text-muted-foreground">{itinerary.is_public ? "Anyone with the link can view" : "Only you can view this trip"}</p>
                </div>
                <div className="h-px bg-border" />
                {!readonly ? (
                  <form action={updateShareAction} className="px-3 py-2">
                    <input type="hidden" name="itineraryId" value={itinerary.id} />
                    <div className="grid grid-cols-2 gap-2">
                      <Button type="submit" size="sm" variant={itinerary.is_public ? "outline" : "secondary"} name="visibility" value="private">
                        <Lock className="h-4 w-4" />
                        Private
                      </Button>
                      <Button type="submit" size="sm" variant={itinerary.is_public ? "secondary" : "outline"} name="visibility" value="public">
                        <Globe className="h-4 w-4" />
                        Public
                      </Button>
                    </div>
                  </form>
                ) : null}
                <div className="h-px bg-border" />
                <button type="button" onClick={handleCopyLink} className="flex w-full cursor-pointer items-center rounded-md px-3 py-2 text-sm transition-colors hover:bg-secondary">
                  {linkCopied ? <Check className="mr-2 h-4 w-4 text-emerald-500" /> : <Copy className="mr-2 h-4 w-4" />}
                  {linkCopied ? "Link copied!" : "Copy link"}
                </button>
                <Link href={`/itineraries/${itinerary.id}`} className="flex cursor-pointer items-center rounded-md px-3 py-2 text-sm transition-colors hover:bg-secondary">
                  <ExternalLink className="mr-2 h-4 w-4" />
                  Open in new tab
                </Link>
              </div>
            </details>

            {!readonly ? (
              <details className="group relative">
                <summary className="flex cursor-pointer list-none items-center rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground [&::-webkit-details-marker]:hidden">
                  <MoreHorizontal className="h-4 w-4" />
                </summary>
                <div className="absolute right-0 top-full z-50 mt-2 w-56 rounded-xl border border-border bg-card p-1 shadow-xl">
                  <button type="button" className="flex w-full cursor-pointer items-center rounded-md px-3 py-2 text-sm transition-colors hover:bg-secondary">
                    <Copy className="mr-2 h-4 w-4" />
                    Duplicate trip
                  </button>
                  <button type="button" className="flex w-full cursor-pointer items-center rounded-md px-3 py-2 text-sm transition-colors hover:bg-secondary">
                    <Users className="mr-2 h-4 w-4" />
                    Invite collaborators
                  </button>
                  <div className="h-px bg-border" />
                  {confirmDelete ? (
                    <form
                      action={async (formData) => {
                        setOptimisticDeleting(true);
                        await deleteItineraryAction(formData);
                      }}
                    >
                      <input type="hidden" name="itineraryId" value={itinerary.id} />
                      <input type="hidden" name="redirectTo" value="/app" />
                      <button
                        type="submit"
                        className="flex w-full cursor-pointer items-center rounded-md px-3 py-2 text-sm text-red-500 transition-colors hover:bg-red-500/10 disabled:cursor-wait disabled:opacity-70"
                        disabled={optimisticDeleting}
                      >
                        <Trash2 className="mr-2 h-4 w-4" />
                        {optimisticDeleting ? "Deleting..." : "Confirm delete"}
                      </button>
                    </form>
                  ) : (
                    <button type="button" onClick={() => setConfirmDelete(true)} className="flex w-full cursor-pointer items-center rounded-md px-3 py-2 text-sm text-red-500 transition-colors hover:bg-red-500/10">
                      <Trash2 className="mr-2 h-4 w-4" />
                      Delete trip
                    </button>
                  )}
                </div>
              </details>
            ) : null}
          </div>
        </div>

        <div className="scrollbar-hide flex items-center gap-1 overflow-x-auto px-4 pb-2 lg:px-6">
          {sortedDays.map((day, idx) => {
            const isActive = activeDay === idx;
            return (
              <button
                key={day.id}
                type="button"
                onClick={() => {
                  setActiveDay(idx);
                  setActiveStop(null);
                }}
                className={`shrink-0 rounded-lg px-4 py-2 text-sm font-medium transition-all duration-200 ${
                  isActive ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                }`}
              >
                Day {day.day_number}
                <span className={`ml-2 text-xs ${isActive ? "text-primary-foreground/70" : "text-muted-foreground"}`}>{formatDate(day.date, day.day_number).split(", ")[0]}</span>
              </button>
            );
          })}
          {!readonly ? (
            <button type="button" className="flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-primary/5 hover:text-primary">
              <Plus className="h-4 w-4" />
              Add Day
            </button>
          ) : null}
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        <div className="flex w-full flex-col overflow-hidden border-r border-border bg-background lg:w-[480px] xl:w-[520px]">
          <div className="shrink-0 border-b border-border bg-secondary/30 px-4 py-3 lg:px-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-foreground">{currentDay?.title || `Day ${currentDay?.day_number ?? 1}`}</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {formatDate(currentDay?.date ?? null, currentDay?.day_number ?? 1)} - {stops.length} stops
                </p>
              </div>
              <div className="flex items-center gap-2">
                {Object.entries(STOP_CONFIG).map(([type, cfg]) => {
                  const count = stops.filter((stop) => getStopType(stop) === type).length;
                  if (count === 0) return null;
                  return (
                    <div key={type} className="flex items-center gap-1">
                      <div className={`h-2 w-2 rounded-full ${cfg.bgColor}`} />
                      <span className="text-xs text-muted-foreground">{count}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto">
            <div className="space-y-3 p-4 lg:p-5">
              {stops.map((stop, idx) => {
                const cfg = STOP_CONFIG[getStopType(stop)];
                const Icon = cfg.icon;
                const isActive = activeStop === idx;

                return (
                  <div key={stop.id}>
                    <div
                      onClick={() => setActiveStop(idx)}
                      className={`group relative cursor-pointer overflow-hidden rounded-xl border transition-all duration-200 ${
                        isActive ? "border-primary bg-primary/5 shadow-lg shadow-primary/10" : "border-border bg-card hover:border-primary/40 hover:shadow-md"
                      }`}
                    >
                      <div className="relative h-32 overflow-hidden">
                        {/* eslint-disable-next-line @next/next/no-img-element -- v0 itinerary cards use img; default local image is intentional until image enrichment exists. */}
                        <img src={defaultTravelImageSrc} alt={stop.title} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent" />
                        <div className={`absolute left-3 top-3 flex h-7 w-7 items-center justify-center rounded-full ${cfg.bgColor} text-sm font-bold text-white shadow-lg`}>{idx + 1}</div>
                        <div className="absolute right-3 top-3 flex items-center gap-1 rounded-full bg-black/40 px-2 py-1 text-xs text-white backdrop-blur-sm">
                          <Icon className="h-3 w-3" />
                          {cfg.label}
                        </div>
                        <div className="absolute bottom-3 left-3 right-3">
                          <h3 className="text-base font-semibold text-white drop-shadow-lg">{stop.title}</h3>
                        </div>
                      </div>

                      <div className="p-4">
                        {stop.description ? <p className="mb-3 text-sm leading-relaxed text-muted-foreground">{stop.description}</p> : null}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3 text-xs text-muted-foreground">
                            <span className="flex items-center gap-1">
                              <Clock className="h-3.5 w-3.5" />
                              {stop.time_slot}
                            </span>
                            <span className="flex items-center gap-1">
                              <Navigation className="h-3.5 w-3.5" />
                              {stop.estimated_duration_minutes ? `${stop.estimated_duration_minutes}m` : "1h"}
                            </span>
                          </div>
                          <Button variant="ghost" size="sm" className="h-7 px-2 text-xs text-muted-foreground opacity-0 transition-opacity hover:text-primary group-hover:opacity-100">
                            <Navigation className="mr-1 h-3 w-3" />
                            Directions
                          </Button>
                        </div>
                        <div className="mt-2 flex items-start gap-1.5 border-t border-border/50 pt-2">
                          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                          <span className="text-xs text-muted-foreground">{stop.address || stop.place_name || "Address pending"}</span>
                        </div>
                      </div>
                    </div>

                    {idx < stops.length - 1 ? (
                      <div className="flex items-center gap-2 py-2 pl-8">
                        <div className="h-px flex-1 bg-border" />
                        <span className="bg-background px-2 text-xs text-muted-foreground">~15 min</span>
                        <div className="h-px flex-1 bg-border" />
                      </div>
                    ) : null}
                  </div>
                );
              })}

              {!readonly ? (
                <button type="button" className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border py-4 text-sm text-muted-foreground transition-all duration-200 hover:border-primary/50 hover:bg-primary/5 hover:text-primary">
                  <Plus className="h-4 w-4" />
                  Add a stop
                </button>
              ) : null}
            </div>
          </div>
        </div>

        <div className="hidden flex-1 flex-col bg-secondary/20 lg:flex">
          <div className="relative flex-1">
            <ItineraryMap itinerary={itinerary} />
          </div>
          <div className="flex shrink-0 items-center justify-center gap-6 border-t border-border bg-background py-3">
            {Object.entries(STOP_CONFIG).map(([type, cfg]) => (
              <div key={type} className="flex items-center gap-2">
                <div className={`h-3 w-3 rounded-full ${cfg.bgColor}`} />
                <span className="text-xs text-muted-foreground">{cfg.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
