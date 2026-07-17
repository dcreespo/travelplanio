"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useMemo, useOptimistic, useState } from "react";
import {
  Calendar,
  ChevronRight,
  Clock,
  CreditCard,
  FilePlus2,
  Globe,
  Heart,
  MoreHorizontal,
  Plus,
  Search,
  Sparkles,
  TicketCheck,
  Trash2,
  Users,
  X,
} from "lucide-react";

import { DatePickerField } from "@/components/app/date-picker-field";
import { DestinationAutocomplete, type SelectedDestination } from "@/components/app/destination-autocomplete";
import { GenerationOverlay } from "@/components/app/generation-overlay";
import { ItineraryBaseSelector, serializeItineraryBases, type SelectedItineraryBase } from "@/components/app/itinerary-base-selector";
import { AnalyticsIdentify } from "@/app/providers";
import { CollaborationModal } from "@/components/itinerary/v0-itinerary-shell";
import { AccountControls } from "@/components/navigation/account-controls";
import { PhotoAttribution, PlaceImage } from "@/components/travel/place-image";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { startProCheckoutAction, startTripPassCheckoutAction } from "@/lib/billing/actions";
import { analyticsEvents, trackEvent } from "@/lib/analytics/client";
import { getMaxInclusiveEndDate, getRequestedItineraryDayCount } from "@/lib/itinerary/dates";
import { getMaximumBaseCount } from "@/lib/itinerary/geography";
import { createBlankItineraryAction, generateItineraryAction, type GenerateItineraryState } from "@/lib/itinerary/actions";
import { deleteItineraryAction, toggleItineraryFavoriteAction } from "@/lib/itinerary/mutations";

export type TripCardView = {
  id: string;
  title: string;
  destination: string;
  dates: string;
  days: number;
  activities: number;
  image: string;
  heroImage?: {
    id: string;
    provider: "google_places" | "wikimedia" | "unsplash" | "local";
    width: number | null;
    height: number | null;
    attribution_text: string | null;
    attribution_html: string | null;
  } | null;
  createdAtLabel: string;
  isFavorite: boolean;
  accessRole?: "owner" | "editor";
  sharedLabel?: string;
  canDelete?: boolean;
  canFavorite?: boolean;
  canUnlockWithTripPass?: boolean;
  canCollaborate?: boolean;
  tripPassActive?: boolean;
};

type ProfileView = {
  username?: string | null;
  display_name?: string | null;
  email?: string | null;
};

type TabType = "trips" | "create";

const initialGenerationState: GenerateItineraryState = {};

type OptimisticTripAction = { type: "favorite"; itineraryId: string; isFavorite: boolean } | { type: "delete"; itineraryId: string };

