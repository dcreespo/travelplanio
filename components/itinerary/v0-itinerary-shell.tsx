"use client";

import Link from "next/link";
import { Fragment, type HTMLAttributes, type KeyboardEvent, type ReactNode, type UIEvent } from "react";
import { useCallback, useEffect, useId, useMemo, useOptimistic, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleDot,
  GripVertical,
  ExternalLink,
  Globe,
  Heart,
  MapPin,
  MoreVertical,
  Pencil,
  Phone,
  Plus,
  Route,
  Sparkles,
  Star,
  Timer,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";

import { ItineraryMap, isValidMapPoint } from "@/components/itinerary/itinerary-map";
import type { MapPoi, MapPoint } from "@/components/itinerary/map-types";
import type { ItineraryAccessView, ItineraryActivity, ItineraryBillingView, ItineraryDay, ItineraryViewModel } from "@/components/itinerary/types";
import { AnalyticsIdentify } from "@/app/providers";
import { AccountControls } from "@/components/navigation/account-controls";
import { PhotoAttribution, PlaceImage } from "@/components/travel/place-image";
import { Button } from "@/components/ui/button";
import { analyticsEvents, trackEvent } from "@/lib/analytics/client";
import { startProCheckoutAction, startTripPassCheckoutAction } from "@/lib/billing/actions";
import { getLimitsForEntitlement } from "@/lib/billing/plans";
import { formatDestinationLabel } from "@/lib/format/destination";
import { cn } from "@/lib/utils";
import { STOP_NOTES_MAX_LENGTH } from "@/lib/itinerary/notes";
import {
  adjustActivityDetails,
  adjustDayPace,
  applyAiEditRun,
  cancelAiEditRun,
  generateDayTitleDescriptionSuggestions,
  generateTripTitleSuggestions,
  proposeActivityReplacement,
  regenerateDay,
  regenerateTrip,
} from "@/lib/itinerary/ai-edit-actions";
import type { AiEditActionResponse, AiEditRunPreview, ResolvedAiActivity } from "@/lib/itinerary/ai-edit-schemas";
import {
  addItineraryCollaborator,
  listItineraryCollaborators,
  removeItineraryCollaborator,
  searchUsersForCollaboration,
  type CollaborationUserResult,
  type ItineraryCollaboratorView,
} from "@/lib/itinerary/collaboration-actions";
import {
  addActivityAction,
  addPoiToTripAction,
  addDayAction,
  deleteActivityAction,
  deleteDayAction,
  deleteItineraryAction,
  reorderActivitiesAction,
  toggleItineraryFavoriteAction,
  updateActivityNotesAction,
  updateDayAction,
  updateItineraryTitleAction,
} from "@/lib/itinerary/mutations";
import type { ActivityTransferEstimate } from "@/components/itinerary/types";

const CATEGORY_CHIP_CLASS = "inline-flex items-center rounded-full border border-sky-500/30 bg-sky-500/10 px-2.5 py-1 text-xs font-medium text-sky-300";
const SELECTED_MAP_CARD_CLASS =
  "fixed inset-x-0 bottom-0 z-[80] max-h-[82dvh] overflow-y-auto rounded-t-3xl border border-white/10 bg-black/92 p-4 text-white shadow-2xl backdrop-blur-xl md:absolute md:bottom-4 md:left-1/2 md:right-auto md:z-20 md:max-h-[72%] md:w-[calc(100%-2rem)] md:max-w-3xl md:-translate-x-1/2 md:rounded-2xl";

function formatDate(date: string | null, fallbackDay: number) {
  if (!date) return `Day ${fallbackDay}`;
  return new Intl.DateTimeFormat("en", { weekday: "short", month: "short", day: "numeric" }).format(new Date(date));
}

function formatTripDates(itinerary: ItineraryViewModel) {
  const formatter = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" });
  if (itinerary.start_date && itinerary.end_date && itinerary.start_date !== itinerary.end_date) {
    return `${formatter.format(new Date(itinerary.start_date))} - ${formatter.format(new Date(itinerary.end_date))}`;
  }
  if (itinerary.start_date || itinerary.end_date) {
    return formatter.format(new Date(itinerary.start_date ?? itinerary.end_date ?? ""));
  }
  return "Flexible dates";
}

function sortDays(days: ItineraryDay[]) {
  return [...days].sort((a, b) => a.sort_order - b.sort_order || a.day_number - b.day_number);
}

function sortActivities(activities: ItineraryActivity[]) {
  return [...activities].sort((a, b) => a.sort_order - b.sort_order);
}

function formatDurationMinutes(minutes: number, emptyLabel = "0m") {
  if (!minutes) return emptyLabel;
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  if (!hours) return `${remainder}m`;
  return `${hours}h${remainder ? ` ${remainder}m` : ""}`;
}

function buildDayMapPoints(day: ItineraryDay | undefined, activities: ItineraryActivity[]): MapPoint[] {
  if (!day) return [];
  return activities
    .filter((activity) => isValidMapPoint(activity.latitude, activity.longitude))
    .map((activity, index) => ({
      id: `${day.id}-${activity.id}`,
      activityId: activity.id,
      googlePlaceId: activity.google_place_id,
      dayId: day.id,
      label: String(index + 1),
      title: activity.title,
      popupTitle: `Day ${day.day_number} - Stop ${index + 1}\n${activity.title}`,
      longitude: activity.longitude as number,
      latitude: activity.latitude as number,
      timeSlot: activity.time_slot,
      category: activity.category,
    }));
}

function getApproxTransferFallback(from: ItineraryActivity, to: ItineraryActivity): { minutes: number; mode: ActivityTransferEstimate["travel_mode"]; approximate: true } | null {
  if (!isValidMapPoint(from.latitude, from.longitude) || !isValidMapPoint(to.latitude, to.longitude)) {
    return null;
  }

  const earthRadiusKm = 6371;
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
  const fromLat = toRadians(from.latitude as number);
  const toLat = toRadians(to.latitude as number);
  const deltaLat = toRadians((to.latitude as number) - (from.latitude as number));
  const deltaLng = toRadians((to.longitude as number) - (from.longitude as number));
  const haversine = Math.sin(deltaLat / 2) ** 2 + Math.cos(fromLat) * Math.cos(toLat) * Math.sin(deltaLng / 2) ** 2;
  const distanceKm = 2 * earthRadiusKm * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
  const routeFactor = 1.25;
  const routeDistanceKm = distanceKm * routeFactor;
  const walkingMinutes = Math.max(1, Math.round((routeDistanceKm / 4.8) * 60));

  if (walkingMinutes <= 30) {
    return { minutes: walkingMinutes, mode: "walking", approximate: true };
  }

  const transitMinutes = Math.max(8, Math.round((routeDistanceKm / 22) * 60 + 8));
  if (transitMinutes <= 90) {
    return { minutes: transitMinutes, mode: "transit", approximate: true };
  }

  return { minutes: Math.max(10, Math.round((routeDistanceKm / 38) * 60 + 6)), mode: "driving", approximate: true };
}

function getActivityDurationMinutes(activities: ItineraryActivity[]) {
  return activities.reduce((total, activity) => total + (activity.estimated_duration_minutes ?? 0), 0);
}

function getTransferDurationMinutes(activities: ItineraryActivity[], transferEstimates: ActivityTransferEstimate[] = []) {
  void transferEstimates;
  return activities.reduce((total, activity, index) => {
    const nextActivity = activities[index + 1];
    if (!nextActivity) return total;
    return total + (getApproxTransferFallback(activity, nextActivity)?.minutes ?? 0);
  }, 0);
}

function getDayStats(activities: ItineraryActivity[], transferEstimates: ActivityTransferEstimate[] = []) {
  const activityMinutes = getActivityDurationMinutes(activities);
  const transferMinutes = getTransferDurationMinutes(activities, transferEstimates);

  return {
    stops: activities.length,
    totalMinutes: activityMinutes + transferMinutes,
  };
}

function getTransferEstimate(from: ItineraryActivity, to: ItineraryActivity, transferEstimates: ActivityTransferEstimate[] = []) {
  void from;
  void to;
  void transferEstimates;
  return null;
}

function getTransferMinutes(from: ItineraryActivity, to: ItineraryActivity, transferEstimates: ActivityTransferEstimate[] = []) {
  void transferEstimates;
  return getApproxTransferFallback(from, to)?.minutes ?? null;
}

function getTransferMode(from: ItineraryActivity, to: ItineraryActivity, estimate: ActivityTransferEstimate | null) {
  void estimate;
  return getApproxTransferFallback(from, to)?.mode ?? null;
}

function formatStopCount(stops: number) {
  return `${stops} ${stops === 1 ? "stop" : "stops"}`;
}

function formatDayTabMeta(day: ItineraryDay, stats: { stops: number }, baseLabel?: string | null) {
  if (baseLabel) return `${baseLabel} - ${stats.stops}`;
  const dateLabel = day.date ? formatDate(day.date, day.day_number).split(", ")[0] : "Flexible";
  if (!stats.stops) return dateLabel;
  return `${dateLabel} · ${formatStopCount(stats.stops)}`;
}

function formatDaySummaryMeta(day: ItineraryDay | undefined, stats: { stops: number; totalMinutes: number }) {
  if (!day) return "No day selected";
  if (!stats.stops) return "No activities added yet";

  const dateLabel = day.date ? formatDate(day.date, day.day_number) : "Flexible dates";
  return `${dateLabel} - ${formatStopCount(stats.stops)} - approx ${formatDurationMinutes(stats.totalMinutes)}`;
}

function createOptimisticId(prefix: string) {
  return `${prefix}-${typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : Date.now()}`;
}

function addLocalDays(date: string, days: number) {
  const nextDate = new Date(date);
  nextDate.setDate(nextDate.getDate() + days);
  return nextDate.toISOString().slice(0, 10);
}

function activityPatchFromForm(formData: FormData): Partial<ItineraryActivity> {
  const googlePlaceId = String(formData.get("googlePlaceId") ?? "").trim() || null;
  const placeName = String(formData.get("placeName") ?? "").trim();
  const address = String(formData.get("address") ?? "").trim();
  return {
    title: placeName,
    description: address ? `Visit ${placeName} at ${address}.` : `Visit ${placeName}.`,
    category: null,
    notes: null,
    place_name: placeName || null,
    address: address || null,
    google_place_id: googlePlaceId,
    activity_type: "activity",
    time_slot: "afternoon",
    estimated_duration_minutes: null,
  };
}

type AccountProfile = {
  username?: string | null;
  display_name?: string | null;
  email?: string | null;
} | null;

type MapPoiDetails = MapPoi & {
  phone: string | null;
  website: string | null;
  googleMapsUrl: string | null;
  weekdayText: string[];
  photoReference: string | null;
  photoAttributionHtml: string | null;
};

type ActiveAiModal =
  | { scope: "trip" }
  | { scope: "title" }
  | { scope: "day"; dayId: string }
  | { scope: "activity"; activityId: string };

type PremiumPromptContext = "generic" | "day_limit" | "ai_trip_generation" | "ai_edit";

export function V0ItineraryShell({
  itinerary,
  readonly = false,
  access,
  userId,
  accountProfile = null,
  demo = false,
  billing,
  showGenerationFeedback = false,
}: {
  itinerary: ItineraryViewModel;
  readonly?: boolean;
  access?: ItineraryAccessView;
  userId?: string | null;
  initialEditMode?: boolean;
  accountProfile?: AccountProfile;
  demo?: boolean;
  billing?: ItineraryBillingView;
  showGenerationFeedback?: boolean;
}) {
  const router = useRouter();
  const sortedDayModels = useMemo(() => sortDays(itinerary.days), [itinerary.days]);
  const [activeDayId, setActiveDayId] = useState(() => sortedDayModels[0]?.id ?? "");
  const [selectedActivityId, setSelectedActivityId] = useState<string | null>(null);
  const canEditContent = !demo && (access?.canEditContent ?? !readonly);
  const canUseAiActions = !demo && (access?.canUseAiActions ?? canEditContent);
  const canFavorite = !demo && (access?.canFavorite ?? canEditContent);
  const canDeleteTrip = !demo && (access?.canDeleteTrip ?? canEditContent);
  const canManageCollaborators = !demo && (access?.canManageCollaborators ?? canEditContent) && (billing?.canUseCollaboration ?? true);
  const canUnlockTrip = !demo && access?.role === "owner" && billing?.entitlementKind === "free";
  const isCollaborator = access?.role === "editor";
  const isEditing = canEditContent;
  const [shareOpen, setShareOpen] = useState(false);
  const [premiumPromptOpen, setPremiumPromptOpen] = useState(false);
  const [premiumPromptContext, setPremiumPromptContext] = useState<PremiumPromptContext>("generic");
  const [generationFeedbackVisible, setGenerationFeedbackVisible] = useState(showGenerationFeedback && !readonly && !demo);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editingTripTitle, setEditingTripTitle] = useState(false);
  const [draftTripTitle, setDraftTripTitle] = useState(itinerary.title);
  const [editingDay, setEditingDay] = useState(false);
  const [addingActivityAt, setAddingActivityAt] = useState<number | null>(null);
  const [confirmDayDelete, setConfirmDayDelete] = useState(false);
  const [confirmActivityDeleteId, setConfirmActivityDeleteId] = useState<string | null>(null);
  const [selectedPoi, setSelectedPoi] = useState<MapPoi | null>(null);
  const [selectedPoiDetails, setSelectedPoiDetails] = useState<MapPoiDetails | null>(null);
  const [selectedActivityDetails, setSelectedActivityDetails] = useState<MapPoiDetails | null>(null);
  const [isPoiDetailsLoading, setIsPoiDetailsLoading] = useState(false);
  const [isActivityDetailsLoading, setIsActivityDetailsLoading] = useState(false);
  const [isAddingPoi, setIsAddingPoi] = useState(false);
  const [activeAiModal, setActiveAiModal] = useState<ActiveAiModal | null>(null);
  const [optimisticTitle, setOptimisticTitle] = useState(itinerary.title);
  const hasHeaderBanner = generationFeedbackVisible || billing?.entitlementKind === "trip_pass" || demo || readonly;
  const [optimisticDays, setOptimisticDays] = useState<Record<string, Partial<Pick<ItineraryDay, "title" | "summary" | "date">>>>({});
  const [optimisticActivities, setOptimisticActivities] = useState<Record<string, Partial<ItineraryActivity>>>({});
  const [optimisticAddedDays, setOptimisticAddedDays] = useState<ItineraryDay[]>([]);
  const [optimisticDeletedDayIds, setOptimisticDeletedDayIds] = useState<string[]>([]);
  const [optimisticAddedActivities, setOptimisticAddedActivities] = useState<Record<string, ItineraryActivity[]>>({});
  const [optimisticDeletedActivityIds, setOptimisticDeletedActivityIds] = useState<string[]>([]);
  const [draftOrderByDay, setDraftOrderByDay] = useState<Record<string, string[]>>({});
  const [mobileView, setMobileView] = useState<"plan" | "map">("plan");
  const [, startReorderTransition] = useTransition();
  const [optimisticFavorite, setOptimisticFavorite] = useOptimistic(itinerary.is_favorite, (_current, next: boolean) => next);
  const [optimisticDeleting, setOptimisticDeleting] = useOptimistic(false, (_current, next: boolean) => next);
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const itineraryScrollRef = useRef<HTMLDivElement | null>(null);
  const itineraryHeaderRef = useRef<HTMLDivElement | null>(null);
  const dayTabsRef = useRef<HTMLDivElement | null>(null);
  const pendingActiveDayNumberRef = useRef<number | null>(null);
  const [dayTabsOverflow, setDayTabsOverflow] = useState(false);
  const [itineraryHeaderCollapsed, setItineraryHeaderCollapsed] = useState(false);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const itineraryOpenedTrackedRef = useRef(false);
  const generatedFeedbackContext = useMemo(
    () => ({
      dayCount: sortedDayModels.length,
      stopCount: sortedDayModels.reduce((total, day) => total + day.activities.length, 0),
      entitlement: billing?.entitlementKind ?? "unknown",
    }),
    [billing?.entitlementKind, sortedDayModels],
  );

  useEffect(() => {
    if (itineraryOpenedTrackedRef.current) return;
    itineraryOpenedTrackedRef.current = true;
    trackEvent(analyticsEvents.itineraryOpened, {
      surface: demo ? "demo" : "app_itinerary",
      access_role: access?.role ?? "unknown",
      day_count: sortedDayModels.length,
      stop_count: sortedDayModels.reduce((total, day) => total + day.activities.length, 0),
      entitlement: billing?.entitlementKind ?? "unknown",
    });
  }, [access?.role, billing?.entitlementKind, demo, sortedDayModels]);

  function clearGeneratedSearchParam() {
    if (typeof window === "undefined") return;

    const url = new URL(window.location.href);
    if (!url.searchParams.has("generated")) return;
    url.searchParams.delete("generated");
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  }

  function dismissGenerationFeedback() {
    setGenerationFeedbackVisible(false);
    clearGeneratedSearchParam();
  }

  function submitGenerationFeedback(rating: "positive" | "negative") {
    trackEvent(analyticsEvents.aiGenerationFeedbackSubmitted, {
      rating,
      surface: "itinerary_workspace",
      day_count: generatedFeedbackContext.dayCount,
      stop_count: generatedFeedbackContext.stopCount,
      entitlement: generatedFeedbackContext.entitlement,
    });
    dismissGenerationFeedback();
  }

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      if (pendingActiveDayNumberRef.current) {
        const persistedDay = sortedDayModels.find((day) => day.day_number === pendingActiveDayNumberRef.current);
        if (persistedDay) {
          setActiveDayId(persistedDay.id);
          pendingActiveDayNumberRef.current = null;
        }
      }

      setOptimisticAddedDays([]);
      setOptimisticAddedActivities({});
      setOptimisticActivities({});
      setOptimisticDays({});
      setOptimisticDeletedDayIds([]);
      setOptimisticDeletedActivityIds([]);
    });

    return () => window.clearTimeout(timeoutId);
  }, [sortedDayModels]);

  useEffect(() => {
    if (!confirmActivityDeleteId) return;

    function resetActivityDeleteConfirmation(event: PointerEvent) {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (target.closest("[data-activity-delete-confirm], [data-activity-delete-trigger]")) return;
      setConfirmActivityDeleteId(null);
    }

    document.addEventListener("pointerdown", resetActivityDeleteConfirmation, true);
    return () => document.removeEventListener("pointerdown", resetActivityDeleteConfirmation, true);
  }, [confirmActivityDeleteId]);

  const sortedDays = useMemo(
    () =>
      sortDays([
        ...sortedDayModels.filter((day) => !optimisticDeletedDayIds.includes(day.id)).map((day) => ({ ...day, ...optimisticDays[day.id] })),
        ...optimisticAddedDays,
      ]),
    [optimisticAddedDays, optimisticDays, optimisticDeletedDayIds, sortedDayModels],
  );
  const displayDestination = formatDestinationLabel(itinerary.destination);
  const basesById = useMemo(() => new Map((itinerary.bases ?? []).map((base) => [base.id, base])), [itinerary.bases]);
  const showBaseContext = itinerary.destination_kind === "region" || itinerary.destination_kind === "country" || (itinerary.bases?.length ?? 0) > 1;
  const activeDayBase = sortedDays.find((day) => day.id === activeDayId) ?? sortedDays[0];
  const activeDay = activeDayBase;
  const activeBase = activeDay?.base_id ? basesById.get(activeDay.base_id) : null;
  const activityDestination = activeBase?.formatted_address || activeBase?.label || displayDestination;
  const dayEditFormId = activeDay ? `day-edit-${activeDay.id}` : undefined;
  const getEffectiveDayActivities = useCallback((day: ItineraryDay) =>
    sortActivities([
      ...day.activities.filter((activity) => !optimisticDeletedActivityIds.includes(activity.id)),
      ...(optimisticAddedActivities[day.id] ?? []),
    ]).map((activity) => ({ ...activity, ...optimisticActivities[activity.id] })), [optimisticActivities, optimisticAddedActivities, optimisticDeletedActivityIds]);
  const baseActivities = useMemo(() => {
    const persistedActivities = (activeDayBase?.activities ?? []).filter((activity) => !optimisticDeletedActivityIds.includes(activity.id));
    const addedActivities = activeDayBase ? (optimisticAddedActivities[activeDayBase.id] ?? []) : [];
    return sortActivities([...persistedActivities, ...addedActivities]).map((activity) => ({ ...activity, ...optimisticActivities[activity.id] }));
  }, [activeDayBase, optimisticActivities, optimisticAddedActivities, optimisticDeletedActivityIds]);
  const activities = useMemo(() => {
    const draftOrder = activeDay ? draftOrderByDay[activeDay.id] : undefined;
    if (!draftOrder) return baseActivities;
    const byId = new Map(baseActivities.map((activity) => [activity.id, activity]));
    const ordered = draftOrder.map((id) => byId.get(id)).filter((activity): activity is ItineraryActivity => Boolean(activity));
    const missing = baseActivities.filter((activity) => !draftOrder.includes(activity.id));
    return [...ordered, ...missing];
  }, [activeDay, baseActivities, draftOrderByDay]);
  const mapPoints = useMemo(() => buildDayMapPoints(activeDay, activities), [activeDay, activities]);
  const dayStatsById = useMemo(
    () =>
      new Map(
        sortedDays.map((day) => {
          const dayActivities = day.id === activeDay?.id ? activities : getEffectiveDayActivities(day);
          const stats = getDayStats(dayActivities, day.transfer_estimates);
          const baseTransferMinutes = (day.itinerary_transfers ?? []).reduce((total, transfer) => total + (transfer.estimated_duration_minutes ?? 0), 0);
          return [day.id, { ...stats, totalMinutes: stats.totalMinutes + baseTransferMinutes }];
        }),
      ),
    [activeDay?.id, activities, getEffectiveDayActivities, sortedDays],
  );
  const activeDayStats = activeDay ? (dayStatsById.get(activeDay.id) ?? getDayStats(activities, activeDay.transfer_estimates)) : getDayStats([]);
  const tripStats = useMemo(
    () =>
      sortedDays.reduce(
        (stats, day) => {
          const dayStats = dayStatsById.get(day.id) ?? getDayStats([], day.transfer_estimates);
          return {
            days: stats.days + 1,
            stops: stats.stops + dayStats.stops,
            totalMinutes: stats.totalMinutes + dayStats.totalMinutes,
          };
        },
        { days: 0, stops: 0, totalMinutes: 0 },
      ),
    [dayStatsById, sortedDays],
  );
  const selectedActivity = activities.find((activity) => activity.id === selectedActivityId) ?? null;
  const effectiveSelectedActivityId = selectedActivity?.id ?? null;
  const maxDaysPerTrip = billing?.maxDaysPerTrip ?? 7;
  const maxActivitiesPerDay = billing?.maxActivitiesPerDay ?? 12;
  const canAddDay = sortedDays.length < maxDaysPerTrip;
  const canDeleteDay = sortedDays.length > 1;
  const canAddActivity = activities.length < maxActivitiesPerDay;
  const normalizedAddingActivityAt = addingActivityAt === null ? null : Math.min(Math.max(addingActivityAt, 0), activities.length);

  const updateDayTabsOverflow = useCallback(() => {
    const container = dayTabsRef.current;
    setDayTabsOverflow(container ? container.scrollWidth - container.clientWidth > 1 : false);
  }, []);

  useEffect(() => {
    const container = dayTabsRef.current;
    const frameId = window.requestAnimationFrame(updateDayTabsOverflow);

    if (!container) {
      return () => window.cancelAnimationFrame(frameId);
    }

    window.addEventListener("resize", updateDayTabsOverflow);

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(updateDayTabsOverflow);
      resizeObserver.observe(container);
      Array.from(container.children).forEach((child) => resizeObserver?.observe(child));
    }

    return () => {
      window.cancelAnimationFrame(frameId);
      window.removeEventListener("resize", updateDayTabsOverflow);
      resizeObserver?.disconnect();
    };
  }, [activeDay?.id, canAddDay, canUnlockTrip, isEditing, itineraryHeaderCollapsed, readonly, sortedDays.length, updateDayTabsOverflow]);

  useEffect(() => {
    if (!selectedActivity?.google_place_id) {
      const timeoutId = window.setTimeout(() => {
        setSelectedActivityDetails(selectedActivity ? getActivityDetailsFallback(selectedActivity) : null);
        setIsActivityDetailsLoading(false);
      });
      return () => window.clearTimeout(timeoutId);
    }

    let cancelled = false;
    const activity = selectedActivity;

    async function loadSelectedActivityDetails() {
      setSelectedActivityDetails(null);
      setIsActivityDetailsLoading(true);

      try {
        const params = new URLSearchParams({ itineraryId: itinerary.id, placeId: activity.google_place_id ?? "" });
        const response = await fetch(`/api/places/pois?${params.toString()}`);
        const payload = (await response.json()) as { poi?: MapPoiDetails | null };
        if (!cancelled) {
          setSelectedActivityDetails(payload.poi ?? getActivityDetailsFallback(activity));
        }
      } catch {
        if (!cancelled) {
          setSelectedActivityDetails(getActivityDetailsFallback(activity));
        }
      } finally {
        if (!cancelled) {
          setIsActivityDetailsLoading(false);
        }
      }
    }

    loadSelectedActivityDetails();

    return () => {
      cancelled = true;
    };
  }, [itinerary.id, selectedActivity]);

  async function selectPoi(poi: MapPoi) {
    setSelectedActivityId(null);
    setSelectedActivityDetails(null);
    setSelectedPoi(poi);
    setSelectedPoiDetails(null);
    setIsPoiDetailsLoading(true);

    try {
      const params = new URLSearchParams({ itineraryId: itinerary.id, placeId: poi.placeId });
      const response = await fetch(`/api/places/pois?${params.toString()}`);
      const payload = (await response.json()) as { poi?: MapPoiDetails | null };
      setSelectedPoiDetails(payload.poi ?? { ...poi, phone: null, website: null, googleMapsUrl: null, weekdayText: [], photoReference: null, photoAttributionHtml: null });
    } catch {
      setSelectedPoiDetails({ ...poi, phone: null, website: null, googleMapsUrl: null, weekdayText: [], photoReference: null, photoAttributionHtml: null });
    } finally {
      setIsPoiDetailsLoading(false);
    }
  }

  function selectActivity(activityId: string) {
    setSelectedPoi(null);
    setSelectedPoiDetails(null);

    if (selectedActivityId === activityId) {
      setSelectedActivityId(null);
      return;
    }

    setSelectedActivityId(activityId);
    const scrollContainer = itineraryScrollRef.current;
    const card = cardRefs.current[activityId];
    if (!scrollContainer || !card) return;

    const containerRect = scrollContainer.getBoundingClientRect();
    const cardRect = card.getBoundingClientRect();
    const targetTop = scrollContainer.scrollTop + cardRect.top - containerRect.top - 24;

    scrollContainer.scrollTo({
      top: Math.max(0, targetTop),
      behavior: "smooth",
    });
  }

  function persistActivityOrder(dayId: string, activityIds: string[]) {
    startReorderTransition(async () => {
      await reorderActivitiesAction({ itineraryId: itinerary.id, dayId, activityIds });
    });
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!activeDay || !over || active.id === over.id) return;
    const currentIds = activities.map((activity) => activity.id);
    const oldIndex = currentIds.indexOf(String(active.id));
    const newIndex = currentIds.indexOf(String(over.id));
    if (oldIndex < 0 || newIndex < 0) return;
    const nextIds = arrayMove(currentIds, oldIndex, newIndex);
    setDraftOrderByDay((current) => ({ ...current, [activeDay.id]: nextIds }));
    persistActivityOrder(activeDay.id, nextIds);
  }

  async function runAndRefresh(action: (formData: FormData) => Promise<void>, formData: FormData, after?: () => void) {
    await action(formData);
    after?.();
    router.refresh();
  }

  async function saveTripTitle(formData: FormData) {
    const nextTitle = String(formData.get("title") ?? itinerary.title).trim() || itinerary.title;
    if (nextTitle === optimisticTitle.trim()) {
      setDraftTripTitle(optimisticTitle);
      setEditingTripTitle(false);
      return;
    }

    formData.set("title", nextTitle);
    setOptimisticTitle(nextTitle);
    setDraftTripTitle(nextTitle);
    setEditingTripTitle(false);
    await runAndRefresh(updateItineraryTitleAction, formData);
  }

  async function saveDay(formData: FormData) {
    const dayId = String(formData.get("dayId") ?? "");
    setOptimisticDays((current) => ({
      ...current,
      [dayId]: {
        title: String(formData.get("title") ?? "").trim() || null,
        summary: String(formData.get("summary") ?? "").trim() || null,
        date: String(formData.get("date") ?? "").trim() || null,
      },
    }));
    setEditingDay(false);
    await runAndRefresh(updateDayAction, formData);
  }

  async function addDayOptimistically(formData: FormData) {
    if (!canAddDay) return;
    const dayNumber = sortedDays.length + 1;
    const optimisticDay: ItineraryDay = {
      id: createOptimisticId("optimistic-day"),
      day_number: dayNumber,
      date: itinerary.start_date ? addLocalDays(itinerary.start_date, sortedDays.length) : null,
      title: `Day ${dayNumber}`,
      summary: null,
      sort_order: sortedDays.length,
      base_id: sortedDays.at(-1)?.base_id ?? null,
      activities: [],
      transfer_estimates: [],
    };

    setOptimisticAddedDays((current) => [...current, optimisticDay]);
    pendingActiveDayNumberRef.current = dayNumber;
    setActiveDayId(optimisticDay.id);

    await addDayAction(formData);
    router.refresh();
  }

  async function deleteDayOptimistically(formData: FormData, after: () => void) {
    const dayId = String(formData.get("dayId") ?? "");
    const remainingDays = sortedDays.filter((day) => day.id !== dayId);
    setOptimisticDeletedDayIds((current) => [...current, dayId]);
    setOptimisticAddedDays((current) => current.filter((day) => day.id !== dayId));
    setConfirmDayDelete(false);
    after();
    if (activeDay?.id === dayId) {
      setActiveDayId(remainingDays[0]?.id ?? "");
    }

    await deleteDayAction(formData);
    router.refresh();
  }

  async function addActivityOptimistically(formData: FormData, after: () => void) {
    const dayId = String(formData.get("dayId") ?? "");
    const currentActivities = dayId === activeDay?.id ? activities : [];
    if (currentActivities.length >= maxActivitiesPerDay) return;
    const rawInsertPosition = Number(String(formData.get("insertPosition") ?? currentActivities.length));
    const insertPosition = Number.isInteger(rawInsertPosition) ? Math.min(Math.max(rawInsertPosition, 0), currentActivities.length) : currentActivities.length;

    const optimisticActivity: ItineraryActivity = {
      id: createOptimisticId("optimistic-activity"),
      day_id: dayId,
      sort_order: insertPosition,
      latitude: null,
      longitude: null,
      google_place_id: null,
      image: null,
      ...(activityPatchFromForm(formData) as Pick<
        ItineraryActivity,
        "activity_type" | "time_slot" | "title" | "description" | "category" | "notes" | "place_name" | "address" | "estimated_duration_minutes"
      >),
    };

    setOptimisticActivities((current) =>
      Object.fromEntries(
        Object.entries(current).map(([activityId, patch]) => {
          const baseActivity = currentActivities.find((activity) => activity.id === activityId);
          const currentSortOrder = typeof patch.sort_order === "number" ? patch.sort_order : baseActivity?.sort_order;
          if (typeof currentSortOrder !== "number" || currentSortOrder < insertPosition) return [activityId, patch];
          return [activityId, { ...patch, sort_order: currentSortOrder + 1 }];
        }),
      ),
    );
    setOptimisticAddedActivities((current) => {
      const dayActivities = current[dayId] ?? [];
      const shiftedDayActivities = dayActivities.map((activity) => (activity.sort_order >= insertPosition ? { ...activity, sort_order: activity.sort_order + 1 } : activity));
      return { ...current, [dayId]: [...shiftedDayActivities, optimisticActivity] };
    });
    setDraftOrderByDay((current) => {
      const existingOrder = current[dayId] ?? currentActivities.map((activity) => activity.id);
      const nextOrder = [...existingOrder];
      nextOrder.splice(insertPosition, 0, optimisticActivity.id);
      return { ...current, [dayId]: nextOrder };
    });
    setAddingActivityAt(null);
    after();

    await addActivityAction(formData);
    router.refresh();
  }

  async function deleteActivityOptimistically(formData: FormData, after: () => void) {
    const activityId = String(formData.get("activityId") ?? "");
    setOptimisticDeletedActivityIds((current) => [...current, activityId]);
    setOptimisticAddedActivities((current) =>
      Object.fromEntries(Object.entries(current).map(([dayId, dayActivities]) => [dayId, dayActivities.filter((activity) => activity.id !== activityId)])),
    );
    setSelectedActivityId((current) => (current === activityId ? null : current));
    setConfirmActivityDeleteId(null);
    after();

    await deleteActivityAction(formData);
    router.refresh();
  }

  async function saveActivityNotesOptimistically(formData: FormData, after: () => void) {
    const activityId = String(formData.get("activityId") ?? "");
    const notes = String(formData.get("notes") ?? "").trim() || null;

    setOptimisticActivities((current) => ({
      ...current,
      [activityId]: {
        ...current[activityId],
        notes,
      },
    }));
    after();

    await updateActivityNotesAction(formData);
    router.refresh();
  }

  async function addPoiToTrip(formData: FormData) {
    const dayId = String(formData.get("dayId") ?? "");
    setIsAddingPoi(true);
    try {
      await addPoiToTripAction(formData);
      setSelectedPoi(null);
      setSelectedPoiDetails(null);
      if (dayId) {
        setActiveDayId(dayId);
      }
      router.refresh();
    } finally {
      setIsAddingPoi(false);
    }
  }

  function scrollDayTabs(direction: "previous" | "next") {
    const container = dayTabsRef.current;
    if (!container) return;

    const distance = Math.max(180, Math.round(container.clientWidth * 0.7));
    container.scrollBy({
      left: direction === "previous" ? -distance : distance,
      behavior: "smooth",
    });
  }

  function handleItineraryScroll(event: UIEvent<HTMLDivElement>) {
    const scrollTop = event.currentTarget.scrollTop;
    setItineraryHeaderCollapsed((current) => {
      if (current) return scrollTop > 12;
      return scrollTop > 88;
    });
  }

  return (
    <div className="min-h-screen bg-background text-foreground [--edit-banner-height:0px]">
      <AnalyticsIdentify userId={userId} properties={{ surface: "itinerary_workspace" }} />
      <div className="grid min-h-[calc(100dvh-var(--edit-banner-height))] w-full min-w-0 overflow-x-hidden bg-background lg:h-[calc(100dvh-var(--edit-banner-height))] lg:overflow-hidden lg:grid-cols-[minmax(560px,680px)_1fr]">
        <section className={cn("min-w-0 flex flex-col border-r border-border bg-background lg:h-[calc(100dvh-var(--edit-banner-height))] lg:min-h-0 lg:overflow-hidden", mobileView === "map" ? "min-h-0" : "min-h-[calc(100dvh-var(--edit-banner-height))]")}>
          <div ref={itineraryHeaderRef} className={cn("z-[70] border-b border-border bg-background/95 backdrop-blur-xl transition-shadow duration-200", itineraryHeaderCollapsed ? "shadow-lg shadow-black/20" : null)}>
            <div className={cn("px-4 transition-[padding] duration-200 sm:px-8", itineraryHeaderCollapsed ? "space-y-0.5 pt-3 pb-1.5" : "space-y-3 py-3")}>
              <div className={cn("flex items-center justify-between gap-3", itineraryHeaderCollapsed || demo ? "min-h-9" : null)}>
                <Link href={demo ? "/" : "/app"} className="inline-flex min-w-0 items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground">
                  <ChevronLeft className="h-4 w-4" />
                  {demo ? "Back to landing" : "My Trips"}
                </Link>
                <div className="flex shrink-0 items-center gap-1">
                  {canFavorite ? (
                    <form
                      action={async (formData) => {
                        setOptimisticFavorite(!optimisticFavorite);
                        await toggleItineraryFavoriteAction(formData);
                      }}
                    >
                      <input type="hidden" name="itineraryId" value={itinerary.id} />
                      <input type="hidden" name="isFavorite" value={String(!optimisticFavorite)} />
                      <Button type="submit" variant="ghost" size="icon-sm" className={cn("hover:bg-red-500/10 hover:text-red-400 focus-visible:bg-red-500/10", optimisticFavorite ? "text-red-500" : "text-muted-foreground")} aria-label="Favorite trip">
                        <Heart className={cn("h-4 w-4", optimisticFavorite ? "fill-current" : null)} />
                      </Button>
                    </form>
                  ) : !canEditContent ? (
                    <span className="rounded-full border border-border bg-secondary px-3 py-1 text-xs text-muted-foreground">Read-only</span>
                  ) : isCollaborator ? (
                    <span className="rounded-full border border-sky-500/25 bg-sky-500/10 px-3 py-1 text-xs font-medium text-sky-300">Collaborator</span>
                  ) : null}

                  {canUseAiActions ? (
                    <Button type="button" variant="ghost" size="icon-sm" onClick={() => setActiveAiModal({ scope: "trip" })} className="text-muted-foreground hover:bg-primary/10 hover:text-primary focus-visible:bg-primary/10" aria-label="AI trip tools">
                      <Sparkles className="h-4 w-4" />
                    </Button>
                  ) : null}

                  {canManageCollaborators ? (
                    <>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => {
                          setConfirmDelete(false);
                          setShareOpen(true);
                        }}
                        className="text-muted-foreground hover:bg-primary/10 hover:text-primary focus-visible:bg-primary/10"
                        aria-label="Collaborate"
                      >
                        <Users className="h-4 w-4" />
                      </Button>
                      {shareOpen ? <CollaborationModal itineraryId={itinerary.id} onClose={() => setShareOpen(false)} /> : null}
                    </>
                  ) : null}

                  {!canManageCollaborators && canUnlockTrip ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => {
                        setPremiumPromptContext("generic");
                        setPremiumPromptOpen(true);
                      }}
                      className="text-muted-foreground hover:bg-primary/10 hover:text-primary focus-visible:bg-primary/10"
                      aria-label="Unlock collaboration"
                    >
                      <Users className="h-4 w-4" />
                    </Button>
                  ) : null}

                  {canDeleteTrip ? (
                    <>
                      <div className="relative">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => {
                            setShareOpen(false);
                            setConfirmDelete((current) => !current);
                          }}
                          className="text-muted-foreground hover:bg-red-500/10 hover:text-red-400 focus-visible:bg-red-500/10"
                          aria-label="Delete trip"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                        {confirmDelete ? (
                          <>
                            <button type="button" className="fixed inset-0 z-40 hidden cursor-default md:block" onClick={() => setConfirmDelete(false)} aria-label="Close delete menu" />
                            <div className="absolute right-0 top-full z-50 mt-2 hidden w-56 rounded-xl border border-border bg-card p-1 shadow-xl md:block">
                              <DeleteTripPanel itineraryId={itinerary.id} optimisticDeleting={optimisticDeleting} onCancel={() => setConfirmDelete(false)} onDeleteStart={() => setOptimisticDeleting(true)} />
                            </div>
                            <BottomSheet title="Delete this trip?" onClose={() => setConfirmDelete(false)}>
                              <DeleteTripPanel itineraryId={itinerary.id} optimisticDeleting={optimisticDeleting} onCancel={() => setConfirmDelete(false)} onDeleteStart={() => setOptimisticDeleting(true)} />
                            </BottomSheet>
                          </>
                        ) : null}
                      </div>
                    </>
                  ) : null}
                  {canEditContent && accountProfile ? <AccountControls profile={accountProfile} isPro={billing?.entitlementKind === "pro"} /> : null}
                </div>
              </div>

              <div>
                {hasHeaderBanner ? (
                  <div className={cn("space-y-2 overflow-hidden transition-all duration-200", itineraryHeaderCollapsed ? "mb-0 max-h-0 opacity-0" : "mb-3 max-h-48 opacity-100")}>
                    {generationFeedbackVisible ? (
                      <GenerationFeedbackPrompt
                        onSubmit={submitGenerationFeedback}
                        onDismiss={dismissGenerationFeedback}
                      />
                    ) : null}
                    {billing?.entitlementKind === "trip_pass" ? (
                      <div className="w-full rounded-2xl border border-primary/20 bg-primary/10 px-4 py-3 text-sm font-medium text-primary">
                        This trip is unlocked with Trip Pass.
                      </div>
                    ) : null}
                    {demo ? (
                      <div className="flex w-full flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/25 bg-primary/10 px-4 py-3">
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                            <Route className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-foreground">Example trip</p>
                            <p className="text-xs text-muted-foreground">Explore a read-only Travelplanio itinerary.</p>
                          </div>
                        </div>
                        <Button asChild size="sm" className="shrink-0 bg-primary text-primary-foreground hover:bg-primary/90">
                          <Link href="/new">Create your own</Link>
                        </Button>
                      </div>
                    ) : readonly ? (
                      <span className="rounded-full border border-border bg-secondary px-3 py-1 text-xs text-muted-foreground">Shared itinerary</span>
                    ) : null}
                  </div>
                ) : null}
                {isEditing && editingTripTitle ? (
                  <form action={saveTripTitle} className="flex flex-col gap-3 sm:flex-row sm:items-center">
                    <input type="hidden" name="itineraryId" value={itinerary.id} />
                    <input
                      name="title"
                      value={draftTripTitle}
                      onChange={(event) => setDraftTripTitle(event.target.value)}
                      className={cn("min-w-0 flex-1 rounded-xl border border-border bg-secondary px-3 font-bold tracking-tight outline-none transition-all duration-300 focus:border-amber-400", itineraryHeaderCollapsed ? "py-1.5 text-base leading-tight sm:text-lg" : "py-2 text-2xl")}
                    />
                    <div className="flex justify-end gap-2">
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => {
                          setDraftTripTitle(optimisticTitle);
                          setEditingTripTitle(false);
                        }}
                        className="bg-transparent text-muted-foreground hover:bg-secondary hover:text-foreground"
                      >
                        Cancel
                      </Button>
                      <Button type="submit" size="sm" disabled={!draftTripTitle.trim() || draftTripTitle.trim() === optimisticTitle.trim()} className="bg-amber-400 text-black hover:bg-amber-300">
                        Save title
                      </Button>
                    </div>
                  </form>
                ) : (
                  <div className="group/title flex min-w-0 items-center gap-2">
                    <h1 className={cn("min-w-0 flex-1 font-bold tracking-tight transition-all duration-300", itineraryHeaderCollapsed ? "text-base leading-tight sm:text-lg" : "text-2xl")}>
                      {optimisticTitle}
                    </h1>
                    {isEditing ? (
                      <>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => {
                            setDraftTripTitle(optimisticTitle);
                            setEditingTripTitle(true);
                          }}
                          aria-label="Edit trip title"
                          className="text-muted-foreground opacity-100 transition-opacity hover:bg-amber-400/10 hover:text-amber-200 focus-visible:bg-amber-400/10 sm:opacity-0 sm:group-hover/title:opacity-100 sm:focus-visible:opacity-100"
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button type="button" variant="ghost" size="icon-sm" onClick={() => setActiveAiModal({ scope: "title" })} aria-label="AI title tools" className="text-muted-foreground opacity-100 transition-opacity hover:bg-primary/10 hover:text-primary sm:opacity-0 sm:group-hover/title:opacity-100 sm:focus-visible:opacity-100">
                          <Sparkles className="h-4 w-4" />
                        </Button>
                      </>
                    ) : null}
                  </div>
                )}
                <div className={cn("flex min-w-0 flex-col gap-2 overflow-hidden transition-all duration-200 lg:flex-row lg:items-center lg:justify-between lg:gap-6", itineraryHeaderCollapsed ? "mt-0 max-h-0 opacity-0" : "mt-2 max-h-24 opacity-100")}>
                  <div className="grid min-w-0 gap-2 text-sm text-muted-foreground sm:flex sm:flex-wrap sm:items-center sm:gap-3 lg:flex-1">
                    <span className="inline-flex min-w-0 items-center gap-1.5">
                      <MapPin className="h-4 w-4 shrink-0 text-primary" />
                      <span className="truncate">{displayDestination}</span>
                    </span>
                    <span className="inline-flex min-w-0 items-center gap-1.5">
                      <Calendar className="h-4 w-4 shrink-0" />
                      {formatTripDates(itinerary)}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-xs text-muted-foreground lg:ml-auto lg:shrink-0 lg:justify-end">
                    <Metric value={`${tripStats.days} ${tripStats.days === 1 ? "day" : "days"}`} />
                    <Metric value={formatStopCount(tripStats.stops)} />
                    <Metric value={`~${formatDurationMinutes(tripStats.totalMinutes)} total`} accent />
                  </div>
                </div>
              </div>

              <div className={cn("overflow-hidden transition-all duration-200 lg:hidden", itineraryHeaderCollapsed ? "max-h-0 opacity-0" : "max-h-14 opacity-100")}>
                <div className="grid grid-cols-2 rounded-xl bg-secondary/60 p-1">
                  <button type="button" onClick={() => setMobileView("plan")} className={cn("rounded-lg px-3 py-2 text-sm font-medium transition-colors", mobileView === "plan" ? "bg-primary text-primary-foreground" : "text-muted-foreground")}>
                    Plan
                  </button>
                  <button type="button" onClick={() => setMobileView("map")} className={cn("rounded-lg px-3 py-2 text-sm font-medium transition-colors", mobileView === "map" ? "bg-primary text-primary-foreground" : "text-muted-foreground")}>
                    Map
                  </button>
                </div>
              </div>
            </div>

            <div className={cn("group/days relative overflow-hidden border-t border-border transition-all duration-200", itineraryHeaderCollapsed ? "border-t-0" : null)}>
              {dayTabsOverflow ? (
                <button
                  type="button"
                  onClick={() => scrollDayTabs("previous")}
                  className="absolute left-2 top-1/2 z-10 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-background/90 text-muted-foreground shadow-lg backdrop-blur transition-all hover:border-primary/40 hover:text-foreground lg:flex"
                  aria-label="Scroll days left"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
              ) : null}
              <div
                ref={dayTabsRef}
                className={cn(
                  "day-tabs-scroll flex gap-2 overflow-x-auto transition-[padding] duration-200",
                  itineraryHeaderCollapsed ? "px-4 pb-3 pt-1 sm:px-8" : "px-4 py-3 sm:px-8",
                  dayTabsOverflow ? "lg:mx-14 lg:px-0" : null,
                )}
              >
                {sortedDays.map((day) => {
                  const isActive = day.id === activeDay?.id;
                  const dayStats = dayStatsById.get(day.id) ?? getDayStats([], day.transfer_estimates);
                  return (
                    <button
                      key={day.id}
                      type="button"
                    onClick={() => {
                      setActiveDayId(day.id);
                      setSelectedActivityId(null);
                      setSelectedPoi(null);
                      setSelectedPoiDetails(null);
                    }}
                      className={cn(
                        "flex shrink-0 flex-col justify-center rounded-xl border text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                        itineraryHeaderCollapsed ? "h-11 px-3" : "h-14 px-4",
                        isActive ? "border-primary bg-primary text-primary-foreground shadow-lg shadow-primary/15" : dayStats.stops ? "border-border bg-card text-muted-foreground hover:border-primary/50 hover:text-foreground" : "border-dashed border-border bg-card/70 text-muted-foreground hover:border-primary/40 hover:text-foreground",
                      )}
                      aria-current={isActive ? "page" : undefined}
                    >
                      <span className="text-sm font-semibold leading-none">Day {day.day_number}</span>
                      <span className={cn("mt-1 truncate text-xs font-medium leading-none", itineraryHeaderCollapsed ? "max-w-24" : "max-w-28", isActive ? "text-primary-foreground/75" : dayStats.stops ? "text-muted-foreground" : "text-muted-foreground/70")}>{formatDayTabMeta(day, dayStats, showBaseContext && day.base_id ? basesById.get(day.base_id)?.label : null)}</span>
                    </button>
                  );
                })}
                {!readonly && isEditing ? (
                  <form action={addDayOptimistically} className="opacity-100 transition-opacity sm:opacity-0 sm:group-hover/days:opacity-100 sm:focus-within:opacity-100">
                    <input type="hidden" name="itineraryId" value={itinerary.id} />
                    <button
                      type="submit"
                      disabled={!canAddDay && !canUnlockTrip}
                      title={canAddDay ? "Add day" : canUnlockTrip ? "Unlock more days" : `Maximum ${maxDaysPerTrip} days`}
                      onClick={(event) => {
                        if (!canAddDay && canUnlockTrip) {
                          event.preventDefault();
                          setPremiumPromptContext("day_limit");
                          setPremiumPromptOpen(true);
                        }
                      }}
                      className={cn(
                        "flex shrink-0 items-center rounded-xl border border-dashed border-amber-500/30 bg-amber-500/10 text-sm font-semibold text-amber-200 transition-all hover:border-amber-500/60 hover:bg-amber-500/15 hover:text-amber-100 disabled:cursor-not-allowed disabled:opacity-50",
                        itineraryHeaderCollapsed ? "h-11 px-3" : "h-14 px-4",
                      )}
                    >
                      <Plus className="mr-1 inline h-4 w-4" />
                      Add Day {!canAddDay ? <span className="ml-1 text-[10px] uppercase tracking-wide">Max</span> : null}
                    </button>
                  </form>
                ) : null}
              </div>
              {dayTabsOverflow ? (
                <button
                  type="button"
                  onClick={() => scrollDayTabs("next")}
                  className="absolute right-2 top-1/2 z-10 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-background/90 text-muted-foreground shadow-lg backdrop-blur transition-all hover:border-primary/40 hover:text-foreground lg:flex"
                  aria-label="Scroll days right"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              ) : null}
            </div>
          </div>

          <div ref={itineraryScrollRef} className={cn("min-h-0 flex-1 overflow-y-auto", mobileView === "map" ? "hidden lg:block" : "block")} onClick={() => setSelectedActivityId(null)} onScroll={handleItineraryScroll}>
            <div className="space-y-4 px-4 py-6 sm:px-8">
              <section className="group/day-summary rounded-2xl border border-border bg-card/80 p-4 shadow-lg shadow-black/10">
                <div className="flex min-w-0 items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium uppercase tracking-wide text-primary">Day {activeDay?.day_number ?? 1}</p>
                    {editingDay && activeDay && dayEditFormId ? (
                      <input
                        form={dayEditFormId}
                        name="title"
                        defaultValue={activeDay.title ?? ""}
                        placeholder="Day title"
                        className="mt-1 w-full rounded-md border border-border bg-background/70 px-2 py-1 text-xl font-semibold leading-tight outline-none focus:border-amber-400"
                      />
                    ) : (
                      <h2 className="mt-1 text-xl font-semibold leading-tight">{activeDay?.title || `Day ${activeDay?.day_number ?? 1}`}</h2>
                    )}
                    <p className="mt-1 text-sm text-muted-foreground">{formatDaySummaryMeta(activeDay, activeDayStats)}</p>
                    {showBaseContext && activeBase ? (
                      <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-sky-300">
                        <MapPin className="h-3.5 w-3.5" />
                        Based in {activeBase.label}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                    {isEditing && activeDay ? (
                      <>
                        <Button type="button" variant="ghost" size="icon-sm" onClick={() => setEditingDay((current) => !current)} aria-label="Edit day" className="text-muted-foreground opacity-100 transition-opacity hover:bg-amber-400/10 hover:text-amber-200 focus-visible:bg-amber-400/10 sm:opacity-0 sm:group-hover/day-summary:opacity-100 sm:focus-visible:opacity-100">
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button type="button" variant="ghost" size="icon-sm" onClick={() => setActiveAiModal({ scope: "day", dayId: activeDay.id })} aria-label="AI day tools" className="text-muted-foreground opacity-100 transition-opacity hover:bg-primary/10 hover:text-primary sm:opacity-0 sm:group-hover/day-summary:opacity-100 sm:focus-visible:opacity-100">
                          <Sparkles className="h-4 w-4" />
                        </Button>
                        <div className="relative">
                          <Button type="button" variant="ghost" size="icon-sm" disabled={!canDeleteDay} onClick={() => setConfirmDayDelete((current) => !current)} className="text-muted-foreground opacity-100 transition-opacity hover:bg-red-500/10 hover:text-red-400 disabled:opacity-40 sm:opacity-0 sm:group-hover/day-summary:opacity-100 sm:focus-visible:opacity-100" aria-label="Delete day">
                            <Trash2 className="h-4 w-4" />
                          </Button>
                          {confirmDayDelete ? (
                            <>
                              <div className="absolute right-0 top-full z-50 mt-2 hidden w-60 rounded-xl border border-border bg-card p-1 shadow-xl md:block">
                                <DeleteDayPanel itineraryId={itinerary.id} dayId={activeDay.id} onCancel={() => setConfirmDayDelete(false)} onDelete={() => setConfirmDayDelete(false)} deleteDay={deleteDayOptimistically} />
                              </div>
                              <BottomSheet title="Delete this day?" onClose={() => setConfirmDayDelete(false)}>
                                <DeleteDayPanel itineraryId={itinerary.id} dayId={activeDay.id} onCancel={() => setConfirmDayDelete(false)} onDelete={() => setConfirmDayDelete(false)} deleteDay={deleteDayOptimistically} />
                              </BottomSheet>
                            </>
                          ) : null}
                        </div>
                      </>
                    ) : null}
                  </div>
                </div>
                {editingDay && activeDay && dayEditFormId ? (
                  <textarea
                    form={dayEditFormId}
                    name="summary"
                    defaultValue={activeDay.summary ?? ""}
                    placeholder="Day summary"
                    rows={2}
                    className="mt-3 w-full resize-y rounded-lg border border-border bg-background/70 px-3 py-2 text-sm leading-6 text-muted-foreground outline-none focus:border-amber-400"
                  />
                ) : activeDayStats.stops ? (
                  activeDay?.summary ? <p className="mt-3 text-sm leading-6 text-muted-foreground">{activeDay.summary}</p> : null
                ) : (
                  <p className="mt-3 text-sm leading-6 text-muted-foreground">Add places or regenerate this day.</p>
                )}
                {isEditing && activeDay ? (
                  editingDay ? (
                    <form id={dayEditFormId} action={saveDay} className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-end">
                      <input type="hidden" name="itineraryId" value={itinerary.id} />
                      <input type="hidden" name="dayId" value={activeDay.id} />
                      <input name="date" type="date" defaultValue={activeDay.date ?? ""} className="min-w-0 rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-amber-400 sm:mr-auto" />
                      <div className="flex justify-end gap-2">
                        <Button type="button" size="sm" onClick={() => setEditingDay(false)} className="bg-transparent text-muted-foreground hover:bg-secondary hover:text-foreground">Cancel</Button>
                        <Button type="submit" size="sm" className="bg-amber-400 text-black hover:bg-amber-300">Save day</Button>
                      </div>
                    </form>
                  ) : null
                ) : null}
              </section>

              {(activeDay?.itinerary_transfers ?? []).map((transfer) => {
                const fromBase = basesById.get(transfer.from_base_id);
                const toBase = basesById.get(transfer.to_base_id);
                return (
                  <div key={transfer.id} className="flex items-center gap-3 border-y border-border/70 bg-secondary/25 px-4 py-3 text-sm">
                    <Route className="h-4 w-4 shrink-0 text-primary" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{fromBase?.label ?? "Previous base"} to {toBase?.label ?? activeBase?.label ?? "next base"}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">{transfer.summary || `${transfer.transport_mode} transfer`}</p>
                    </div>
                    {transfer.estimated_duration_minutes ? <span className="shrink-0 text-xs text-muted-foreground">~{formatDurationMinutes(transfer.estimated_duration_minutes)}</span> : null}
                  </div>
                );
              })}

              <div className={cn("relative space-y-2", activities.length ? "before:absolute before:bottom-6 before:left-[18px] before:top-6 before:w-px before:bg-border" : null)}>
                <DndContext id={`itinerary-activities-${itinerary.id}`} sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                  <SortableContext items={activities.map((activity) => activity.id)} strategy={verticalListSortingStrategy}>
                    {activities.map((activity, index) => (
                      <Fragment key={activity.id}>
                        {isEditing && activeDay && normalizedAddingActivityAt === index ? (
                          <ActivityCreator
                            itineraryId={itinerary.id}
                            dayId={activeDay.id}
                            destination={activityDestination}
                            insertPosition={index}
                            emptyDay={false}
                            onClose={() => setAddingActivityAt(null)}
                            addActivity={addActivityOptimistically}
                          />
                        ) : null}
                        {isEditing && activeDay && index === 0 && normalizedAddingActivityAt !== 0 ? (
                          <ActivityInsertionSlot
                            label="Before first stop"
                            disabled={!canAddActivity}
                            onClick={() => setAddingActivityAt(0)}
                          />
                        ) : null}
                        <SortableActivityBlock
                          activity={activity}
                          index={index}
                          disabled={!isEditing}
                          isSelected={selectedActivityId === activity.id}
                          selectedDetails={selectedActivityId === activity.id ? selectedActivityDetails : null}
                          showStaticHours={demo}
                          isEditing={isEditing}
                          itineraryId={itinerary.id}
                          refSetter={(node) => {
                            cardRefs.current[activity.id] = node;
                          }}
                          onSelect={() => selectActivity(activity.id)}
                          isConfirmingDelete={confirmActivityDeleteId === activity.id}
                          onConfirmDelete={() => setConfirmActivityDeleteId(activity.id)}
                          onCancelDelete={() => setConfirmActivityDeleteId(null)}
                          onOpenAi={() => setActiveAiModal({ scope: "activity", activityId: activity.id })}
                          deleteActivity={deleteActivityOptimistically}
                          saveNotes={saveActivityNotesOptimistically}
                        >
                          {index < activities.length - 1 ? (
                            normalizedAddingActivityAt !== index + 1 ? (
                              <WalkingConnector
                                mode={getTransferMode(activity, activities[index + 1], getTransferEstimate(activity, activities[index + 1], activeDay?.transfer_estimates))}
                                minutes={getTransferMinutes(activity, activities[index + 1], activeDay?.transfer_estimates)}
                                canInsert={Boolean(isEditing && activeDay && normalizedAddingActivityAt !== index + 1)}
                                disabled={!canAddActivity}
                                onInsert={() => setAddingActivityAt(index + 1)}
                              />
                            ) : null
                          ) : null}
                        </SortableActivityBlock>
                      </Fragment>
                    ))}
                  </SortableContext>
                </DndContext>

                {!activities.length && normalizedAddingActivityAt === null ? (
                  <div className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                    <p>No activities saved for this day yet.</p>
                    {isEditing && activeDay ? (
                      <Button type="button" size="sm" onClick={() => setAddingActivityAt(0)} className="mt-4 bg-amber-400 text-black hover:bg-amber-300">
                        <Plus className="h-4 w-4" />
                        Add activity
                      </Button>
                    ) : null}
                  </div>
                ) : null}

                {isEditing && activeDay ? (
                  normalizedAddingActivityAt !== null && !activities.length ? (
                    <ActivityCreator itineraryId={itinerary.id} dayId={activeDay.id} destination={activityDestination} insertPosition={0} emptyDay onClose={() => setAddingActivityAt(null)} addActivity={addActivityOptimistically} />
                  ) : activities.length ? (
                    <>
                      {normalizedAddingActivityAt === activities.length ? (
                        <ActivityCreator
                          itineraryId={itinerary.id}
                          dayId={activeDay.id}
                          destination={activityDestination}
                          insertPosition={activities.length}
                          emptyDay={false}
                          onClose={() => setAddingActivityAt(null)}
                          addActivity={addActivityOptimistically}
                        />
                      ) : null}
                      {normalizedAddingActivityAt !== activities.length ? (
                        <ActivityInsertionSlot
                          label="After last stop"
                          disabled={!canAddActivity}
                          onClick={() => setAddingActivityAt(activities.length)}
                        />
                      ) : null}
                    </>
                  ) : null
                ) : null}
              </div>
            </div>
          </div>
        </section>

        <aside className={cn("bg-secondary/20 lg:sticky lg:top-0 lg:block lg:h-[calc(100dvh-var(--edit-banner-height))]", mobileView === "map" ? "block" : "hidden lg:block")}>
          <div className="relative h-[min(620px,calc(100dvh-2rem))] min-h-[420px] overflow-hidden lg:h-[calc(100dvh-var(--edit-banner-height))]">
            <ItineraryMap
              points={mapPoints}
              selectedPoiId={selectedPoi?.placeId ?? null}
              routeKey={activeDay?.id ?? "route"}
              selectedActivityId={effectiveSelectedActivityId}
              onSelectActivity={selectActivity}
              onSelectPoi={selectPoi}
              onClearSelection={() => {
                setSelectedActivityId(null);
                setSelectedPoi(null);
                setSelectedPoiDetails(null);
              }}
              emptyLabel={
                activeDay
                  ? activities.length === 0
                    ? `Day ${activeDay.day_number} has no stops yet.`
                    : `No mapped stops for Day ${activeDay.day_number} yet.`
                  : "No stops to map yet."
              }
            />
            <div className="pointer-events-none absolute left-4 top-4 max-w-[260px] rounded-xl border border-white/10 bg-black/75 px-4 py-3 text-white shadow-xl backdrop-blur-md">
              <p className="text-xs font-medium uppercase tracking-wide text-primary">Selected day map</p>
              <p className="mt-1 text-sm font-semibold">Day {activeDay?.day_number ?? 1} route</p>
              <p className="mt-0.5 text-xs text-white/65">{mapPoints.length} mapped stops</p>
            </div>
            {selectedActivity ? (
              <SelectedActivityDetailsCard
                activity={selectedActivity}
                details={selectedActivityDetails}
                isLoading={isActivityDetailsLoading}
                readonly={readonly || demo}
                showStaticHours={demo}
                itineraryId={itinerary.id}
                isConfirmingDelete={confirmActivityDeleteId === selectedActivity.id}
                onConfirmDelete={() => setConfirmActivityDeleteId(selectedActivity.id)}
                onCancelDelete={() => setConfirmActivityDeleteId(null)}
                deleteActivity={deleteActivityOptimistically}
                onClose={() => {
                  setSelectedActivityId(null);
                  setConfirmActivityDeleteId(null);
                }}
              />
            ) : null}
            {selectedPoi ? (
              <PoiDetailsCard
                poi={selectedPoi}
                details={selectedPoiDetails}
                isLoading={isPoiDetailsLoading}
                days={sortedDays}
                dayStatsById={dayStatsById}
                maxActivitiesPerDay={maxActivitiesPerDay}
                activeDayId={activeDay?.id ?? ""}
                readonly={readonly || demo}
                isAdding={isAddingPoi}
                itineraryId={itinerary.id}
                addPoiToTrip={addPoiToTrip}
                onClose={() => {
                  setSelectedPoi(null);
                  setSelectedPoiDetails(null);
                }}
              />
            ) : null}
          </div>
        </aside>
      </div>
      {activeAiModal ? (
        <AiActionModal
          itinerary={itinerary}
          modal={activeAiModal}
          activeDay={activeDay}
          selectedActivity={activeAiModal.scope === "activity" ? sortedDays.flatMap((day) => day.activities).find((activity) => activity.id === activeAiModal.activityId) ?? null : null}
          onClose={() => setActiveAiModal(null)}
          onPremiumRequired={(context) => {
            setActiveAiModal(null);
            setPremiumPromptContext(context);
            setPremiumPromptOpen(true);
          }}
          onApplied={() => {
            setActiveAiModal(null);
            setSelectedActivityId(null);
            setSelectedActivityDetails(null);
            setSelectedPoi(null);
            setSelectedPoiDetails(null);
            router.refresh();
          }}
        />
      ) : null}
      {premiumPromptOpen ? (
        <ItineraryPremiumModal
          itineraryId={itinerary.id}
          context={premiumPromptContext}
          billing={billing}
          onClose={() => {
            setPremiumPromptOpen(false);
            setPremiumPromptContext("generic");
          }}
        />
      ) : null}
    </div>
  );
}