export function V0AppShell({
  trips,
  userId,
  profile,
  initialTab = "trips",
  maxDaysPerTrip = 3,
  maxOwnedTrips,
  ownedTripCount,
  isPro = false,
  aiTripGenerationQuota,
}: {
  trips: TripCardView[];
  userId?: string | null;
  profile: ProfileView | null;
  initialTab?: TabType;
  maxDaysPerTrip?: number;
  maxOwnedTrips?: number;
  ownedTripCount?: number;
  isPro?: boolean;
  aiTripGenerationQuota?: { allowed: boolean; used?: number; limit?: number };
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TabType>(initialTab);
  const [searchQuery, setSearchQuery] = useState("");
  const [showDropdown, setShowDropdown] = useState<string | null>(null);
  const [destination, setDestination] = useState("");
  const [selectedDestination, setSelectedDestination] = useState<SelectedDestination | null>(null);
  const [routeChoice, setRouteChoice] = useState<"automatic" | "custom">("automatic");
  const [itineraryBases, setItineraryBases] = useState<SelectedItineraryBase[]>([]);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [showDestinationError, setShowDestinationError] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [collaborateTripId, setCollaborateTripId] = useState<string | null>(null);
  const [collaborationPaywallTripId, setCollaborationPaywallTripId] = useState<string | null>(null);
  const [generationState, generateAction, isGenerating] = useActionState(generateItineraryAction, initialGenerationState);
  const [blankState, createBlankAction, isCreatingBlank] = useActionState(createBlankItineraryAction, initialGenerationState);
  const [dismissedPaywallReason, setDismissedPaywallReason] = useState<GenerateItineraryState["paywallReason"] | null>(null);
  const [localPaywallReason, setLocalPaywallReason] = useState<GenerateItineraryState["paywallReason"] | null>(null);
  const [optimisticTrips, addOptimisticTripAction] = useOptimistic(trips, (currentTrips, action: OptimisticTripAction) => {
    if (action.type === "favorite") {
      return currentTrips.map((trip) => (trip.id === action.itineraryId ? { ...trip, isFavorite: action.isFavorite } : trip));
    }

    return currentTrips.filter((trip) => trip.id !== action.itineraryId);
  });

  const filteredItineraries = useMemo(
    () =>
      optimisticTrips.filter(
        (it) =>
          it.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          it.destination.toLowerCase().includes(searchQuery.toLowerCase()),
      ),
    [searchQuery, optimisticTrips],
  );
  const ownedTripsUsed = ownedTripCount ?? optimisticTrips.filter((trip) => trip.accessRole !== "editor").length;
  const canCreateMoreTrips = typeof maxOwnedTrips !== "number" || ownedTripsUsed < maxOwnedTrips;
  const creationState = generationState.error ? generationState : blankState;
  const isSubmittingCreate = isGenerating || isCreatingBlank;
  const paywallReason = generationState.paywallReason ?? blankState.paywallReason ?? null;
  const visiblePaywallReason = localPaywallReason ?? (paywallReason && dismissedPaywallReason !== paywallReason ? paywallReason : null);

  function navigateToTab(tab: TabType) {
    setActiveTab(tab);
    if (tab === "trips" && typeof window !== "undefined" && window.location.pathname === "/app" && window.location.search) {
      window.history.replaceState(null, "", "/app");
    }
  }

  const dayCount = getRequestedItineraryDayCount(startDate, endDate);
  const today = new Date().toISOString().split("T")[0];
  const maxEndDate = startDate ? getMaxInclusiveEndDate(startDate, maxDaysPerTrip) : undefined;
  const maxBaseCount = getMaximumBaseCount(dayCount);
  const visibleItineraryBases = itineraryBases.slice(0, maxBaseCount);
  const isBroadDestination = selectedDestination?.geographicKind === "region" || selectedDestination?.geographicKind === "country";

  useEffect(() => {
    if (activeTab === "create") {
      trackEvent(analyticsEvents.newTripPageViewed, { surface: "dashboard_create" });
    }
  }, [activeTab]);

  function handleEndDateChange(val: string) {
    if (val && maxEndDate && val > maxEndDate) {
      setEndDate(maxEndDate);
      return;
    }

    setEndDate(val);
  }

  return (
    <div className="min-h-screen bg-background">
      <AnalyticsIdentify userId={userId} properties={{ surface: "dashboard" }} />
      {isGenerating ? <GenerationOverlay destination={selectedDestination?.label ?? destination} /> : null}
      <header className="sticky top-0 z-50 border-b border-border bg-background/95 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between">
            <Link href="/" className="group flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-xl transition-all duration-300 group-hover:scale-110 group-hover:rotate-3">
                {/* eslint-disable-next-line @next/next/no-img-element -- Next exposes the app icon as the favicon/brand mark. */}
                <img src="/icon.svg" alt="" aria-hidden="true" className="size-full object-cover" />
              </div>
              <span className="text-xl font-bold text-foreground">Travelplanio</span>
            </Link>

            <nav className="hidden items-center gap-1 rounded-xl bg-secondary/50 p-1 md:flex">
              {[
                { id: "trips" as TabType, label: "My Trips", icon: Globe },
                { id: "create" as TabType, label: "Create", icon: Plus },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => navigateToTab(tab.id)}
                  className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-all duration-200 ${
                    activeTab === tab.id ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                  }`}
                >
                  <tab.icon className="h-4 w-4" />
                  {tab.label}
                </button>
              ))}
            </nav>

            <div className="flex items-center gap-2">
              <AccountControls profile={profile} isPro={isPro} />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-center gap-1 overflow-x-auto px-4 pb-3 md:hidden">
          {[
            { id: "trips" as TabType, label: "My Trips", icon: Globe },
            { id: "create" as TabType, label: "Create", icon: Plus },
          ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => navigateToTab(tab.id)}
              className={`flex items-center gap-2 whitespace-nowrap rounded-lg px-4 py-2 text-sm font-medium transition-all ${
                activeTab === tab.id ? "bg-primary text-primary-foreground" : "bg-secondary/50 text-muted-foreground"
              }`}
            >
              <tab.icon className="h-4 w-4" />
              {tab.label}
            </button>
          ))}
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {activeTab === "trips" ? (
          <div className="space-y-6">
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <h1 className="text-2xl font-bold text-foreground">My Trips</h1>
                <p className="text-muted-foreground">{optimisticTrips.length} saved itineraries</p>
              </div>
              <div className="relative w-full sm:w-auto">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input placeholder="Search trips..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="w-full border-border bg-secondary pl-10 transition-colors focus:border-primary sm:w-64" />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              <button
                type="button"
                onClick={() => {
                  if (canCreateMoreTrips) setActiveTab("create");
                }}
                disabled={!canCreateMoreTrips}
                className="group flex h-[264px] flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border bg-card p-5 transition-all duration-300 hover:border-primary/50 hover:bg-primary/5 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 transition-all duration-300 group-hover:scale-110 group-hover:bg-primary/20">
                  <Plus className="h-6 w-6 text-primary transition-transform duration-300 group-hover:rotate-90" />
                </div>
                <span className="text-lg font-medium text-foreground transition-colors group-hover:text-primary">{canCreateMoreTrips ? "Create New Trip" : "Trip limit reached"}</span>
                <span className="mt-1 text-center text-sm text-muted-foreground">{canCreateMoreTrips ? "Plan your next adventure" : "Upgrade to create more trips"}</span>
              </button>

              {filteredItineraries.map((itinerary) => (
                <div
                  key={itinerary.id}
                  className="group relative flex h-[264px] cursor-pointer flex-col overflow-visible rounded-2xl border border-border bg-card transition-all duration-300 hover:border-primary/50 hover:shadow-xl hover:shadow-primary/5"
                  onClick={() => router.push(`/app/itineraries/${itinerary.id}`)}
                >
                  <div className="relative h-44 shrink-0 overflow-hidden rounded-t-2xl">
                    <PlaceImage image={itinerary.heroImage} alt={itinerary.title} size="hero" className="transition-transform duration-500 group-hover:scale-110" />
                    <div className="absolute inset-0 z-10 bg-gradient-to-t from-black/90 via-black/45 to-black/5" />
                    <PhotoAttribution image={itinerary.heroImage} className="absolute bottom-1 right-2 z-30 max-w-[42%] truncate" />

                    {itinerary.canFavorite !== false ? (
                      <form
                        action={async (formData) => {
                          addOptimisticTripAction({
                            type: "favorite",
                            itineraryId: itinerary.id,
                            isFavorite: !itinerary.isFavorite,
                          });
                          await toggleItineraryFavoriteAction(formData);
                        }}
                        onClick={(e) => e.stopPropagation()}
                        className="absolute right-3 top-3 z-30"
                      >
                        <input type="hidden" name="itineraryId" value={itinerary.id} />
                        <input type="hidden" name="isFavorite" value={String(!itinerary.isFavorite)} />
                        <button
                          type="submit"
                          aria-label={itinerary.isFavorite ? "Remove from favorites" : "Add to favorites"}
                          className={`flex h-9 w-9 items-center justify-center rounded-full backdrop-blur-md transition-all duration-200 ${
                            itinerary.isFavorite ? "bg-red-500/90 text-white" : "bg-black/30 text-white hover:bg-black/50"
                          }`}
                        >
                          <Heart className={`h-4 w-4 ${itinerary.isFavorite ? "fill-current" : ""}`} />
                        </button>
                      </form>
                    ) : itinerary.sharedLabel ? (
                      <span className="absolute right-3 top-3 z-30 rounded-full bg-sky-500/90 px-3 py-1 text-xs font-semibold text-white shadow-sm backdrop-blur-md">
                        {itinerary.sharedLabel}
                      </span>
                    ) : null}

                    <div className="absolute bottom-6 left-3 right-3 z-20 rounded-xl bg-black/35 p-2.5 backdrop-blur-[2px]">
                      <h3 className="line-clamp-2 text-lg font-semibold leading-tight text-white drop-shadow-lg">{itinerary.title}</h3>
                      <p className="mt-1 truncate text-sm text-white/85">{itinerary.destination}</p>
                    </div>
                  </div>

                  {itinerary.accessRole === "owner" || itinerary.canDelete !== false ? (
                  <div className="absolute left-3 top-3 z-50">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setConfirmDeleteId(null);
                        setShowDropdown(showDropdown === itinerary.id ? null : itinerary.id);
                      }}
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-black/30 text-white backdrop-blur-md transition-colors hover:bg-black/50"
                    >
                      <MoreHorizontal className="h-4 w-4" />
                    </button>
                    {showDropdown === itinerary.id ? (
                      <>
                        <button
                          type="button"
                          className="fixed inset-0 z-40 cursor-default"
                          onClick={(e) => {
                            e.stopPropagation();
                            setShowDropdown(null);
                            setConfirmDeleteId(null);
                          }}
                          aria-label="Close trip actions"
                        />
                        <div className="animate-in fade-in slide-in-from-top-2 absolute left-0 top-full z-50 mt-1 w-56 overflow-hidden rounded-xl border border-border bg-card shadow-xl duration-200">
                          {itinerary.accessRole === "owner" ? (
                            <>
                              {itinerary.canUnlockWithTripPass ? (
                                <form action={startTripPassCheckoutAction} onClick={(e) => e.stopPropagation()}>
                                  <input type="hidden" name="itineraryId" value={itinerary.id} />
                                  <button type="submit" className="flex w-full items-center gap-2 whitespace-nowrap px-4 py-2.5 text-sm text-foreground transition-colors hover:bg-secondary">
                                    <CreditCard className="h-4 w-4 shrink-0" />
                                    <span>Unlock with Trip Pass</span>
                                  </button>
                                </form>
                              ) : null}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setShowDropdown(null);
                                  setConfirmDeleteId(null);
                                  if (itinerary.canCollaborate) {
                                    setCollaborateTripId(itinerary.id);
                                  } else {
                                    setCollaborationPaywallTripId(itinerary.id);
                                  }
                                }}
                                className="flex w-full items-center gap-2 whitespace-nowrap px-4 py-2.5 text-sm text-foreground transition-colors hover:bg-secondary"
                              >
                                <Users className="h-4 w-4 shrink-0" />
                                <span>Collaborate</span>
                              </button>
                            </>
                          ) : null}
                          {itinerary.canDelete !== false && confirmDeleteId === itinerary.id ? (
                            <form
                              action={async (formData) => {
                                addOptimisticTripAction({ type: "delete", itineraryId: itinerary.id });
                                setShowDropdown(null);
                                setConfirmDeleteId(null);
                                await deleteItineraryAction(formData);
                              }}
                              onClick={(e) => e.stopPropagation()}
                            >
                              <input type="hidden" name="itineraryId" value={itinerary.id} />
                              <button type="submit" className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm text-red-500 transition-colors hover:bg-red-500/10">
                                <Trash2 className="h-4 w-4" />
                                Confirm delete
                              </button>
                            </form>
                          ) : itinerary.canDelete !== false ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setConfirmDeleteId(itinerary.id);
                              }}
                              className="flex w-full items-center gap-2 px-4 py-2.5 text-sm text-red-500 transition-colors hover:bg-red-500/10"
                            >
                              <Trash2 className="h-4 w-4" />
                              Delete
                            </button>
                          ) : null}
                        </div>
                      </>
                    ) : null}
                  </div>
                  ) : null}

                  <div className="flex flex-1 flex-col justify-between p-3.5">
                    <div className="flex items-center gap-4 text-sm text-muted-foreground">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="h-4 w-4" />
                        {itinerary.dates}
                      </div>
                      {itinerary.sharedLabel ? <span className="rounded-full bg-sky-500/10 px-2 py-0.5 text-xs font-medium text-sky-400">{itinerary.sharedLabel}</span> : null}
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 flex-wrap items-center gap-2">
                        {itinerary.tripPassActive ? (
                          <span className="inline-flex items-center gap-1 rounded-lg border border-primary/25 bg-primary/15 px-2.5 py-1 text-xs font-semibold text-primary">
                            <TicketCheck className="h-3.5 w-3.5" />
                            Trip Pass
                          </span>
                        ) : null}
                        <span className="rounded-lg bg-secondary px-2.5 py-1 text-xs font-medium text-foreground">{itinerary.days} days</span>
                        <span className="rounded-lg bg-secondary px-2.5 py-1 text-xs font-medium text-foreground">{itinerary.activities} stops</span>
                      </div>
                      <div className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
                        <Clock className="h-3 w-3" />
                        {itinerary.createdAtLabel}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {activeTab === "create" ? (
          <div className="mx-auto max-w-2xl">
            <div className="mb-8 text-center">
              <div className="mb-4 inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10">
                <Sparkles className="h-8 w-8 text-primary" />
              </div>
              <h1 className="mb-2 text-2xl font-bold text-foreground">Create New Trip</h1>
              <p className="text-muted-foreground">Let AI plan your perfect itinerary</p>
            </div>

            <form
              action={generateAction}
              onSubmit={(event) => {
                setDismissedPaywallReason(null);
                const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLElement | null;
                const createMode = submitter?.dataset.createMode;

                if (!selectedDestination) {
                  event.preventDefault();
                  setShowDestinationError(true);
                  return;
                }

                if (isBroadDestination && routeChoice === "custom" && visibleItineraryBases.length === 0) {
                  event.preventDefault();
                  setRouteError("Add at least one city base for this trip.");
                  return;
                }

                if (createMode === "blank" && isBroadDestination && routeChoice !== "custom") {
                  event.preventDefault();
                  setRouteError("Choose the city bases before creating a blank regional or country trip.");
                  return;
                }

                if (createMode === "blank") {
                  return;
                }

                trackEvent(analyticsEvents.generateAiItineraryClicked, {
                  surface: "dashboard_create",
                  day_count: dayCount,
                  has_dates: Boolean(startDate || endDate),
                });

                if (aiTripGenerationQuota && !aiTripGenerationQuota.allowed) {
                  event.preventDefault();
                  setLocalPaywallReason("ai_trip_generation_limit");
                  return;
                }

                if (dayCount > maxDaysPerTrip) {
                  event.preventDefault();
                  setLocalPaywallReason("trip_length_limit");
                }
              }}
              className="space-y-6 rounded-2xl border border-border bg-card p-6"
            >
              <input type="hidden" name="destinationKind" value={selectedDestination?.geographicKind ?? ""} />
              <input type="hidden" name="routeChoice" value={isBroadDestination ? routeChoice : "custom"} />
              <input type="hidden" name="itineraryBases" value={serializeItineraryBases(visibleItineraryBases)} />
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Where are you going?</label>
                <div className="relative">
                  <DestinationAutocomplete
                    name="destination"
                    placeIdName="destinationPlaceId"
                    value={destination}
                    onChange={(value) => {
                      setDestination(value);
                      if (showDestinationError) setShowDestinationError(false);
                    }}
                    selectedDestination={selectedDestination}
                    onSelectedDestinationChange={(nextDestination) => {
                      setSelectedDestination(nextDestination);
                      setRouteChoice("automatic");
                      setItineraryBases([]);
                      setRouteError(null);
                      if (nextDestination) setShowDestinationError(false);
                      if (nextDestination) {
                        trackEvent(analyticsEvents.destinationSelected, {
                          surface: "dashboard_create",
                          has_dates: Boolean(startDate || endDate),
                          day_count: dayCount,
                        });
                      }
                    }}
                    invalid={showDestinationError}
                    required
                  />
                </div>
                {showDestinationError ? <p className="text-sm text-destructive">Select a destination from the suggestions to continue.</p> : null}
              </div>

              {isBroadDestination ? (
                <div className="space-y-4 border-y border-border py-5">
                  <div>
                    <h2 className="text-sm font-semibold text-foreground">Plan the route</h2>
                    <p className="mt-1 text-sm text-muted-foreground">Travelplanio can choose a practical route, or you can set the city order.</p>
                  </div>
                  <div className="grid grid-cols-2 rounded-lg bg-secondary p-1" role="group" aria-label="Route planning mode">
                    <button type="button" onClick={() => { setRouteChoice("automatic"); setRouteError(null); }} className={`h-10 rounded-md px-3 text-sm font-medium transition-colors ${routeChoice === "automatic" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>Recommended route</button>
                    <button type="button" onClick={() => { setRouteChoice("custom"); setRouteError(null); }} className={`h-10 rounded-md px-3 text-sm font-medium transition-colors ${routeChoice === "custom" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>Choose cities</button>
                  </div>
                  {routeChoice === "custom" ? <ItineraryBaseSelector bases={visibleItineraryBases} maxBases={maxBaseCount} onChange={(bases) => { setItineraryBases(bases); setRouteError(null); }} /> : <p className="text-sm text-muted-foreground">The route will use up to {maxBaseCount} {maxBaseCount === 1 ? "city" : "cities"} based on your trip length.</p>}
                  {routeError ? <p className="text-sm text-destructive">{routeError}</p> : null}
                </div>
              ) : null}

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-foreground">
                    Start Date <span className="font-normal text-muted-foreground">(optional)</span>
                  </label>
                  <div className="relative">
                    <DatePickerField
                      name="startDate"
                      value={startDate}
                      min={today}
                      onChange={(e) => {
                        setStartDate(e);
                        if (endDate && e && endDate < e) {
                          setEndDate("");
                          return;
                        }
                        if (endDate && e) {
                          const cappedEndDate = getMaxInclusiveEndDate(e, maxDaysPerTrip);
                          if (endDate > cappedEndDate) setEndDate(cappedEndDate);
                        }
                      }}
                      max={endDate || undefined}
                      placeholder="Select start date"
                      label="Select start date"
                      rangeStart={startDate}
                      rangeEnd={endDate}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-foreground">
                    End Date <span className="font-normal text-muted-foreground">(optional)</span>
                  </label>
                  <div className="relative">
                    <DatePickerField name="endDate" value={endDate} min={startDate || today} max={maxEndDate} onChange={handleEndDateChange} placeholder="Select end date" label="Select end date" rangeStart={startDate} rangeEnd={endDate} />
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 rounded-xl border border-primary/20 bg-primary/10 px-4 py-3">
                <Clock className="h-4 w-4 shrink-0 text-primary" />
                <p className="text-sm text-foreground">
                  {startDate && endDate ? (
                    <>
                      Your trip will be <span className="font-semibold text-primary">{dayCount} day{dayCount > 1 ? "s" : ""}</span>.
                      <span className="text-muted-foreground"> AI generation max is {maxDaysPerTrip} days.</span>
                    </>
                  ) : (
                    <>
                      No dates set - a <span className="font-semibold text-primary">1-day</span> itinerary will be created. AI generation max is <span className="font-semibold text-primary">{maxDaysPerTrip} days</span>.
                    </>
                  )}
                </p>
              </div>

              {creationState.error && !paywallReason ? <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">{creationState.error}</p> : null}

              <Button
                data-create-mode="ai"
                className="group h-12 w-full bg-primary text-primary-foreground transition-all duration-300 hover:bg-primary/90 disabled:opacity-50"
                disabled={isSubmittingCreate}
                aria-disabled={!selectedDestination || isSubmittingCreate}
              >
                <Sparkles className="mr-2 h-5 w-5 transition-transform duration-300 group-hover:rotate-12" />
                {isGenerating ? "Generating..." : "Generate AI Itinerary"}
                <ChevronRight className="ml-2 h-5 w-5 transition-transform duration-300 group-hover:translate-x-1" />
              </Button>
              <Button
                type="submit"
                formAction={createBlankAction}
                data-create-mode="blank"
                variant="outline"
                className="h-12 w-full border-primary/30 bg-background/35 hover:bg-primary/10"
                disabled={isSubmittingCreate}
              >
                <FilePlus2 className="mr-2 h-5 w-5" />
                {isCreatingBlank ? "Creating blank trip..." : "Start with a blank itinerary"}
              </Button>
            </form>
          </div>
        ) : null}
      </main>
      {collaborateTripId ? <CollaborationModal itineraryId={collaborateTripId} onClose={() => setCollaborateTripId(null)} /> : null}
      {collaborationPaywallTripId ? <DashboardTripPassPaywallModal itineraryId={collaborationPaywallTripId} onClose={() => setCollaborationPaywallTripId(null)} /> : null}
      {visiblePaywallReason ? (
        <PremiumPaywallModal
          reason={visiblePaywallReason}
          used={visiblePaywallReason === "ai_trip_generation_limit" ? aiTripGenerationQuota?.used ?? generationState.used : generationState.used ?? blankState.used}
          limit={visiblePaywallReason === "ai_trip_generation_limit" ? aiTripGenerationQuota?.limit ?? generationState.limit : generationState.limit ?? blankState.limit}
          isPro={isPro}
          onClose={() => {
            setLocalPaywallReason(null);
            setDismissedPaywallReason(visiblePaywallReason);
          }}
        />
      ) : null}
    </div>
  );
}

function DashboardTripPassPaywallModal({ itineraryId, onClose }: { itineraryId: string; onClose: () => void }) {
  useEffect(() => {
    trackEvent(analyticsEvents.paywallViewed, { surface: "dashboard_collaboration", context: "collaboration" });
  }, []);

  return (
    <div className="fixed inset-0 z-[120] grid place-items-center bg-background/70 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Unlock collaboration">
      <button type="button" className="absolute inset-0 cursor-default" onClick={onClose} aria-label="Close upgrade options" />
      <div className="relative z-10 w-full max-w-2xl rounded-2xl border border-border bg-card p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-primary">Private collaboration</p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-foreground">Unlock collaboration</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">Collaborative editing is available with Trip Pass for this saved itinerary or with Pro across your account.</p>
          </div>
          <Button type="button" variant="ghost" size="icon-sm" onClick={onClose} aria-label="Close">
            <X className="h-4 w-4" />
          </Button>
        </div>
        <div className="mt-5 grid gap-3 md:grid-cols-2">
          <form action={startTripPassCheckoutAction} className="rounded-2xl border border-primary/30 bg-primary/10 p-4">
            <input type="hidden" name="itineraryId" value={itineraryId} />
            <h3 className="text-lg font-semibold text-foreground">Trip Pass</h3>
            <p className="mt-1 text-sm text-muted-foreground">$4.99 one-time for this itinerary, including collaboration.</p>
            <Button type="submit" className="mt-4 h-11 w-full bg-primary text-primary-foreground hover:bg-primary/90">
              Unlock this trip
            </Button>
          </form>
          <div className="rounded-2xl border border-border bg-background/45 p-4">
            <h3 className="text-lg font-semibold text-foreground">Pro</h3>
            <p className="mt-1 text-sm text-muted-foreground">$39.99/year or $4.99/month for account-wide collaboration and premium limits.</p>
            <div className="mt-4 grid gap-2">
              <form action={startProCheckoutAction}>
                <input type="hidden" name="interval" value="yearly" />
                <Button type="submit" className="h-11 w-full">Go Pro yearly</Button>
              </form>
              <form action={startProCheckoutAction}>
                <input type="hidden" name="interval" value="monthly" />
                <Button type="submit" variant="outline" className="h-11 w-full">Go Pro monthly</Button>
              </form>
            </div>
          </div>
        </div>
        <Button type="button" variant="ghost" className="mt-4 w-full text-muted-foreground" onClick={onClose}>
          Continue without upgrading
        </Button>
      </div>
    </div>
  );
}

function formatNextMonthlyResetDate() {
  const now = new Date();
  const resetDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(resetDate);
}

function PremiumPaywallModal({
  reason,
  used,
  limit,
  isPro,
  onClose,
}: {
  reason: NonNullable<GenerateItineraryState["paywallReason"]>;
  used?: number;
  limit?: number;
  isPro: boolean;
  onClose: () => void;
}) {
  useEffect(() => {
    trackEvent(analyticsEvents.paywallViewed, { surface: "dashboard_create", context: reason, is_pro: isPro });
  }, [isPro, reason]);

  const copy: Record<NonNullable<GenerateItineraryState["paywallReason"]>, { title: string; body: string }> = isPro
    ? {
        ai_trip_generation_limit: {
          title: "Monthly AI limit reached",
          body: `You've used your monthly Pro AI itinerary allowance. Your limits reset on ${formatNextMonthlyResetDate()}.`,
        },
        trip_length_limit: {
          title: "Trip length limit reached",
          body: "Pro trips support up to 21 days. Choose a shorter date range or continue manually within the current limit.",
        },
        trip_count_limit: {
          title: "Trip limit reached",
          body: "Your Pro plan supports up to 20 premium trips.",
        },
      }
    : {
        ai_trip_generation_limit: {
          title: "AI trip limit reached",
          body: "You have reached the Free tier AI itinerary limit. Upgrade to Pro for more AI generations, or close this and continue manually with a blank itinerary.",
        },
        trip_length_limit: {
          title: "Trip length limit reached",
          body: "Free trips support up to 3 days. Upgrade to Pro to create longer trips, or continue with Free limits.",
        },
        trip_count_limit: {
          title: "Trip limit reached",
          body: "Free supports up to 5 basic trips. Use Pro for multiple premium trips.",
        },
      };
  const content = copy[reason];
  const showProCard = !isPro;
  const eyebrow = showProCard ? "Upgrade options" : "AI usage limit";
  const usageLabel =
    typeof used === "number" && typeof limit === "number"
      ? reason === "ai_trip_generation_limit"
        ? `${limit}/${limit} AI itineraries used`
        : `${Math.max(used, limit)}/${limit} used`
      : null;

  return (
    <div className="fixed inset-0 z-[120] grid place-items-center bg-background/70 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={content.title}>
      <button type="button" className="absolute inset-0 cursor-default" onClick={onClose} aria-label="Close upgrade options" />
      <div className="relative z-10 w-full max-w-2xl rounded-2xl border border-border bg-card p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-primary">{eyebrow}</p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-foreground">{content.title}</h2>
            {usageLabel ? <p className="mt-2 w-fit rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">{usageLabel}</p> : null}
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{content.body}</p>
          </div>
          <Button type="button" variant="ghost" size="icon-sm" onClick={onClose} aria-label="Close">
            <X className="h-4 w-4" />
          </Button>
        </div>
        {showProCard ? (
          <div className="mt-5 grid gap-3">
            <div className="rounded-2xl border border-primary/30 bg-primary/10 p-4">
              <h3 className="text-lg font-semibold text-foreground">Pro</h3>
              <p className="mt-1 text-sm text-muted-foreground">$39.99/year or $4.99/month for account-wide premium access.</p>
              <div className="mt-4 grid gap-2">
                <form action={startProCheckoutAction}>
                  <input type="hidden" name="interval" value="yearly" />
                  <Button type="submit" className="h-11 w-full">Go Pro yearly</Button>
                </form>
                <form action={startProCheckoutAction}>
                  <input type="hidden" name="interval" value="monthly" />
                  <Button type="submit" variant="outline" className="h-11 w-full">Go Pro monthly</Button>
                </form>
              </div>
            </div>
          </div>
        ) : null}
        <Button type="button" variant="ghost" className="mt-4 w-full text-muted-foreground" onClick={onClose}>
          Continue without upgrading
        </Button>
      </div>
    </div>
  );
}