function GenerationFeedbackPrompt({
  onSubmit,
  onDismiss,
}: {
  onSubmit: (rating: "positive" | "negative") => void;
  onDismiss: () => void;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-primary/25 bg-primary/10 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-foreground">How useful is this itinerary?</p>
        <p className="text-xs text-muted-foreground">Your answer helps tune the AI generation flow.</p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Button type="button" variant="outline" size="icon-sm" onClick={() => onSubmit("positive")} aria-label="This itinerary is useful">
          <ThumbsUp className="h-4 w-4" />
        </Button>
        <Button type="button" variant="outline" size="icon-sm" onClick={() => onSubmit("negative")} aria-label="This itinerary is not useful">
          <ThumbsDown className="h-4 w-4" />
        </Button>
        <Button type="button" variant="ghost" size="icon-sm" onClick={onDismiss} aria-label="Dismiss feedback">
          <X className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

function ItineraryPremiumModal({
  itineraryId,
  context,
  billing,
  onClose,
}: {
  itineraryId: string;
  context: PremiumPromptContext;
  billing?: ItineraryBillingView;
  onClose: () => void;
}) {
  useEffect(() => {
    trackEvent(analyticsEvents.paywallViewed, {
      surface: "itinerary_workspace",
      context,
      entitlement: billing?.entitlementKind ?? "unknown",
    });
  }, [billing?.entitlementKind, context]);

  if (typeof document === "undefined") return null;
  const entitlementKind = billing?.entitlementKind ?? "free";
  const isAiLimit = context === "ai_trip_generation" || context === "ai_edit";
  const showTripPassCard = entitlementKind === "free";
  const showProCard = entitlementKind !== "pro";
  const usageLabel = getReachedLimitLabel(context, billing);
  const title = context === "day_limit" ? "Day limit reached" : context === "ai_trip_generation" ? "AI itinerary limit reached" : context === "ai_edit" ? "AI edit limit reached" : "Unlock this trip";
  const body =
    entitlementKind === "pro" && isAiLimit
      ? `You've used your monthly Pro AI allowance. Your limits reset on ${formatNextMonthlyResetDate()}.`
      : entitlementKind === "pro" && context === "day_limit"
        ? "Pro trips support up to 21 days."
      : entitlementKind === "trip_pass" && isAiLimit
        ? "This Trip Pass AI allowance is fully used for this itinerary. Upgrade to Pro for account-wide monthly AI usage across your trips."
        : entitlementKind === "trip_pass" && context === "day_limit"
          ? "Trip Pass itineraries support up to 21 days."
          : context === "day_limit"
            ? "This trip has reached the Free day limit. Unlock this saved trip with Trip Pass or use Pro to plan up to 21 days."
            : context === "ai_trip_generation"
              ? "Looks like this Free AI itinerary quota is fully used. Unlock this saved trip with Trip Pass or use Pro across your account to keep generating."
              : context === "ai_edit"
                ? "Looks like this Free AI edit quota is fully used. Unlock this saved trip with Trip Pass or use Pro across your account to keep refining it."
                : "Collaborative editing and premium AI actions are available with Trip Pass for this saved itinerary or with Pro across your account.";

  return createPortal(
    <div className="fixed inset-0 z-[120] grid place-items-center bg-background/70 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Unlock premium planning">
      <button type="button" className="absolute inset-0 cursor-default" onClick={onClose} aria-label="Close upgrade options" />
      <div className="relative z-10 w-full max-w-2xl rounded-2xl border border-border bg-card p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-primary">{isAiLimit ? "AI usage limit" : "Premium planning"}</p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-foreground">{title}</h2>
            {usageLabel ? <p className="mt-2 w-fit rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">{usageLabel}</p> : null}
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{body}</p>
          </div>
          <Button type="button" variant="ghost" size="icon-sm" onClick={onClose} aria-label="Close">
            <X className="h-4 w-4" />
          </Button>
        </div>
        {showTripPassCard || showProCard ? (
          <div className={cn("mt-5 grid gap-3", showTripPassCard && showProCard ? "md:grid-cols-2" : "md:grid-cols-1")}>
            {showTripPassCard ? (
              <form action={startTripPassCheckoutAction} className="rounded-2xl border border-primary/30 bg-primary/10 p-4">
                <input type="hidden" name="itineraryId" value={itineraryId} />
                <h3 className="text-lg font-semibold text-foreground">Trip Pass</h3>
                <p className="mt-1 text-sm text-muted-foreground">$4.99 one-time for this itinerary, with 5 AI trip generations and 50 AI edits.</p>
                <Button type="submit" className="mt-4 h-11 w-full bg-primary text-primary-foreground hover:bg-primary/90">
                  Unlock this trip
                </Button>
              </form>
            ) : null}
            {showProCard ? (
              <div className="rounded-2xl border border-border bg-background/45 p-4">
                <h3 className="text-lg font-semibold text-foreground">Pro</h3>
                <p className="mt-1 text-sm text-muted-foreground">$39.99/year or $4.99/month across multiple trips.</p>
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
            ) : null}
          </div>
        ) : null}
        <Button type="button" variant="ghost" className="mt-4 w-full text-muted-foreground" onClick={onClose}>
          Continue without upgrading
        </Button>
      </div>
    </div>,
    document.body,
  );
}

function Metric({ value, accent = false }: { value: string; accent?: boolean }) {
  return (
    <span className={cn("inline-flex min-h-7 items-center rounded-full border px-2.5 py-1 text-xs font-medium leading-none", accent ? "border-primary/25 bg-primary/5 text-primary" : "border-border bg-card/70 text-muted-foreground")}>
      {value}
    </span>
  );
}

function formatPoiType(type: string) {
  return type.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function uniqueCategoryLabels(...values: Array<string | null | undefined>) {
  const seen = new Set<string>();

  return values
    .filter((value): value is string => Boolean(value?.trim()))
    .filter((value) => {
      const key = value.toLowerCase().replace(/[_\s-]+/g, "");
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

const WEEKDAY_LABEL_MAP: Record<string, string> = {
  monday: "Mon",
  tuesday: "Tue",
  wednesday: "Wed",
  thursday: "Thu",
  friday: "Fri",
  saturday: "Sat",
  sunday: "Sun",
};

const COMPACT_WEEKDAY_LABEL_MAP: Record<string, string> = {
  monday: "M",
  tuesday: "T",
  wednesday: "W",
  thursday: "T",
  friday: "F",
  saturday: "S",
  sunday: "S",
};

function getWeeklyHours(override?: string[] | null, fallback?: string[] | null) {
  return override?.length ? override : fallback ?? [];
}

function formatWeeklyHoursLine(line: string, compactLabels: boolean) {
  const [rawDay, ...rest] = line.split(":");
  if (!rest.length) {
    return { day: "", hours: line };
  }

  const key = rawDay.trim().toLowerCase();
  const labelMap = compactLabels ? COMPACT_WEEKDAY_LABEL_MAP : WEEKDAY_LABEL_MAP;
  return {
    day: labelMap[key] ?? rawDay.trim(),
    hours: rest.join(":").trim(),
  };
}

function OpeningHoursDisclosure({
  openNow,
  weekdayText,
  surface,
  compactLabels = false,
}: {
  openNow: boolean | null;
  weekdayText: string[];
  surface: "map" | "timeline";
  compactLabels?: boolean;
}) {
  const [isOpen, setIsOpen] = useState(false);
  if (typeof openNow !== "boolean" && !weekdayText.length) return null;

  const rows = weekdayText.map((line) => formatWeeklyHoursLine(line, compactLabels));
  const statusLabel = typeof openNow === "boolean" ? (openNow ? "Open now" : "Closed now") : "Opening hours";
  const textClass = surface === "map" ? "text-white/74" : "text-muted-foreground";
  const mutedTextClass = surface === "map" ? "text-white/55" : "text-muted-foreground";

  return (
    <div className={cn("grid gap-1.5 text-sm", textClass)} onClick={(event) => event.stopPropagation()}>
      <button
        type="button"
        onClick={() => {
          if (weekdayText.length) setIsOpen((current) => !current);
        }}
        disabled={!weekdayText.length}
        className={cn("inline-flex min-w-0 items-center gap-2 text-left transition-colors disabled:cursor-default", weekdayText.length ? (surface === "map" ? "hover:text-white" : "hover:text-foreground") : null)}
        aria-expanded={isOpen}
      >
        <CircleDot className="h-4 w-4 shrink-0 text-primary" />
        <span>{statusLabel}</span>
        {weekdayText.length ? <ChevronRight className={cn("h-3.5 w-3.5 shrink-0 transition-transform", isOpen ? "rotate-90" : null)} /> : null}
      </button>
      {isOpen && rows.length ? (
        <div className={cn("grid gap-1 pl-6 text-xs", mutedTextClass)}>
          {rows.map((row, index) => (
            <div key={`${row.day || "hours"}-${index}`} className="grid grid-cols-[2.75rem_minmax(0,1fr)] items-baseline gap-2">
              <span className="font-medium leading-5 text-current">{row.day}</span>
              <span className="min-w-0 leading-5">{row.hours}</span>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function stripHtml(value: string | null | undefined) {
  return value?.replace(/<[^>]*>/g, "").trim() || null;
}

function getActivityProviderDetails(activity: ItineraryActivity) {
  const payload = activity.provider_payload as
    | {
        types?: string[];
        rating?: number;
        user_ratings_total?: number;
        userRatingsTotal?: number;
        opening_hours?: { open_now?: boolean; weekday_text?: string[] };
        regularOpeningHours?: { openNow?: boolean; weekdayDescriptions?: string[] };
        formatted_phone_number?: string;
        formattedPhoneNumber?: string;
        phone?: string;
        website?: string;
        url?: string;
        googleMapsUri?: string;
      }
    | null;

  const weekdayText = payload?.opening_hours?.weekday_text ?? payload?.regularOpeningHours?.weekdayDescriptions ?? [];

  return {
    types: payload?.types ?? [],
    rating: typeof payload?.rating === "number" ? payload.rating : null,
    userRatingsTotal: typeof payload?.user_ratings_total === "number" ? payload.user_ratings_total : typeof payload?.userRatingsTotal === "number" ? payload.userRatingsTotal : null,
    openNow: typeof payload?.opening_hours?.open_now === "boolean" ? payload.opening_hours.open_now : typeof payload?.regularOpeningHours?.openNow === "boolean" ? payload.regularOpeningHours.openNow : null,
    weekdayText,
    phone: payload?.formatted_phone_number ?? payload?.formattedPhoneNumber ?? payload?.phone ?? null,
    website: payload?.website ?? null,
    googleMapsUrl: payload?.url ?? payload?.googleMapsUri ?? null,
  };
}

function getActivityDetailsFallback(activity: ItineraryActivity): MapPoiDetails | null {
  const providerDetails = getActivityProviderDetails(activity);

  return {
    placeId: activity.google_place_id ?? activity.id,
    name: activity.title,
    address: activity.address ?? activity.place_name ?? null,
    latitude: isValidMapPoint(activity.latitude, activity.longitude) ? (activity.latitude as number) : 0,
    longitude: isValidMapPoint(activity.latitude, activity.longitude) ? (activity.longitude as number) : 0,
    types: providerDetails.types,
    rating: providerDetails.rating,
    userRatingsTotal: providerDetails.userRatingsTotal,
    openNow: providerDetails.openNow,
    phone: providerDetails.phone,
    website: providerDetails.website,
    googleMapsUrl: providerDetails.googleMapsUrl,
    weekdayText: providerDetails.weekdayText,
    photoReference: null,
    photoAttributionHtml: null,
  };
}

function SelectedActivityDetailsCard({
  activity,
  details,
  isLoading,
  readonly,
  showStaticHours,
  itineraryId,
  isConfirmingDelete,
  onConfirmDelete,
  onCancelDelete,
  deleteActivity,
  onClose,
}: {
  activity: ItineraryActivity;
  details: MapPoiDetails | null;
  isLoading: boolean;
  readonly: boolean;
  showStaticHours: boolean;
  itineraryId: string;
  isConfirmingDelete: boolean;
  onConfirmDelete: () => void;
  onCancelDelete: () => void;
  deleteActivity: (formData: FormData, after: () => void) => Promise<void>;
  onClose: () => void;
}) {
  const providerDetails = getActivityProviderDetails(activity);
  const categories = uniqueCategoryLabels(
    activity.category,
    ...[...(details?.types ?? []), ...providerDetails.types]
      .filter((type) => !["point_of_interest", "establishment"].includes(type))
      .map(formatPoiType),
  ).slice(0, 3);
  const attribution = stripHtml(details?.photoAttributionHtml);
  const rating = details?.rating ?? providerDetails.rating;
  const reviews = details?.userRatingsTotal ?? providerDetails.userRatingsTotal;
  const openNow = details?.openNow ?? providerDetails.openNow;
  const weeklyHours = getWeeklyHours(details?.weekdayText, providerDetails.weekdayText);
  const phone = details?.phone ?? providerDetails.phone;
  const website = details?.website ?? providerDetails.website;
  const googleMapsUrl = details?.googleMapsUrl ?? providerDetails.googleMapsUrl;

  if (isLoading || !details) {
    return (
      <div className={SELECTED_MAP_CARD_CLASS}>
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-primary">Trip stop</p>
            <div className="mt-2 h-5 w-48 animate-pulse rounded-full bg-white/15" />
          </div>
          <button type="button" onClick={onClose} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white/65 transition-colors hover:bg-white/10 hover:text-white" aria-label="Close stop details">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mb-3 h-28 animate-pulse rounded-xl border border-white/10 bg-gradient-to-br from-white/10 via-cyan-400/10 to-white/5" />
        <div className="grid gap-2">
          <div className="h-4 w-28 animate-pulse rounded-full bg-white/12" />
          <div className="h-4 w-60 animate-pulse rounded-full bg-white/12" />
          <div className="h-4 w-44 animate-pulse rounded-full bg-white/12" />
          <div className="h-4 w-52 animate-pulse rounded-full bg-white/12" />
          {!readonly ? <div className="h-11 w-full animate-pulse rounded-xl bg-red-500/15" /> : null}
        </div>
      </div>
    );
  }

  return (
    <div className={SELECTED_MAP_CARD_CLASS}>
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-primary">Trip stop</p>
          <h3 className="mt-1 text-lg font-bold leading-tight">{activity.title}</h3>
        </div>
        <button type="button" onClick={onClose} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white/65 transition-colors hover:bg-white/10 hover:text-white" aria-label="Close stop details">
          <X className="h-4 w-4" />
        </button>
      </div>

      {activity.image ? (
        <div className="relative mb-3 h-28 overflow-hidden rounded-xl border border-white/10 bg-white/5">
          <PlaceImage image={activity.image} alt="" size="selected" className="transition-transform duration-300" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
          <PhotoAttribution image={activity.image} className="absolute bottom-2 right-2 max-w-[70%] truncate" />
        </div>
      ) : details?.photoReference ? (
        <div className="relative mb-3 h-28 overflow-hidden rounded-xl border border-white/10 bg-white/5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/places/photo?reference=${encodeURIComponent(details.photoReference)}&width=640`} alt="" className="h-full w-full object-cover" />
          {attribution ? <span className="absolute bottom-2 right-2 max-w-[70%] truncate rounded-full bg-black/55 px-2 py-1 text-[10px] text-white/75">Photo: {attribution}</span> : null}
        </div>
      ) : (
        <div className="relative mb-3 h-28 overflow-hidden rounded-xl border border-white/10 bg-gradient-to-br from-white/10 via-cyan-400/10 to-white/5" />
      )}

      {isLoading ? <div className="mb-3 h-2 w-32 animate-pulse rounded-full bg-primary/35" /> : null}

      <div className="mb-3 flex flex-wrap gap-1.5">
        {categories.map((category) => (
          <span key={category} className={CATEGORY_CHIP_CLASS}>
            {category}
          </span>
        ))}
      </div>

      <div className="grid gap-2 text-sm text-white/74">
        {typeof rating === "number" ? (
          <span className="inline-flex items-center gap-2">
            <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
            {rating.toFixed(1)}
            {reviews ? <span className="text-white/45">({reviews.toLocaleString("en")} reviews)</span> : null}
          </span>
        ) : null}
        {activity.description ? <p className="leading-6 text-white/78">{activity.description}</p> : null}
        <span className="inline-flex items-center gap-2">
          <Timer className="h-4 w-4 text-primary" />
          {activity.estimated_duration_minutes ? `${activity.estimated_duration_minutes} min` : "Flexible duration"}
        </span>
        <span className="inline-flex min-w-0 items-start gap-2">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <span>{details?.address || activity.address || activity.place_name || "Location pending"}</span>
        </span>
        <OpeningHoursDisclosure openNow={openNow} weekdayText={weeklyHours} surface="map" compactLabels={showStaticHours} />
        {phone ? (
          <a href={`tel:${phone}`} className="inline-flex items-center gap-2 transition-colors hover:text-white">
            <Phone className="h-4 w-4 text-primary" />
            {phone}
          </a>
        ) : null}
        {website ? (
          <a href={website} target="_blank" rel="noreferrer" className="inline-flex min-w-0 items-center gap-2 transition-colors hover:text-white">
            <Globe className="h-4 w-4 shrink-0 text-primary" />
            <span className="truncate">{website}</span>
          </a>
        ) : null}
        {googleMapsUrl ? (
          <a href={googleMapsUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 transition-colors hover:text-white">
            <ExternalLink className="h-4 w-4 text-primary" />
            Open in Google Maps
          </a>
        ) : null}
      </div>

      {!readonly ? (
        <div className="mt-4">
          {isConfirmingDelete ? (
            <form
              action={(formData) =>
                deleteActivity(formData, () => {
                  onCancelDelete();
                  onClose();
                })
              }
              data-activity-delete-confirm
            >
              <input type="hidden" name="itineraryId" value={itineraryId} />
              <input type="hidden" name="activityId" value={activity.id} />
              <Button type="submit" className="h-11 w-full bg-red-500 text-white hover:bg-red-400">
                <Trash2 className="h-4 w-4" />
                Confirm remove
              </Button>
            </form>
          ) : (
            <Button type="button" data-activity-delete-trigger onClick={onConfirmDelete} className="h-11 w-full bg-red-500/10 text-red-300 hover:bg-red-500/18 hover:text-red-200">
              <Trash2 className="h-4 w-4" />
              Remove from trip
            </Button>
          )}
        </div>
      ) : null}
    </div>
  );
}

function StopNotesSection({
  activity,
  itineraryId,
  canEdit,
  saveNotes,
  surface,
}: {
  activity: ItineraryActivity;
  itineraryId: string;
  canEdit: boolean;
  saveNotes?: (formData: FormData, after: () => void) => Promise<void>;
  surface: "timeline" | "map";
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [draftNotes, setDraftNotes] = useState(activity.notes ?? "");
  const noteTextClass = surface === "map" ? "text-white/62" : "text-muted-foreground";
  const panelClass = surface === "map" ? "bg-white/5" : "bg-secondary/35";
  const buttonTone = surface === "map" ? "text-white/65 hover:bg-white/10 hover:text-white" : "text-muted-foreground hover:bg-secondary hover:text-foreground";
  const editButtonTone = surface === "map" ? "text-amber-200/85 hover:bg-amber-400/10 hover:text-amber-100" : "text-muted-foreground hover:bg-amber-400/10 hover:text-amber-200";
  const editable = canEdit && Boolean(saveNotes);
  const remainingCharacters = STOP_NOTES_MAX_LENGTH - draftNotes.length;

  if (!editable && !activity.notes) return null;

  async function submitNotes(formData: FormData, after: () => void) {
    if (!saveNotes) return;
    await saveNotes(formData, after);
  }

  if (!isEditing) {
    return (
      <div className="rounded-xl">
        <div className="mb-1.5 flex items-center justify-between gap-3">
          <p className={cn("text-xs font-semibold uppercase tracking-wide", surface === "map" ? "text-white/48" : "text-muted-foreground")}>Notes</p>
          {editable ? (
            <div className="flex items-center gap-1" onClick={(event) => event.stopPropagation()}>
              {activity.notes ? (
                <form action={(formData) => submitNotes(formData, () => setIsEditing(false))}>
                  <input type="hidden" name="itineraryId" value={itineraryId} />
                  <input type="hidden" name="activityId" value={activity.id} />
                  <input type="hidden" name="notes" value="" />
                  <button type="submit" className={cn("rounded-md px-2 py-1 text-xs font-medium transition-colors", buttonTone)}>
                    Clear
                  </button>
                </form>
              ) : null}
              <button
                type="button"
                onClick={() => {
                  setDraftNotes(activity.notes ?? "");
                  setIsEditing(true);
                }}
                className={cn("inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition-colors", editButtonTone)}
              >
                <Pencil className="h-3 w-3" />
                {activity.notes ? "Edit" : "Add"}
              </button>
            </div>
          ) : null}
        </div>
        {activity.notes ? (
          <p
            title={activity.notes}
            onWheel={(event) => event.stopPropagation()}
            onTouchMove={(event) => event.stopPropagation()}
            className={cn("max-h-[7.5rem] overflow-y-auto whitespace-pre-wrap rounded-lg px-3 py-2 text-xs leading-5", panelClass, noteTextClass)}
          >
            {activity.notes}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <form
      action={(formData) =>
        submitNotes(formData, () => {
          setDraftNotes(String(formData.get("notes") ?? "").trim());
          setIsEditing(false);
        })
      }
      onClick={(event) => event.stopPropagation()}
      className="rounded-xl"
    >
      <input type="hidden" name="itineraryId" value={itineraryId} />
      <input type="hidden" name="activityId" value={activity.id} />
      <div className="mb-1.5 flex items-center justify-between gap-3">
        <label htmlFor={`notes-${activity.id}-${surface}`} className={cn("text-xs font-semibold uppercase tracking-wide", surface === "map" ? "text-white/48" : "text-muted-foreground")}>
          Notes
        </label>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setDraftNotes(activity.notes ?? "");
              setIsEditing(false);
            }}
            className={cn("inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition-colors", buttonTone)}
          >
            <X className="h-3 w-3" />
            Cancel
          </button>
          <button type="submit" className="inline-flex items-center gap-1 rounded-md bg-amber-400 px-2 py-1 text-xs font-semibold text-black transition-colors hover:bg-amber-300">
            <Check className="h-3 w-3" />
            Save
          </button>
        </div>
      </div>
      <textarea
        id={`notes-${activity.id}-${surface}`}
        name="notes"
        value={draftNotes}
        onChange={(event) => setDraftNotes(event.target.value)}
        maxLength={STOP_NOTES_MAX_LENGTH}
        rows={3}
        className={cn(
          "max-h-28 w-full resize-none overflow-y-auto rounded-xl border p-3 text-sm leading-6 outline-none transition-colors focus:border-amber-400 focus:ring-2 focus:ring-amber-400/25",
          surface === "map" ? "border-white/10 bg-white/5 text-white placeholder:text-white/35" : "border-border bg-background text-foreground placeholder:text-muted-foreground",
        )}
        placeholder="Notes"
      />
      <p className={cn("mt-1.5 text-right text-[11px]", remainingCharacters < 30 ? "text-amber-300" : surface === "map" ? "text-white/42" : "text-muted-foreground")}>
        {draftNotes.length}/{STOP_NOTES_MAX_LENGTH}
      </p>
    </form>
  );
}

function PoiDetailsCard({
  poi,
  details,
  isLoading,
  days,
  dayStatsById,
  maxActivitiesPerDay,
  activeDayId,
  readonly,
  isAdding,
  itineraryId,
  addPoiToTrip,
  onClose,
}: {
  poi: MapPoi;
  details: MapPoiDetails | null;
  isLoading: boolean;
  days: ItineraryDay[];
  dayStatsById: Map<string, { stops: number; totalMinutes: number }>;
  maxActivitiesPerDay: number;
  activeDayId: string;
  readonly: boolean;
  isAdding: boolean;
  itineraryId: string;
  addPoiToTrip: (formData: FormData) => Promise<void>;
  onClose: () => void;
}) {
  const [isDayMenuOpen, setIsDayMenuOpen] = useState(false);
  const activeDay = days.find((day) => day.id === activeDayId) ?? days[0];
  const activeDayStats = activeDay ? dayStatsById.get(activeDay.id) : null;
  const activeDayIsFull = (activeDayStats?.stops ?? 0) >= maxActivitiesPerDay;
  const allDaysFull = days.every((day) => (dayStatsById.get(day.id)?.stops ?? 0) >= maxActivitiesPerDay);
  const displayDetails = details ?? {
    ...poi,
    phone: null,
    website: null,
    googleMapsUrl: null,
    weekdayText: [],
    photoReference: null,
    photoAttributionHtml: null,
  };
  const categories = displayDetails.types.filter((type) => !["point_of_interest", "establishment"].includes(type)).slice(0, 3);
  const attribution = stripHtml(displayDetails.photoAttributionHtml);

  if (isLoading && !details) {
    return (
      <div className={SELECTED_MAP_CARD_CLASS}>
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-primary">Nearby place</p>
            <div className="mt-2 h-5 w-48 animate-pulse rounded-full bg-white/15" />
          </div>
          <button type="button" onClick={onClose} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white/65 transition-colors hover:bg-white/10 hover:text-white" aria-label="Close place details">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mb-3 h-28 animate-pulse rounded-xl border border-white/10 bg-gradient-to-br from-white/10 via-cyan-400/10 to-white/5" />
        <div className="grid gap-2">
          <div className="h-4 w-32 animate-pulse rounded-full bg-white/12" />
          <div className="h-4 w-56 animate-pulse rounded-full bg-white/12" />
          <div className="h-4 w-44 animate-pulse rounded-full bg-white/12" />
          <div className="h-11 w-full animate-pulse rounded-xl bg-primary/25" />
        </div>
      </div>
    );
  }

  return (
    <div className={SELECTED_MAP_CARD_CLASS}>
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-primary">Nearby place</p>
          <h3 className="mt-1 text-lg font-bold leading-tight">{displayDetails.name}</h3>
        </div>
        <button type="button" onClick={onClose} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white/65 transition-colors hover:bg-white/10 hover:text-white" aria-label="Close place details">
          <X className="h-4 w-4" />
        </button>
      </div>

      {displayDetails.photoReference ? (
        <div className="relative mb-3 h-28 overflow-hidden rounded-xl border border-white/10 bg-white/5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/places/photo?reference=${encodeURIComponent(displayDetails.photoReference)}&width=640`} alt="" className="h-full w-full object-cover" />
          {attribution ? <span className="absolute bottom-2 right-2 max-w-[70%] truncate rounded-full bg-black/55 px-2 py-1 text-[10px] text-white/75">Photo: {attribution}</span> : null}
        </div>
      ) : null}

      {isLoading ? <div className="mb-3 h-2 w-32 animate-pulse rounded-full bg-primary/35" /> : null}

      {categories.length ? (
        <div className="mb-3 flex flex-wrap gap-1.5">
          {categories.map((type) => (
            <span key={type} className={CATEGORY_CHIP_CLASS}>
              {formatPoiType(type)}
            </span>
          ))}
        </div>
      ) : null}

      <div className="grid gap-2 text-sm text-white/74">
        {typeof displayDetails.rating === "number" ? (
          <span className="inline-flex items-center gap-2">
            <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
            {displayDetails.rating.toFixed(1)}
            {displayDetails.userRatingsTotal ? <span className="text-white/45">({displayDetails.userRatingsTotal.toLocaleString("en")} reviews)</span> : null}
          </span>
        ) : null}
        {displayDetails.address ? (
          <span className="inline-flex min-w-0 items-start gap-2">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <span>{displayDetails.address}</span>
          </span>
        ) : null}
        <OpeningHoursDisclosure openNow={displayDetails.openNow} weekdayText={displayDetails.weekdayText} surface="map" compactLabels />
        {displayDetails.phone ? (
          <a href={`tel:${displayDetails.phone}`} className="inline-flex items-center gap-2 transition-colors hover:text-white">
            <Phone className="h-4 w-4 text-primary" />
            {displayDetails.phone}
          </a>
        ) : null}
        {displayDetails.website ? (
          <a href={displayDetails.website} target="_blank" rel="noreferrer" className="inline-flex min-w-0 items-center gap-2 transition-colors hover:text-white">
            <Globe className="h-4 w-4 shrink-0 text-primary" />
            <span className="truncate">{displayDetails.website}</span>
          </a>
        ) : null}
        {displayDetails.googleMapsUrl ? (
          <a href={displayDetails.googleMapsUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 transition-colors hover:text-white">
            <ExternalLink className="h-4 w-4 text-primary" />
            Open in Google Maps
          </a>
        ) : null}
      </div>

      {!readonly ? (
        <div className="relative mt-4 flex">
          {days.length <= 1 ? (
            <form action={addPoiToTrip} className="w-full">
              <input type="hidden" name="itineraryId" value={itineraryId} />
              <input type="hidden" name="dayId" value={activeDay?.id ?? ""} />
              <input type="hidden" name="googlePlaceId" value={displayDetails.placeId} />
              <Button type="submit" disabled={!activeDay || activeDayIsFull || isAdding} className="h-11 w-full rounded-xl bg-amber-400 text-black hover:bg-amber-300">
                {activeDayIsFull ? "Day is full" : isAdding ? "Adding..." : "Add to trip"}
              </Button>
            </form>
          ) : (
            <>
              <form action={addPoiToTrip} className="min-w-0 flex-1">
                <input type="hidden" name="itineraryId" value={itineraryId} />
                <input type="hidden" name="dayId" value={activeDay?.id ?? ""} />
                <input type="hidden" name="googlePlaceId" value={displayDetails.placeId} />
                <Button type="submit" disabled={!activeDay || activeDayIsFull || allDaysFull || isAdding} className="h-11 w-full rounded-l-xl rounded-r-none bg-amber-400 text-black hover:bg-amber-300">
                  {allDaysFull ? "All days are full" : activeDayIsFull ? "Current day full" : isAdding ? "Adding..." : "Add to trip"}
                </Button>
              </form>
              <button type="button" disabled={allDaysFull} onClick={() => setIsDayMenuOpen((current) => !current)} className="flex h-11 w-12 items-center justify-center rounded-r-xl border-l border-black/15 bg-amber-400 text-black transition-colors hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-50" aria-label="Choose day">
                <ChevronRight className={cn("h-4 w-4 transition-transform", isDayMenuOpen ? "rotate-90" : null)} />
              </button>
              {isDayMenuOpen ? (
                <div className="absolute bottom-full right-0 z-30 mb-2 max-h-64 w-64 overflow-y-auto rounded-xl border border-white/10 bg-card p-1 text-foreground shadow-2xl">
                  {days.map((day) => {
                    const stats = dayStatsById.get(day.id) ?? getDayStats([], day.transfer_estimates);
                    const isFull = stats.stops >= maxActivitiesPerDay;
                    return (
                      <form key={day.id} action={addPoiToTrip}>
                        <input type="hidden" name="itineraryId" value={itineraryId} />
                        <input type="hidden" name="dayId" value={day.id} />
                        <input type="hidden" name="googlePlaceId" value={displayDetails.placeId} />
                        <button type="submit" disabled={isFull || isAdding} className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors hover:bg-amber-400/10 hover:text-amber-100 disabled:cursor-not-allowed disabled:opacity-45">
                          <span>
                            <span className="block font-medium">Day {day.day_number}</span>
                            <span className="block text-xs text-muted-foreground">{formatDayTabMeta(day, stats)}</span>
                          </span>
                          {isFull ? <span className="text-xs uppercase tracking-wide text-muted-foreground">Full</span> : null}
                        </button>
                      </form>
                    );
                  })}
                </div>
              ) : null}
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}

function ActivityInsertionSlot({ label, disabled, onClick }: { label: string; disabled: boolean; onClick: () => void }) {
  return (
    <div className="group/edge relative mt-2 grid min-h-10 items-center py-1 pl-11 transition-all duration-200 hover:min-h-16 hover:py-2 focus-within:min-h-16 focus-within:py-2">
      <div className="absolute left-[17px] top-0 z-10 h-full w-1 bg-background" aria-hidden="true" />
      <div className="relative min-h-8 transition-all duration-200 group-hover/edge:min-h-12 group-focus-within/edge:min-h-12">
        <div className="absolute inset-0 flex items-center gap-2 text-[11px] font-medium text-amber-200/80 transition-all duration-200 group-hover/edge:scale-95 group-hover/edge:opacity-0 group-focus-within/edge:scale-95 group-focus-within/edge:opacity-0">
          <span className="h-px flex-1 border-t border-dashed border-amber-400/20" aria-hidden="true" />
          <span className="shrink-0 rounded-full border border-amber-400/25 bg-amber-400/[0.06] px-2.5 py-1">
            {label}
          </span>
          <span className="h-px flex-1 border-t border-dashed border-amber-400/20" aria-hidden="true" />
        </div>
        <button
          type="button"
          disabled={disabled}
          onClick={onClick}
          className="absolute inset-0 flex min-h-12 scale-[0.97] items-center justify-center gap-2 rounded-xl border border-dashed border-amber-400/35 bg-amber-400/[0.07] px-3 py-2 text-sm font-semibold text-amber-200 opacity-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] transition-all duration-200 hover:border-amber-400/60 hover:bg-amber-400/10 focus-visible:border-amber-400/60 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/25 group-hover/edge:scale-100 group-hover/edge:opacity-100 group-focus-within/edge:scale-100 group-focus-within/edge:opacity-100 disabled:cursor-not-allowed disabled:border-border disabled:bg-secondary/30 disabled:text-muted-foreground"
        >
          <Plus className="h-4 w-4" />
          {disabled ? "Day full" : "Add stop here"}
        </button>
      </div>
    </div>
  );
}

function WalkingConnector({
  mode,
  minutes,
  canInsert = false,
  disabled = false,
  onInsert,
}: {
  mode: ActivityTransferEstimate["travel_mode"] | null;
  minutes: number | null;
  canInsert?: boolean;
  disabled?: boolean;
  onInsert?: () => void;
}) {
  const modeLabel = mode === "transit" ? "by transit" : mode === "driving" ? "drive" : "walk";

  const isInsertable = Boolean(canInsert && onInsert);

  return (
    <div
      className={cn(
        "relative mt-2 grid min-h-12 items-center py-1 pl-11 transition-all duration-200",
        isInsertable ? "group/connector hover:min-h-16 hover:py-2 focus-within:min-h-16 focus-within:py-2" : null,
      )}
    >
      <div className="absolute left-[18px] top-0 h-full w-px bg-border" aria-hidden="true" />
      {isInsertable ? (
        <div className="relative min-h-10 transition-all duration-200 group-hover/connector:min-h-12 group-focus-within/connector:min-h-12">
          <div className="absolute inset-0 flex items-center gap-2 text-[11px] font-medium text-muted-foreground transition-all duration-200 group-hover/connector:scale-95 group-hover/connector:opacity-0 group-focus-within/connector:scale-95 group-focus-within/connector:opacity-0">
            <span className="h-px flex-1 border-t border-dashed border-border" aria-hidden="true" />
            <span className="shrink-0 rounded-full border border-border bg-background px-2.5 py-1">
              {minutes ? `Approx ${minutes} min ${modeLabel}` : "Travel time unavailable"}
            </span>
            <span className="h-px flex-1 border-t border-dashed border-border" aria-hidden="true" />
          </div>
          <button
            type="button"
            disabled={disabled}
            onClick={onInsert}
            className="absolute inset-0 flex min-h-12 scale-[0.97] items-center justify-center gap-2 rounded-xl border border-dashed border-amber-400/35 bg-amber-400/[0.07] px-3 py-2 text-sm font-semibold text-amber-200 opacity-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] transition-all duration-200 hover:border-amber-400/60 hover:bg-amber-400/10 focus-visible:border-amber-400/60 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/25 group-hover/connector:scale-100 group-hover/connector:opacity-100 group-focus-within/connector:scale-100 group-focus-within/connector:opacity-100 disabled:cursor-not-allowed disabled:border-border disabled:bg-secondary/30 disabled:text-muted-foreground"
          >
            <Plus className="h-4 w-4" />
            {disabled ? "Day full" : "Add stop here"}
          </button>
        </div>
      ) : (
        <div className="flex w-full items-center gap-2 text-[11px] font-medium text-muted-foreground">
          <span className="h-px flex-1 border-t border-dashed border-border" aria-hidden="true" />
          <span className="shrink-0 rounded-full border border-border bg-background px-2.5 py-1">
            {minutes ? `Approx ${minutes} min ${modeLabel}` : "Travel time unavailable"}
          </span>
          <span className="h-px flex-1 border-t border-dashed border-border" aria-hidden="true" />
        </div>
      )}
    </div>
  );
}

function SortableActivityBlock({
  activity,
  index,
  disabled,
  isSelected,
  selectedDetails,
  showStaticHours,
  isEditing,
  itineraryId,
  refSetter,
  onSelect,
  isConfirmingDelete,
  onConfirmDelete,
  onCancelDelete,
  onOpenAi,
  deleteActivity,
  saveNotes,
  children,
}: {
  activity: ItineraryActivity;
  index: number;
  disabled: boolean;
  isSelected: boolean;
  selectedDetails: MapPoiDetails | null;
  showStaticHours: boolean;
  isEditing: boolean;
  itineraryId: string;
  refSetter: (node: HTMLDivElement | null) => void;
  onSelect: () => void;
  isConfirmingDelete: boolean;
  onConfirmDelete: () => void;
  onCancelDelete: () => void;
  onOpenAi: () => void;
  deleteActivity: (formData: FormData, after: () => void) => Promise<void>;
  saveNotes: (formData: FormData, after: () => void) => Promise<void>;
  children: ReactNode;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: activity.id, disabled });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div ref={setNodeRef} style={style} className={cn(isDragging ? "relative z-30 opacity-80" : null)}>
      <ActivityTimelineCard
        refSetter={refSetter}
        activity={activity}
        index={index}
        isSelected={isSelected}
        selectedDetails={selectedDetails}
        showStaticHours={showStaticHours}
        isEditing={isEditing}
        itineraryId={itineraryId}
        dragHandleProps={isEditing ? { ...attributes, ...listeners } : undefined}
        onSelect={onSelect}
        isConfirmingDelete={isConfirmingDelete}
        onConfirmDelete={onConfirmDelete}
        onCancelDelete={onCancelDelete}
        onOpenAi={onOpenAi}
        deleteActivity={deleteActivity}
        saveNotes={saveNotes}
      />
      {children}
    </div>
  );
}

function ActivityTimelineCard({
  activity,
  index,
  isSelected,
  selectedDetails,
  showStaticHours,
  isEditing,
  itineraryId,
  onSelect,
  isConfirmingDelete,
  onConfirmDelete,
  onCancelDelete,
  onOpenAi,
  deleteActivity,
  saveNotes,
  dragHandleProps,
  refSetter,
}: {
  activity: ItineraryActivity;
  index: number;
  isSelected: boolean;
  selectedDetails: MapPoiDetails | null;
  showStaticHours: boolean;
  isEditing: boolean;
  itineraryId: string;
  onSelect: () => void;
  isConfirmingDelete: boolean;
  onConfirmDelete: () => void;
  onCancelDelete: () => void;
  onOpenAi: () => void;
  deleteActivity: (formData: FormData, after: () => void) => Promise<void>;
  saveNotes: (formData: FormData, after: () => void) => Promise<void>;
  dragHandleProps?: HTMLAttributes<HTMLSpanElement>;
  refSetter: (node: HTMLDivElement | null) => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const providerDetails = isSelected ? getActivityProviderDetails(activity) : null;
  const displayDetails = selectedDetails ?? null;
  const providerTypes = uniqueCategoryLabels(
    ...[...(displayDetails?.types ?? []), ...(providerDetails?.types ?? [])]
      .filter((type) => !["point_of_interest", "establishment"].includes(type))
      .map(formatPoiType),
  ).slice(0, 2);
  const rating = displayDetails?.rating ?? providerDetails?.rating ?? null;
  const reviews = displayDetails?.userRatingsTotal ?? providerDetails?.userRatingsTotal ?? null;
  const openNow = displayDetails?.openNow ?? providerDetails?.openNow ?? null;
  const weeklyHours = getWeeklyHours(displayDetails?.weekdayText, providerDetails?.weekdayText);
  const phone = displayDetails?.phone ?? providerDetails?.phone ?? null;
  const website = displayDetails?.website ?? null;

  return (
    <div ref={refSetter} className="relative scroll-mt-[28rem] pl-11">
      <div
        className={cn(
          "absolute left-0 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full border text-sm font-bold shadow-lg",
          isSelected ? "border-primary bg-primary text-primary-foreground shadow-primary/25 ring-4 ring-primary/15" : "border-border bg-card text-foreground",
        )}
        aria-hidden="true"
      >
        {index + 1}
      </div>
      <div
        role="button"
        tabIndex={0}
        onClick={(event) => {
          event.stopPropagation();
          onSelect();
        }}
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget) {
            return;
          }

          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            event.stopPropagation();
            onSelect();
          }
        }}
        className={cn(
          "group relative w-full rounded-2xl border bg-card/90 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
          "overflow-hidden",
          isSelected
            ? "border-primary bg-card shadow-xl shadow-primary/10 ring-1 ring-primary/30"
            : "border-border hover:border-primary/40 hover:bg-card",
        )}
        aria-pressed={isSelected}
      >
        <div className={cn("relative overflow-hidden border-b border-border transition-[height] duration-300", isSelected ? "h-32 sm:h-36" : "h-28 sm:h-32")}>
          <PlaceImage image={activity.image} alt="" size="selected" className="transition-transform duration-300 group-hover:scale-105" />
            <div className="absolute inset-0 z-30 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
          {isSelected ? (
            <div className="absolute bottom-3 left-4 z-40 rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground">Selected stop</div>
          ) : null}
          <PhotoAttribution image={activity.image} className="absolute bottom-3 right-4 z-40 max-w-[45%] truncate" />
        </div>
        <div className="p-4">
          <>
          <div className="mb-2 flex flex-wrap items-center gap-2 pr-10">
              {isEditing ? (
                <span {...dragHandleProps} className="inline-flex cursor-grab touch-none items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs text-amber-200 active:cursor-grabbing">
                  <GripVertical className="h-3 w-3" />
                  Drag
                </span>
              ) : null}
              {activity.category ? <span className={CATEGORY_CHIP_CLASS}>{activity.category}</span> : null}
              {providerTypes.map((type) => (
                <span key={type} className={CATEGORY_CHIP_CLASS}>{type}</span>
              ))}
              {isSelected ? (
                <span className="rounded-full border border-primary/30 bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
                  Active on map - click to clear
                </span>
              ) : null}
              {isEditing ? (
                <div className="absolute right-3 top-3 z-50 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                  <button
                    type="button"
                    data-activity-delete-trigger
                    onClick={(event) => {
                      event.stopPropagation();
                      setMenuOpen((current) => !current);
                    }}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-black/55 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                    aria-label="Activity actions"
                    aria-expanded={menuOpen}
                  >
                    <MoreVertical className="h-4 w-4" />
                  </button>
                  {menuOpen ? (
                    <>
                      <button
                        type="button"
                        className="fixed inset-0 z-40 cursor-default"
                        onClick={(event) => {
                          event.stopPropagation();
                          setMenuOpen(false);
                          onCancelDelete();
                        }}
                        aria-label="Close activity actions"
                      />
                      <div className="absolute right-0 top-full z-50 mt-2 w-48 rounded-xl border border-border bg-card p-1 shadow-xl" onClick={(event) => event.stopPropagation()}>
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            setMenuOpen(false);
                            onCancelDelete();
                            onOpenAi();
                          }}
                          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary"
                        >
                          <Sparkles className="h-4 w-4" />
                          AI
                        </button>
                        {isConfirmingDelete ? (
                          <form
                            action={(formData) =>
                              deleteActivity(formData, () => {
                                onCancelDelete();
                                setMenuOpen(false);
                              })
                            }
                            data-activity-delete-confirm
                          >
                            <input type="hidden" name="itineraryId" value={itineraryId} />
                            <input type="hidden" name="activityId" value={activity.id} />
                            <button type="submit" data-activity-delete-confirm className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-red-300 transition-colors hover:bg-red-500/10 hover:text-red-200" aria-label="Confirm delete activity">
                              <Trash2 className="h-4 w-4" />
                              Confirm delete
                            </button>
                          </form>
                        ) : (
                          <button type="button" data-activity-delete-trigger onClick={onConfirmDelete} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-red-400 transition-colors hover:bg-red-500/10 hover:text-red-300" aria-label="Delete activity">
                            <Trash2 className="h-4 w-4" />
                            Delete
                          </button>
                        )}
                      </div>
                    </>
                  ) : null}
                </div>
              ) : null}
          </div>
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <h3 className="text-base font-semibold leading-snug text-foreground">{activity.title}</h3>
              {activity.description ? <p className={cn("mt-1 text-sm leading-6 text-muted-foreground", isSelected ? "line-clamp-4" : "line-clamp-2")}>{activity.description}</p> : null}
            </div>
          </div>
          <div className="mt-3 grid gap-2 text-xs text-muted-foreground">
            {isSelected && typeof rating === "number" ? (
              <span className="inline-flex items-center gap-1.5 lg:hidden">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                {rating.toFixed(1)}
                {reviews ? <span>({reviews.toLocaleString("en")} reviews)</span> : null}
              </span>
            ) : null}
            {activity.estimated_duration_minutes ? <span className="inline-flex items-center gap-1.5">
              <Timer className="h-3.5 w-3.5 text-primary" />
              {`${activity.estimated_duration_minutes} min suggested`}
            </span> : null}
            <span className="inline-flex min-w-0 items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" />
              <span className="truncate">{activity.address || activity.place_name || "Location pending"}</span>
            </span>
            {isSelected ? (
              <div className="lg:hidden">
                <OpeningHoursDisclosure openNow={openNow} weekdayText={weeklyHours} surface="timeline" compactLabels={showStaticHours} />
              </div>
            ) : null}
            {isSelected && phone ? (
              <a href={`tel:${phone}`} onClick={(event) => event.stopPropagation()} className="inline-flex items-center gap-1.5 transition-colors hover:text-foreground lg:hidden">
                <Phone className="h-3.5 w-3.5 text-primary" />
                {phone}
              </a>
            ) : null}
            {isSelected && website ? (
              <a href={website} target="_blank" rel="noreferrer" onClick={(event) => event.stopPropagation()} className="inline-flex min-w-0 items-center gap-1.5 transition-colors hover:text-foreground lg:hidden">
                <Globe className="h-3.5 w-3.5 shrink-0 text-primary" />
                <span className="truncate">{website}</span>
              </a>
            ) : null}
          </div>
          {activity.notes || isSelected ? (
            <div className="mt-3">
              <StopNotesSection
                activity={activity}
                itineraryId={itineraryId}
                canEdit={isEditing && isSelected}
                saveNotes={saveNotes}
                surface="timeline"
              />
            </div>
          ) : null}
          </>
        </div>
      </div>
    </div>
  );
}

function isPremiumLimitError(message: string) {
  const normalized = message.toLowerCase();
  return (
    normalized.includes("ai trip generation limit") ||
    normalized.includes("ai edit limit") ||
    normalized.includes("upgrade to pro") ||
    normalized.includes("unlock this trip with trip pass") ||
    normalized.includes("premium")
  );
}

function getPremiumContextForAiAction(action: string): PremiumPromptContext {
  return action === "regenerate_trip" || action === "regenerate_trip_current_days" ? "ai_trip_generation" : "ai_edit";
}

function getReachedLimitLabel(context: PremiumPromptContext, billing?: ItineraryBillingView) {
  if (context === "generic") return null;

  const entitlementKind = billing?.entitlementKind ?? "free";
  const limits = getLimitsForEntitlement(entitlementKind);
  if (context === "day_limit") {
    return `${limits.maxDaysPerTrip}/${limits.maxDaysPerTrip} days added`;
  }

  const limit =
    context === "ai_trip_generation"
      ? entitlementKind === "trip_pass"
        ? limits.aiTripsForTrip
        : limits.aiTripsPerMonth
      : entitlementKind === "trip_pass"
        ? limits.aiEditsForTrip
        : limits.aiEditsPerMonth;

  if (typeof limit !== "number") return null;

  return context === "ai_trip_generation" ? `${limit}/${limit} AI trips generated` : `${limit}/${limit} AI edits used`;
}

function formatNextMonthlyResetDate() {
  const now = new Date();
  const resetDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(resetDate);
}

function AiActionModal({
  itinerary,
  modal,
  activeDay,
  selectedActivity,
  onClose,
  onPremiumRequired,
  onApplied,
}: {
  itinerary: ItineraryViewModel;
  modal: ActiveAiModal;
  activeDay: ItineraryDay | undefined;
  selectedActivity: ItineraryActivity | null;
  onClose: () => void;
  onPremiumRequired: (context: PremiumPromptContext) => void;
  onApplied: () => void;
}) {
  const [run, setRun] = useState<AiEditRunPreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadingAction, setLoadingAction] = useState<string | null>(null);
  const [applying, setApplying] = useState(false);
  const [selectionId, setSelectionId] = useState<string | undefined>();
  const modalTitle =
    modal.scope === "trip"
      ? "AI trip tools"
      : modal.scope === "title"
        ? "AI title tools"
        : modal.scope === "day"
          ? "AI day tools"
          : "AI stop tools";

  async function closeModal() {
    if (run?.id) {
      try {
        await cancelAiEditRun({ itineraryId: itinerary.id, runId: run.id });
      } catch {
        // Closing should not be blocked by preview cleanup.
      }
    }
    onClose();
  }

  async function createPreview(action: string) {
    setError(null);
    setLoadingAction(action);
    trackEvent(analyticsEvents.aiActionClicked, {
      surface: "itinerary_ai_modal",
      action,
      scope: modal.scope,
    });

    let response: AiEditActionResponse;
    try {
      if (action === "regenerate_trip") {
        response = await regenerateTrip({ itineraryId: itinerary.id });
      } else if (action === "regenerate_trip_current_days") {
        response = await regenerateTrip({ itineraryId: itinerary.id, dayCountMode: "current" });
      } else if (action === "generate_title_suggestions") {
        response = await generateTripTitleSuggestions({ itineraryId: itinerary.id });
      } else if (action === "generate_day_title_description_suggestions") {
        if (modal.scope !== "day") throw new Error("Select a day first.");
        response = await generateDayTitleDescriptionSuggestions({ itineraryId: itinerary.id, dayId: modal.dayId });
      } else if (action === "regenerate_day") {
        if (modal.scope !== "day") throw new Error("Select a day first.");
        response = await regenerateDay({ itineraryId: itinerary.id, dayId: modal.dayId });
      } else if (action === "relax_day" || action === "pack_day" || action === "reduce_walking") {
        if (modal.scope !== "day") throw new Error("Select a day first.");
        response = await adjustDayPace({
          itineraryId: itinerary.id,
          dayId: modal.dayId,
          pace: action === "relax_day" ? "relaxed" : action === "pack_day" ? "packed" : "reduce_walking",
        });
      } else if (action === "replace_activity" || action === "nearby_activity_alternative") {
        if (modal.scope !== "activity") throw new Error("Select a stop first.");
        response = await proposeActivityReplacement({
          itineraryId: itinerary.id,
          activityId: modal.activityId,
          mode: action === "nearby_activity_alternative" ? "nearby" : "replacement",
        });
      } else if (action === "shorten_activity" || action === "make_activity_immersive") {
        if (modal.scope !== "activity") throw new Error("Select a stop first.");
        response = await adjustActivityDetails({
          itineraryId: itinerary.id,
          activityId: modal.activityId,
          mode: action === "shorten_activity" ? "shorter" : "immersive",
        });
      } else {
        throw new Error("Unsupported AI action.");
      }

      if (!response.ok || !response.run) {
        throw new Error(response.error ?? "The AI preview could not be generated.");
      }

      setRun(response.run);
      trackEvent(analyticsEvents.aiPreviewGenerated, {
        surface: "itinerary_ai_modal",
        action: response.run.action,
        scope: response.run.scope,
        preview_kind: response.run.payload.kind,
      });
      if (response.run.payload.kind === "title_suggestions" || response.run.payload.kind === "day_title_description_suggestions") {
        setSelectionId(response.run.payload.suggestions[0]?.id);
      } else if (response.run.payload.kind === "activity_replacement") {
        setSelectionId(response.run.payload.candidates[0]?.id);
      } else {
        setSelectionId(undefined);
      }
    } catch (previewError) {
      const message = previewError instanceof Error ? previewError.message : "The AI preview could not be generated.";
      if (isPremiumLimitError(message)) {
        onPremiumRequired(getPremiumContextForAiAction(action));
        return;
      }
      setError(message);
    } finally {
      setLoadingAction(null);
    }
  }

  async function applyPreview() {
    if (!run) return;
    setApplying(true);
    setError(null);

    try {
      const response = await applyAiEditRun({ itineraryId: itinerary.id, runId: run.id, selectionId });
      if (!response.ok) {
        throw new Error(response.error ?? "The AI preview could not be applied.");
      }
      trackEvent(analyticsEvents.aiPreviewApplied, {
        surface: "itinerary_ai_modal",
        action: run.action,
        scope: run.scope,
        preview_kind: run.payload.kind,
      });
      onApplied();
    } catch (applyError) {
      setError(applyError instanceof Error ? applyError.message : "The AI preview could not be applied.");
    } finally {
      setApplying(false);
    }
  }

  const originalDayCount = getOriginalDayCount(itinerary);
  const currentDayCount = itinerary.days.length || originalDayCount;
  const tripActions =
    originalDayCount === currentDayCount
      ? [{ id: "regenerate_trip", title: "Regenerate full trip", description: "Create a full replacement preview while preserving destination, dates, ownership, and sharing state." }]
      : [
          { id: "regenerate_trip", title: `Regenerate with original ${originalDayCount} days`, description: "Use the trip date range to decide the replacement length." },
          { id: "regenerate_trip_current_days", title: `Regenerate with current ${currentDayCount} days`, description: "Use the number of days currently shown in the day scroll bar." },
        ];
  const actions =
    modal.scope === "trip"
      ? tripActions
      : modal.scope === "title"
        ? [{ id: "generate_title_suggestions", title: "Generate new trip title", description: "Suggest alternative titles from the destination, dates, days, and stops." }]
        : modal.scope === "day"
          ? [
              { id: "generate_day_title_description_suggestions", title: "Generate new day title and description", description: "Suggest alternative day copy without changing stops, dates, or mapped places." },
              { id: "regenerate_day", title: "Regenerate day", description: "Create a replacement preview for only the selected day." },
              { id: "relax_day", title: "Make day more relaxed", description: "Reduce intensity while keeping the day coherent." },
              { id: "pack_day", title: "Make day more packed", description: "Add or replace stops up to the daily limit." },
              { id: "reduce_walking", title: "Reduce walking", description: "Prefer closer alternatives or better ordering when route data allows." },
            ]
          : [
              { id: "replace_activity", title: "Propose replacement activity", description: "Suggest Google Place-backed candidates for this stop." },
              { id: "shorten_activity", title: "Make this stop shorter", description: "Adjust duration and guidance without changing the mapped place." },
              { id: "make_activity_immersive", title: "Make this stop more immersive", description: "Improve visit guidance without changing the mapped place." },
              { id: "nearby_activity_alternative", title: "Find nearby alternative", description: "Suggest alternatives near this stop when coordinates allow." },
            ];

  if (typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-[120] bg-background/45 p-0 text-foreground backdrop-blur-xs md:grid md:place-items-center md:p-6" role="dialog" aria-modal="true" aria-label={modalTitle}>
      <button type="button" className="absolute inset-0 cursor-default" onClick={closeModal} aria-label="Close AI tools" />
      <div className="fixed inset-x-0 bottom-0 z-10 max-h-[88dvh] overflow-y-auto rounded-t-3xl border border-border bg-card p-4 shadow-2xl md:relative md:inset-auto md:w-full md:max-w-2xl md:rounded-2xl md:p-5">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              <Sparkles className="h-3.5 w-3.5" />
              AI preview
            </div>
            <h2 className="mt-3 text-xl font-semibold tracking-tight">{modalTitle}</h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              {modal.scope === "day" && activeDay ? `Day ${activeDay.day_number}: ${activeDay.title ?? "Untitled day"}` : null}
              {modal.scope === "activity" && selectedActivity ? selectedActivity.title : null}
              {modal.scope === "trip" ? "Preview large changes before applying them." : null}
              {modal.scope === "title" ? "Choose one title suggestion before applying it." : null}
            </p>
          </div>
          <Button type="button" variant="ghost" size="icon-sm" onClick={closeModal} aria-label="Close">
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="grid gap-2">
          {actions.map((action) => (
            <button
              key={action.id}
              type="button"
              disabled={Boolean(loadingAction) || applying}
              onClick={() => createPreview(action.id)}
              className="flex min-h-16 w-full items-start gap-3 rounded-xl border border-border bg-background/70 px-4 py-3 text-left transition-colors hover:border-primary/40 hover:bg-primary/5 disabled:cursor-wait disabled:opacity-60"
            >
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-foreground">{loadingAction === action.id ? "Generating preview..." : action.title}</span>
                <span className="mt-1 block text-xs leading-5 text-muted-foreground">{action.description}</span>
              </span>
            </button>
          ))}
        </div>

        {error ? <p className="mt-4 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p> : null}

        {run ? (
          <div className="mt-5 rounded-2xl border border-border bg-background/70 p-4">
            <AiPreviewContent run={run} selectionId={selectionId} onSelectionChange={setSelectionId} />
            <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" onClick={closeModal} disabled={applying}>
                Cancel
              </Button>
              <Button
                type="button"
                onClick={applyPreview}
                disabled={
                  applying ||
                  (run.payload.kind === "activity_replacement" && !selectionId) ||
                  (run.payload.kind === "title_suggestions" && !selectionId) ||
                  (run.payload.kind === "day_title_description_suggestions" && !selectionId)
                }
              >
                {applying ? "Applying..." : "Apply preview"}
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}

function AiPreviewContent({
  run,
  selectionId,
  onSelectionChange,
}: {
  run: AiEditRunPreview;
  selectionId: string | undefined;
  onSelectionChange: (id: string) => void;
}) {
  const payload = run.payload;

  if (payload.kind === "title_suggestions") {
    return (
      <div>
        <p className="text-sm font-semibold">Choose a title</p>
        <div className="mt-3 grid gap-2">
          {payload.suggestions.map((suggestion) => (
            <button
              key={suggestion.id}
              type="button"
              onClick={() => onSelectionChange(suggestion.id)}
              className={cn(
                "rounded-xl border px-3 py-3 text-left transition-colors",
                selectionId === suggestion.id ? "border-primary bg-primary/10 text-foreground" : "border-border bg-card hover:border-primary/40",
              )}
            >
              <span className="block text-sm font-semibold">{suggestion.title}</span>
              <PreviewRationale value={suggestion.rationale} />
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (payload.kind === "day_title_description_suggestions") {
    return (
      <div>
        <p className="text-sm font-semibold">Choose a day title and description</p>
        <div className="mt-3 grid gap-2">
          {payload.suggestions.map((suggestion) => (
            <button
              key={suggestion.id}
              type="button"
              onClick={() => onSelectionChange(suggestion.id)}
              className={cn(
                "rounded-xl border px-3 py-3 text-left transition-colors",
                selectionId === suggestion.id ? "border-primary bg-primary/10 text-foreground" : "border-border bg-card hover:border-primary/40",
              )}
            >
              <span className="block text-sm font-semibold">{suggestion.title}</span>
              <span className="mt-1 block text-xs leading-5 text-muted-foreground">{suggestion.summary}</span>
              <PreviewRationale value={suggestion.rationale} />
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (payload.kind === "trip_replacement") {
    return (
      <div>
        <p className="text-sm font-semibold">Full trip replacement preview</p>
        <p className="mt-1 text-xs leading-5 text-amber-200">{payload.warning}</p>
        <p className="mt-3 text-sm font-medium">{payload.title}</p>
        <div className="mt-3 max-h-80 space-y-3 overflow-y-auto pr-1">
          {payload.days.map((day) => (
            <AiDayPreview key={`${day.dayNumber}-${day.title}`} day={day} />
          ))}
        </div>
      </div>
    );
  }

  if (payload.kind === "day_replacement") {
    return (
      <div>
        <p className="text-sm font-semibold">Selected day replacement preview</p>
        {payload.warning ? <p className="mt-1 text-xs leading-5 text-amber-200">{payload.warning}</p> : null}
        <PreviewRationale value={payload.rationale} />
        <div className="mt-3">
          <AiDayPreview day={payload.day} />
        </div>
      </div>
    );
  }

  if (payload.kind === "activity_replacement") {
    return (
      <div>
        <p className="text-sm font-semibold">Choose a replacement stop</p>
        {payload.warning ? <p className="mt-1 text-xs leading-5 text-amber-200">{payload.warning}</p> : null}
        <div className="mt-3 grid gap-2">
          {payload.candidates.map((candidate) => (
            <button
              key={candidate.id}
              type="button"
              onClick={() => onSelectionChange(candidate.id)}
              className={cn(
                "rounded-xl border px-3 py-3 text-left transition-colors",
                selectionId === candidate.id ? "border-primary bg-primary/10" : "border-border bg-card hover:border-primary/40",
              )}
            >
              <AiActivityPreview activity={candidate} />
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div>
      <p className="text-sm font-semibold">Detail adjustment preview</p>
      <PreviewRationale value={payload.rationale} />
      <div className="mt-3 grid gap-2 text-sm">
        {payload.patch.description ? <PreviewField label="Description" value={payload.patch.description} /> : null}
        {"notes" in payload.patch && payload.patch.notes ? <PreviewField label="Notes" value={payload.patch.notes} /> : null}
        {"category" in payload.patch && payload.patch.category ? <PreviewField label="Category" value={payload.patch.category} /> : null}
        {"estimatedDurationMinutes" in payload.patch && payload.patch.estimatedDurationMinutes ? <PreviewField label="Duration" value={`${payload.patch.estimatedDurationMinutes} min`} /> : null}
        <p className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">Mapped place, coordinates, and Google Place ID stay unchanged.</p>
      </div>
    </div>
  );
}

function AiDayPreview({ day }: { day: { dayNumber: number; title: string; summary: string; activities: ResolvedAiActivity[] } }) {
  return (
    <div className="rounded-xl border border-border bg-card p-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-primary">Day {day.dayNumber}</p>
          <p className="mt-1 text-sm font-semibold">{day.title}</p>
        </div>
        <span className="rounded-full border border-border bg-secondary px-2.5 py-1 text-xs text-muted-foreground">{day.activities.length} stops</span>
      </div>
      <p className="mt-2 text-xs leading-5 text-muted-foreground">{day.summary}</p>
      <div className="mt-3 grid gap-2">
        {day.activities.map((activity, index) => (
          <div key={`${activity.id}-${index}`} className="rounded-lg border border-border bg-background/60 px-3 py-2">
            <AiActivityPreview activity={activity} index={index} />
          </div>
        ))}
      </div>
    </div>
  );
}

function AiActivityPreview({ activity, index }: { activity: ResolvedAiActivity; index?: number }) {
  return (
    <div className="min-w-0">
      <p className="text-sm font-semibold">
        {typeof index === "number" ? `${index + 1}. ` : null}
        {activity.title}
      </p>
      <p className="mt-1 text-xs leading-5 text-muted-foreground">{activity.description}</p>
      <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] text-muted-foreground">
        <span className={CATEGORY_CHIP_CLASS}>{activity.category}</span>
        {activity.estimatedDurationMinutes ? <span className="rounded-full bg-secondary px-2 py-1">{activity.estimatedDurationMinutes} min</span> : null}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">{activity.place.address || activity.place.name}</p>
      {activity.placeResolutionMessage ? <p className="mt-1 text-xs text-amber-200">{activity.placeResolutionMessage}</p> : null}
      <PreviewRationale value={activity.rationale} />
    </div>
  );
}

function PreviewRationale({ value }: { value?: string | null }) {
  if (!value) return null;

  return (
    <p className="mt-2 rounded-lg border border-border bg-secondary/50 px-2.5 py-2 text-[11px] leading-5 text-muted-foreground">
      <span className="block text-[10px] font-semibold uppercase tracking-wide text-primary">Why this fits</span>
      {value}
    </p>
  );
}

function PreviewField({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-card px-3 py-2">
      <p className="text-xs font-medium uppercase tracking-wide text-primary">{label}</p>
      <p className="mt-1 text-sm leading-6 text-muted-foreground">{value}</p>
    </div>
  );
}

function getOriginalDayCount(itinerary: ItineraryViewModel) {
  if (!itinerary.start_date || !itinerary.end_date) {
    return 1;
  }

  const start = new Date(`${itinerary.start_date}T00:00:00.000Z`);
  const end = new Date(`${itinerary.end_date}T00:00:00.000Z`);
  const diff = end.getTime() - start.getTime();
  const days = Math.floor(diff / 86_400_000) + 1;
  return Math.min(Math.max(days, 1), 21);
}

function BottomSheet({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  if (typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-[80] bg-black/60 md:hidden" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" className="absolute inset-0 cursor-default" onClick={onClose} aria-label="Close" />
      <div className="fixed inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto rounded-t-3xl border border-border bg-card p-2 shadow-2xl">
        <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-muted-foreground/30" />
        <div className="flex items-center justify-between px-3 py-2">
          <p className="text-sm font-semibold">{title}</p>
          <Button type="button" variant="ghost" size="icon-sm" onClick={onClose} aria-label="Close">
            <X className="h-4 w-4" />
          </Button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function CollaborationModal({ itineraryId, onClose }: { itineraryId: string; onClose: () => void }) {
  if (typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-[120] bg-background/45 p-4 backdrop-blur-xs md:grid md:place-items-center" role="dialog" aria-modal="true" aria-label="Collaborate on this trip">
      <button type="button" className="absolute inset-0 cursor-default" onClick={onClose} aria-label="Close collaboration modal" />
      <div className="relative z-10 mx-auto flex max-h-[88dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl md:max-h-[82dvh]">
        <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              <Users className="h-3.5 w-3.5" />
              Private collaboration
            </div>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight">Collaborate on this trip</h2>
            <p className="mt-1 text-sm text-muted-foreground">Search existing Travelplanio users, invite editors, and manage who can work on this itinerary.</p>
          </div>
          <Button type="button" variant="ghost" size="icon-sm" onClick={onClose} aria-label="Close">
            <X className="h-4 w-4" />
          </Button>
        </div>
        <div className="overflow-y-auto p-5">
          <CollaborationPanel itineraryId={itineraryId} />
        </div>
      </div>
    </div>,
    document.body,
  );
}

function CollaborationPanel({ itineraryId }: { itineraryId: string }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<CollaborationUserResult[]>([]);
  const [collaborators, setCollaborators] = useState<ItineraryCollaboratorView[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingCollaborators, setLoadingCollaborators] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadCollaborators = useCallback(async () => {
    setLoadingCollaborators(true);
    try {
      const response = await listItineraryCollaborators(itineraryId);
      if (response.ok) {
        setCollaborators(response.data);
      } else {
        setError(response.error);
      }
    } finally {
      setLoadingCollaborators(false);
    }
  }, [itineraryId]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      loadCollaborators();
    });

    return () => window.clearTimeout(timeoutId);
  }, [loadCollaborators]);

  async function searchUsers() {
    const trimmed = query.trim();
    setMessage(null);
    setError(null);

    if (trimmed.length < 2) {
      setResults([]);
      setError("Enter at least 2 characters.");
      return;
    }

    setLoading(true);
    try {
      const response = await searchUsersForCollaboration({ itineraryId, query: trimmed });
      if (!response.ok) {
        throw new Error(response.error);
      }
      setResults(response.data);
      if (!response.data.length) {
        setMessage("No Travelplanio user found with that email or username.");
      }
    } catch (searchError) {
      setError(searchError instanceof Error ? searchError.message : "User search failed.");
    } finally {
      setLoading(false);
    }
  }

  async function invite(userId: string) {
    setMessage(null);
    setError(null);
    const response = await addItineraryCollaborator({ itineraryId, userId });
    if (!response.ok) {
      setError(response.error);
      return;
    }

    setMessage(response.message ?? "Collaborator invited.");
    setResults((current) => current.filter((user) => user.userId !== userId));
    await loadCollaborators();
  }

  async function remove(userId: string) {
    setMessage(null);
    setError(null);
    const response = await removeItineraryCollaborator({ itineraryId, userId });
    if (!response.ok) {
      setError(response.error);
      return;
    }

    setMessage(response.message ?? "Collaborator removed.");
    await loadCollaborators();
  }

  return (
    <div className="grid gap-6">
      <div className="rounded-xl border border-border bg-background/70 p-4">
        <label htmlFor="collaboration-search" className="text-sm font-medium text-foreground">
          Search by email or username
        </label>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
          <input
            id="collaboration-search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                searchUsers();
              }
            }}
            placeholder="Search by email or username"
            className="h-11 min-w-0 flex-1 rounded-lg border border-border bg-card px-3 text-sm outline-none transition-colors focus:border-primary"
          />
          <Button type="button" onClick={searchUsers} disabled={loading} className="h-11">
            {loading ? "Searching..." : "Search"}
          </Button>
        </div>

        {error ? <p className="mt-3 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p> : null}
        {message ? <p className="mt-3 rounded-md border border-sky-500/25 bg-sky-500/10 px-3 py-2 text-sm text-sky-300">{message}</p> : null}

        {results.length ? (
          <div className="mt-4 grid gap-2">
            {results.map((user) => (
              <div key={user.userId} className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-3">
                <UserIdentity user={user} />
                <Button type="button" size="sm" onClick={() => invite(user.userId)}>
                  <UserPlus className="h-4 w-4" />
                  Invite
                </Button>
              </div>
            ))}
          </div>
        ) : null}
      </div>

      <div className="rounded-xl border border-border bg-background/70 p-4">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-foreground">Collaborators</h3>
            <p className="text-xs text-muted-foreground">Editors can view and edit itinerary content.</p>
          </div>
          <span className="rounded-full border border-border bg-card px-2.5 py-1 text-xs text-muted-foreground">
            {loadingCollaborators ? "Loading..." : `${collaborators.length} editor${collaborators.length === 1 ? "" : "s"}`}
          </span>
        </div>
        {loadingCollaborators ? (
          <CollaboratorSkeleton />
        ) : collaborators.length ? (
          <div className="grid gap-2">
            {collaborators.map((collaborator) => (
              <div key={collaborator.userId} className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-3">
                <UserIdentity user={collaborator} secondary="Editor" />
                <Button type="button" size="sm" variant="outline" onClick={() => remove(collaborator.userId)}>
                  Remove
                </Button>
              </div>
            ))}
          </div>
        ) : (
          <p className="rounded-xl border border-dashed border-border bg-card px-3 py-6 text-center text-sm text-muted-foreground">No collaborators yet.</p>
        )}
      </div>
    </div>
  );
}

function CollaboratorSkeleton() {
  return (
    <div className="grid gap-2" aria-label="Loading collaborators">
      {[0, 1].map((item) => (
        <div key={item} className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-3">
          <div className="min-w-0 flex-1">
            <div className="h-4 w-36 animate-pulse rounded-full bg-secondary" />
            <div className="mt-2 h-3 w-52 animate-pulse rounded-full bg-secondary/70" />
          </div>
          <div className="h-8 w-20 animate-pulse rounded-md bg-secondary" />
        </div>
      ))}
    </div>
  );
}

function UserIdentity({ user, secondary }: { user: CollaborationUserResult; secondary?: string }) {
  return (
    <div className="min-w-0">
      <p className="truncate text-sm font-medium text-foreground">{user.displayName || user.username}</p>
      <p className="truncate text-xs text-muted-foreground">{secondary ? `${secondary} - @${user.username}` : user.email ? `@${user.username} - ${user.email}` : `@${user.username}`}</p>
    </div>
  );
}

function DeleteTripPanel({ itineraryId, optimisticDeleting, onCancel, onDeleteStart }: { itineraryId: string; optimisticDeleting: boolean; onCancel: () => void; onDeleteStart: () => void }) {
  return (
    <>
      <div className="px-3 py-2">
        <p className="text-sm font-medium">Delete this trip?</p>
        <p className="mt-1 text-xs text-muted-foreground">This removes the itinerary from your account.</p>
      </div>
      <div className="grid grid-cols-2 gap-2 p-2 pt-1">
        <Button type="button" size="sm" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <form
          action={async (formData) => {
            onDeleteStart();
            await deleteItineraryAction(formData);
          }}
        >
          <input type="hidden" name="itineraryId" value={itineraryId} />
          <input type="hidden" name="redirectTo" value="/app" />
          <Button type="submit" size="sm" disabled={optimisticDeleting} className="w-full bg-red-500 text-white hover:bg-red-500/90 disabled:opacity-70">
            {optimisticDeleting ? "Deleting..." : "Delete"}
          </Button>
        </form>
      </div>
    </>
  );
}

function DeleteDayPanel({
  itineraryId,
  dayId,
  onCancel,
  onDelete,
  deleteDay,
}: {
  itineraryId: string;
  dayId: string;
  onCancel: () => void;
  onDelete: () => void;
  deleteDay: (formData: FormData, after: () => void) => Promise<void>;
}) {
  return (
    <>
      <div className="px-3 py-2">
        <p className="text-sm font-medium">Delete this day?</p>
        <p className="mt-1 text-xs text-muted-foreground">All activities in this day will be removed.</p>
      </div>
      <div className="grid grid-cols-2 gap-2 p-2 pt-1">
        <Button type="button" size="sm" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <form action={(formData) => deleteDay(formData, onDelete)}>
          <input type="hidden" name="itineraryId" value={itineraryId} />
          <input type="hidden" name="dayId" value={dayId} />
          <Button type="submit" size="sm" className="w-full bg-red-500 text-white hover:bg-red-500/90">
            Delete
          </Button>
        </form>
      </div>
    </>
  );
}

function Field({ label, children, required = false }: { label: string; children: ReactNode; required?: boolean }) {
  return (
    <label className="grid gap-1.5 text-xs font-medium text-muted-foreground">
      <span>
        {label}
        {required ? <span className="ml-1 text-amber-300" aria-label="required">*</span> : null}
      </span>
      {children}
    </label>
  );
}

const inputClassName = "rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-amber-400";

type ActivityPlaceSuggestion = {
  id: string;
  label: string;
  secondaryText: string | null;
};

function createAutocompleteSessionToken() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function ActivityPlaceAutocomplete({ activity, destination, required }: { activity?: ItineraryActivity; destination: string; required: boolean }) {
  const initialDescription = [activity?.place_name, activity?.address].filter(Boolean).join(", ");
  const initialPlaceId = activity?.google_place_id ?? "";
  const [value, setValue] = useState(initialDescription);
  const [selectedPlace, setSelectedPlace] = useState<ActivityPlaceSuggestion | null>(
    initialPlaceId
      ? {
          id: initialPlaceId,
          label: activity?.place_name ?? initialDescription,
          secondaryText: activity?.address ?? null,
        }
      : null,
  );
  const [suggestions, setSuggestions] = useState<ActivityPlaceSuggestion[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [attemptedSubmit, setAttemptedSubmit] = useState(false);
  const [sessionToken, setSessionToken] = useState(() => createAutocompleteSessionToken());
  const listboxId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const selectedDescription = selectedPlace ? [selectedPlace.label, selectedPlace.secondaryText].filter(Boolean).join(", ") : "";
  const mustSelectPlace = required || !selectedPlace;
  const invalid = attemptedSubmit && mustSelectPlace && !selectedPlace;

  function selectSuggestion(suggestion: ActivityPlaceSuggestion) {
    const description = [suggestion.label, suggestion.secondaryText].filter(Boolean).join(", ");
    setValue(description);
    setSelectedPlace(suggestion);
    setSuggestions([]);
    setHasSearched(false);
    setIsOpen(false);
    setActiveIndex(-1);
  }

  function handleValueChange(nextValue: string) {
    if (selectedPlace && nextValue !== selectedDescription) {
      setSelectedPlace(null);
      setSessionToken(createAutocompleteSessionToken());
    }

    if (nextValue.trim().length < 2) {
      setSuggestions([]);
      setIsOpen(false);
      setIsLoading(false);
      setHasSearched(false);
    }

    setValue(nextValue);
  }

  useEffect(() => {
    const trimmedValue = value.trim();

    if (trimmedValue.length < 2) return;
    if (selectedPlace && trimmedValue === selectedDescription) return;

    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      setIsLoading(true);

      try {
        const params = new URLSearchParams({
          kind: "place",
          q: trimmedValue,
          scope: destination,
          sessionToken,
        });
        const response = await fetch(`/api/places/autocomplete?${params.toString()}`, {
          signal: controller.signal,
        });
        const payload = (await response.json()) as { suggestions?: ActivityPlaceSuggestion[] };

        if (!controller.signal.aborted) {
          setSuggestions(payload.suggestions ?? []);
          setIsOpen(true);
          setHasSearched(true);
          setActiveIndex(-1);
        }
      } catch {
        if (!controller.signal.aborted) {
          setSuggestions([]);
          setIsOpen(false);
          setHasSearched(false);
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }, 250);

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [destination, selectedDescription, selectedPlace, sessionToken, value]);

  useEffect(() => {
    function handlePointerDown(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    window.addEventListener("pointerdown", handlePointerDown);
    return () => window.removeEventListener("pointerdown", handlePointerDown);
  }, []);

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    event.stopPropagation();

    if (event.key === "Escape") {
      setIsOpen(false);
      setActiveIndex(-1);
      return;
    }

    if (!isOpen || suggestions.length === 0) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((index) => (index + 1) % suggestions.length);
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => (index <= 0 ? suggestions.length - 1 : index - 1));
      return;
    }

    if (event.key === "Enter" && activeIndex >= 0) {
      event.preventDefault();
      selectSuggestion(suggestions[activeIndex]);
    }
  }

  const showPanel = isOpen && (isLoading || suggestions.length > 0 || hasSearched);

  return (
    <Field label="Place" required={required}>
      <div ref={containerRef} className="relative">
        <input type="hidden" name="googlePlaceId" value={selectedPlace?.id ?? ""} />
        <input type="hidden" name="googlePlaceSessionToken" value={sessionToken} />
        <input type="hidden" name="placeName" value={selectedPlace?.label ?? activity?.place_name ?? ""} />
        <input type="hidden" name="address" value={selectedPlace?.secondaryText ?? activity?.address ?? ""} />
        <input
          value={value}
          onChange={(event) => handleValueChange(event.target.value)}
          onFocus={() => {
            if (suggestions.length > 0 || isLoading || hasSearched) setIsOpen(true);
          }}
          onInvalid={() => setAttemptedSubmit(true)}
          onKeyDown={handleKeyDown}
          role="combobox"
          aria-autocomplete="list"
          aria-controls={showPanel ? listboxId : undefined}
          aria-expanded={showPanel}
          aria-activedescendant={activeIndex >= 0 ? `${listboxId}-${activeIndex}` : undefined}
          aria-invalid={invalid}
          autoComplete="off"
          placeholder="Search and select a real place"
          required={mustSelectPlace}
          pattern={selectedPlace ? ".*" : "a^"}
          className={cn(inputClassName, invalid ? "border-destructive/70 focus-visible:border-destructive" : null)}
        />
        {showPanel ? (
          <div id={listboxId} role="listbox" className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-xl border border-border bg-card shadow-xl">
            {isLoading && suggestions.length === 0 ? <div className="px-3 py-3 text-sm text-muted-foreground">Searching places...</div> : null}
            {!isLoading && hasSearched && suggestions.length === 0 ? <div className="px-3 py-3 text-sm text-muted-foreground">No places found. Select a Google place before saving.</div> : null}
            {suggestions.map((suggestion, index) => (
              <button
                key={suggestion.id}
                id={`${listboxId}-${index}`}
                type="button"
                role="option"
                aria-selected={activeIndex === index}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => selectSuggestion(suggestion)}
                className={cn("flex w-full items-start gap-3 px-3 py-3 text-left transition-colors", activeIndex === index ? "bg-amber-400/10 text-foreground" : "hover:bg-secondary")}
              >
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-foreground">{suggestion.label}</span>
                  {suggestion.secondaryText ? <span className="block truncate text-xs text-muted-foreground">{suggestion.secondaryText}</span> : null}
                </span>
              </button>
            ))}
          </div>
        ) : null}
        {invalid ? <p className="mt-1 text-xs text-destructive">Select a place from the dropdown before saving.</p> : null}
      </div>
    </Field>
  );
}

function ActivityCreator({
  itineraryId,
  dayId,
  destination,
  insertPosition,
  emptyDay,
  onClose,
  addActivity,
}: {
  itineraryId: string;
  dayId: string;
  destination: string;
  insertPosition: number;
  emptyDay: boolean;
  onClose: () => void;
  addActivity: (formData: FormData, after: () => void) => Promise<void>;
}) {
  return (
    <form
      action={(formData) => addActivity(formData, onClose)}
      className={cn(
        "grid gap-3 rounded-2xl border border-amber-400/25 bg-amber-400/[0.04] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]",
        emptyDay ? "w-full" : "!my-4 ml-11 w-[calc(100%-2.75rem)] max-w-none",
      )}
    >
      <input type="hidden" name="itineraryId" value={itineraryId} />
      <input type="hidden" name="dayId" value={dayId} />
      <input type="hidden" name="insertPosition" value={insertPosition} />
      <ActivityFields destination={destination} />
      <div className="flex justify-end gap-2">
        <Button type="button" size="sm" onClick={onClose} className="bg-transparent text-muted-foreground hover:bg-secondary hover:text-foreground">Cancel</Button>
        <Button type="submit" size="sm" className="bg-amber-400 text-black hover:bg-amber-300">Add stop</Button>
      </div>
    </form>
  );
}

function ActivityFields({ activity, destination }: { activity?: ItineraryActivity; destination: string; compact?: boolean }) {
  return (
    <div className="grid gap-3">
      <ActivityPlaceAutocomplete activity={activity} destination={destination} required />
      <p className="text-xs leading-5 text-muted-foreground">Travelplanio will fill in the stop name, address, category, phone, hours, website, photo, and map details from Google Places when available.</p>
    </div>
  );
}
