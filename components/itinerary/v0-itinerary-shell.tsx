"use client";

import Link from "next/link";
import type { HTMLAttributes, ReactNode } from "react";
import { useCallback, useEffect, useMemo, useOptimistic, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ArrowDown,
  ArrowUp,
  Calendar,
  Check,
  ChevronLeft,
  Clock,
  Copy,
  GripVertical,
  ExternalLink,
  Heart,
  Lock,
  MapPin,
  Pencil,
  Plus,
  Share2,
  Trash2,
  UtensilsCrossed,
  X,
} from "lucide-react";

import { ItineraryMap, isValidMapPoint } from "@/components/itinerary/itinerary-map";
import type { MapPoint } from "@/components/itinerary/map-types";
import type { ItineraryActivity, ItineraryDay, ItineraryViewModel } from "@/components/itinerary/types";
import { AccountControls } from "@/components/navigation/account-controls";
import { PhotoAttribution, PlaceImage } from "@/components/travel/place-image";
import { Button } from "@/components/ui/button";
import { formatDestinationLabel } from "@/lib/format/destination";
import { cn } from "@/lib/utils";
import {
  addActivityAction,
  addDayAction,
  deleteActivityAction,
  deleteDayAction,
  deleteItineraryAction,
  reorderActivitiesAction,
  toggleItineraryFavoriteAction,
  updateActivityAction,
  updateDayAction,
  updateItineraryTitleAction,
  updateShareAction,
} from "@/lib/itinerary/mutations";

const SLOT_LABELS: Record<ItineraryActivity["time_slot"], string> = {
  morning: "Morning",
  lunch: "Lunch",
  afternoon: "Afternoon",
  dinner: "Dinner",
};

const SLOT_STYLES: Record<ItineraryActivity["time_slot"], string> = {
  morning: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  lunch: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  afternoon: "border-sky-500/30 bg-sky-500/10 text-sky-300",
  dinner: "border-violet-500/30 bg-violet-500/10 text-violet-300",
};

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

function getApproxWalkingMinutes(from: ItineraryActivity, to: ItineraryActivity) {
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
  const walkingSpeedKmh = 4.8;
  const routeFactor = 1.25;
  return Math.max(1, Math.round(((distanceKm * routeFactor) / walkingSpeedKmh) * 60));
}

function getActivityDurationMinutes(activities: ItineraryActivity[]) {
  return activities.reduce((total, activity) => total + (activity.estimated_duration_minutes ?? 0), 0);
}

function getWalkingDurationMinutes(activities: ItineraryActivity[]) {
  return activities.reduce((total, activity, index) => {
    const nextActivity = activities[index + 1];
    if (!nextActivity) return total;
    return total + (getApproxWalkingMinutes(activity, nextActivity) ?? 0);
  }, 0);
}

function getDayStats(activities: ItineraryActivity[]) {
  const activityMinutes = getActivityDurationMinutes(activities);
  const walkingMinutes = getWalkingDurationMinutes(activities);

  return {
    stops: activities.length,
    totalMinutes: activityMinutes + walkingMinutes,
  };
}

function formatStopCount(stops: number) {
  return `${stops} ${stops === 1 ? "stop" : "stops"}`;
}

function formatDayTabMeta(day: ItineraryDay, stats: { stops: number }) {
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
  const durationValue = Number.parseInt(String(formData.get("estimatedDurationMinutes") ?? ""), 10);
  return {
    title: String(formData.get("title") ?? "").trim(),
    description: String(formData.get("description") ?? "").trim() || null,
    category: String(formData.get("category") ?? "").trim() || null,
    notes: String(formData.get("notes") ?? "").trim() || null,
    place_name: String(formData.get("placeName") ?? "").trim() || null,
    address: String(formData.get("address") ?? "").trim() || null,
    activity_type: String(formData.get("activityType") ?? "activity") as ItineraryActivity["activity_type"],
    time_slot: String(formData.get("timeSlot") ?? "afternoon") as ItineraryActivity["time_slot"],
    estimated_duration_minutes: Number.isFinite(durationValue) && durationValue > 0 ? durationValue : null,
  };
}

type AccountProfile = {
  username?: string | null;
  display_name?: string | null;
  email?: string | null;
} | null;

export function V0ItineraryShell({ itinerary, readonly = false, initialEditMode = false, accountProfile = null }: { itinerary: ItineraryViewModel; readonly?: boolean; initialEditMode?: boolean; accountProfile?: AccountProfile }) {
  const router = useRouter();
  const sortedDayModels = useMemo(() => sortDays(itinerary.days), [itinerary.days]);
  const [activeDayId, setActiveDayId] = useState(() => sortedDayModels[0]?.id ?? "");
  const [selectedActivityId, setSelectedActivityId] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(initialEditMode && !readonly);
  const [shareOpen, setShareOpen] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editingTripTitle, setEditingTripTitle] = useState(false);
  const [editingDay, setEditingDay] = useState(false);
  const [editingActivityId, setEditingActivityId] = useState<string | null>(null);
  const [addingActivity, setAddingActivity] = useState(false);
  const [confirmDayDelete, setConfirmDayDelete] = useState(false);
  const [confirmActivityDeleteId, setConfirmActivityDeleteId] = useState<string | null>(null);
  const [optimisticTitle, setOptimisticTitle] = useState(itinerary.title);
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
  const pendingActiveDayNumberRef = useRef<number | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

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
      setOptimisticDeletedDayIds([]);
      setOptimisticDeletedActivityIds([]);
    });

    return () => window.clearTimeout(timeoutId);
  }, [sortedDayModels]);

  const sortedDays = useMemo(
    () =>
      sortDays([
        ...sortedDayModels.filter((day) => !optimisticDeletedDayIds.includes(day.id)).map((day) => ({ ...day, ...optimisticDays[day.id] })),
        ...optimisticAddedDays,
      ]),
    [optimisticAddedDays, optimisticDays, optimisticDeletedDayIds, sortedDayModels],
  );
  const displayDestination = formatDestinationLabel(itinerary.destination);
  const activeDayBase = sortedDays.find((day) => day.id === activeDayId) ?? sortedDays[0];
  const activeDay = activeDayBase;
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
          return [day.id, getDayStats(dayActivities)];
        }),
      ),
    [activeDay?.id, activities, getEffectiveDayActivities, sortedDays],
  );
  const activeDayStats = activeDay ? (dayStatsById.get(activeDay.id) ?? getDayStats(activities)) : getDayStats([]);
  const tripStats = useMemo(
    () =>
      sortedDays.reduce(
        (stats, day) => {
          const dayStats = dayStatsById.get(day.id) ?? getDayStats([]);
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
  const canAddDay = sortedDays.length < 7;
  const canDeleteDay = sortedDays.length > 1;
  const canAddActivity = activities.length < 8;

  function selectActivity(activityId: string) {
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

  function handleCopyLink(url?: string) {
    navigator.clipboard.writeText(url ?? window.location.href);
    setLinkCopied(true);
    setTimeout(() => setLinkCopied(false), 2000);
  }

  function persistActivityOrder(dayId: string, activityIds: string[]) {
    startReorderTransition(async () => {
      await reorderActivitiesAction({ itineraryId: itinerary.id, dayId, activityIds });
    });
  }

  function reorderActivity(activityId: string, targetIndex: number) {
    if (!activeDay) return;
    const currentIds = activities.map((activity) => activity.id);
    const currentIndex = currentIds.indexOf(activityId);
    if (currentIndex < 0 || targetIndex < 0 || targetIndex >= currentIds.length || currentIndex === targetIndex) return;

    const nextIds = [...currentIds];
    nextIds.splice(currentIndex, 1);
    nextIds.splice(targetIndex, 0, activityId);
    setDraftOrderByDay((current) => ({ ...current, [activeDay.id]: nextIds }));
    persistActivityOrder(activeDay.id, nextIds);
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
    runTitleViewTransition(() => {
      setOptimisticTitle(nextTitle);
      setEditingTripTitle(false);
    });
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

  async function saveActivity(formData: FormData, after: () => void) {
    const activityId = String(formData.get("activityId") ?? "");
    setOptimisticActivities((current) => ({
      ...current,
      [activityId]: activityPatchFromForm(formData),
    }));
    after();
    await runAndRefresh(updateActivityAction, formData);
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
      activities: [],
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
    if (currentActivities.length >= 8) return;

    const optimisticActivity: ItineraryActivity = {
      id: createOptimisticId("optimistic-activity"),
      day_id: dayId,
      sort_order: currentActivities.length,
      latitude: null,
      longitude: null,
      google_place_id: null,
      image: null,
      ...(activityPatchFromForm(formData) as Pick<
        ItineraryActivity,
        "activity_type" | "time_slot" | "title" | "description" | "category" | "notes" | "place_name" | "address" | "estimated_duration_minutes"
      >),
    };

    setOptimisticAddedActivities((current) => ({ ...current, [dayId]: [...(current[dayId] ?? []), optimisticActivity] }));
    setAddingActivity(false);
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

  function exitEditMode() {
    setIsEditing(false);
    setEditingTripTitle(false);
    setEditingDay(false);
    setEditingActivityId(null);
    setAddingActivity(false);
    setConfirmDayDelete(false);
    setConfirmActivityDeleteId(null);
  }

  function toggleEditMode() {
    if (isEditing) {
      exitEditMode();
      return;
    }

    setIsEditing(true);
  }

  function runTitleViewTransition(update: () => void) {
    const transitionDocument = document as Document & { startViewTransition?: (callback: () => void) => void };

    if (transitionDocument.startViewTransition) {
      transitionDocument.startViewTransition(update);
      return;
    }

    update();
  }

  return (
    <div className={cn("min-h-screen bg-background text-foreground [--edit-banner-height:0px]", isEditing ? "[--edit-banner-height:64px] sm:[--edit-banner-height:76px]" : null)}>
      {isEditing ? (
        <div className="sticky top-0 z-[70] flex min-h-[64px] overflow-hidden border-b border-amber-500/25 bg-background px-4 py-2 text-amber-100 shadow-lg shadow-black/20 sm:min-h-[76px] sm:px-8 sm:py-3">
          <div className="mx-auto grid w-full max-w-none grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold">Editing itinerary</p>
              <p className="mt-0.5 truncate text-xs text-amber-100/70 sm:whitespace-normal">Changes save immediately. Drag stops, edit details, or add days and activities.</p>
            </div>
            <Button type="button" size="sm" className="shrink-0 bg-amber-400 text-black hover:bg-amber-300" onClick={exitEditMode}>
              Done editing
            </Button>
          </div>
        </div>
      ) : null}
      <div className="grid min-h-[calc(100dvh-var(--edit-banner-height))] w-full min-w-0 overflow-x-hidden bg-background lg:h-[calc(100dvh-var(--edit-banner-height))] lg:overflow-hidden lg:grid-cols-[minmax(560px,680px)_1fr]">
        <section className={cn("min-w-0 flex flex-col border-r border-border bg-background lg:h-[calc(100dvh-var(--edit-banner-height))] lg:min-h-0 lg:overflow-hidden", mobileView === "map" ? "min-h-0" : "min-h-[calc(100dvh-var(--edit-banner-height))]")}>
          <div className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-xl">
            <div className="space-y-3 px-4 py-3 sm:px-8">
              <div className="flex items-center justify-between gap-3">
                <Link href="/app" className="inline-flex min-w-0 items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground">
                  <ChevronLeft className="h-4 w-4" />
                  My Trips
                </Link>
                <div className="flex shrink-0 items-center gap-1">
                  {!readonly ? (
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
                  ) : (
                    <span className="rounded-full border border-border bg-secondary px-3 py-1 text-xs text-muted-foreground">Read-only</span>
                  )}

                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmDelete(false);
                        setShareOpen((current) => !current);
                      }}
                      className="flex h-8 w-8 cursor-pointer list-none items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                      aria-label="Share trip"
                    >
                      <Share2 className="h-4 w-4" />
                    </button>
                    {shareOpen ? (
                      <>
                        <button type="button" className="fixed inset-0 z-40 hidden cursor-default md:block" onClick={() => setShareOpen(false)} aria-label="Close share menu" />
                        <div className="absolute right-0 top-full z-50 mt-2 hidden w-64 rounded-xl border border-border bg-card p-1 shadow-xl md:block">
                          <SharePanel itinerary={itinerary} readonly={readonly} linkCopied={linkCopied} onCopy={handleCopyLink} />
                        </div>
                        <BottomSheet title="Share this trip" onClose={() => setShareOpen(false)}>
                          <SharePanel itinerary={itinerary} readonly={readonly} linkCopied={linkCopied} onCopy={handleCopyLink} />
                        </BottomSheet>
                      </>
                    ) : null}
                  </div>

                  {!readonly ? (
                    <>
                      <Button type="button" variant="ghost" size="icon-sm" onClick={toggleEditMode} className={cn(isEditing ? "border border-amber-500/40 bg-amber-500/15 text-amber-300 hover:bg-amber-500/20 hover:text-amber-200" : "text-muted-foreground hover:bg-secondary hover:text-foreground")} aria-label={isEditing ? "Exit edit mode" : "Edit itinerary"}>
                        <Pencil className="h-4 w-4" />
                      </Button>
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
                  {!readonly && accountProfile ? <AccountControls profile={accountProfile} /> : null}
                </div>
              </div>

              <div>
                <div className="mb-3 flex items-center gap-2">
                  {readonly ? <span className="rounded-full border border-border bg-secondary px-3 py-1 text-xs text-muted-foreground">Shared itinerary</span> : null}
                </div>
                {isEditing && editingTripTitle ? (
                  <form action={saveTripTitle} className="flex gap-2">
                    <input type="hidden" name="itineraryId" value={itinerary.id} />
                    <input
                      name="title"
                      defaultValue={optimisticTitle}
                      style={{ viewTransitionName: "trip-title" }}
                      className="min-w-0 flex-1 rounded-xl border border-border bg-secondary px-3 py-2 text-2xl font-bold tracking-tight outline-none transition-all duration-300 focus:border-primary"
                    />
                    <Button type="submit" size="icon-sm" aria-label="Save trip title">
                      <Check className="h-4 w-4" />
                    </Button>
                  </form>
                ) : (
                  <div className="flex min-w-0 items-center gap-2">
                    <h1 style={{ viewTransitionName: "trip-title" }} className="min-w-0 flex-1 text-2xl font-bold tracking-tight transition-all duration-300">
                      {optimisticTitle}
                    </h1>
                    {isEditing ? (
                      <Button type="button" variant="ghost" size="icon-sm" onClick={() => runTitleViewTransition(() => setEditingTripTitle(true))} aria-label="Edit trip title">
                        <Pencil className="h-4 w-4" />
                      </Button>
                    ) : null}
                  </div>
                )}
                <div className="mt-2 grid min-w-0 gap-2 text-sm text-muted-foreground sm:flex sm:flex-wrap sm:items-center sm:gap-3">
                  <span className="inline-flex min-w-0 items-center gap-1.5">
                    <MapPin className="h-4 w-4 shrink-0 text-primary" />
                    <span className="truncate">{displayDestination}</span>
                  </span>
                  <span className="inline-flex min-w-0 items-center gap-1.5">
                    <Calendar className="h-4 w-4 shrink-0" />
                    {formatTripDates(itinerary)}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5 text-xs text-muted-foreground">
                  <Metric value={`${tripStats.days} ${tripStats.days === 1 ? "day" : "days"}`} />
                  <Metric value={formatStopCount(tripStats.stops)} />
                  <Metric value={`~${formatDurationMinutes(tripStats.totalMinutes)} total`} accent />
                </div>
              </div>

              <div className="lg:hidden">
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

            <div className="scrollbar-hide flex gap-2 overflow-x-auto border-t border-border px-4 py-3 sm:px-8">
              {sortedDays.map((day) => {
                const isActive = day.id === activeDay?.id;
                const dayStats = dayStatsById.get(day.id) ?? getDayStats([]);
                return (
                  <button
                    key={day.id}
                    type="button"
                    onClick={() => {
                      setActiveDayId(day.id);
                      setSelectedActivityId(null);
                    }}
                    className={cn(
                      "flex h-14 shrink-0 flex-col justify-center rounded-xl border px-4 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                      isActive ? "border-primary bg-primary text-primary-foreground shadow-lg shadow-primary/15" : dayStats.stops ? "border-border bg-card text-muted-foreground hover:border-primary/50 hover:text-foreground" : "border-dashed border-border bg-card/70 text-muted-foreground hover:border-primary/40 hover:text-foreground",
                    )}
                    aria-current={isActive ? "page" : undefined}
                  >
                    <span className="text-sm font-semibold leading-none">Day {day.day_number}</span>
                    <span className={cn("mt-1 max-w-28 truncate text-xs font-medium leading-none", isActive ? "text-primary-foreground/75" : dayStats.stops ? "text-muted-foreground" : "text-muted-foreground/70")}>{formatDayTabMeta(day, dayStats)}</span>
                  </button>
                );
              })}
              {!readonly && isEditing ? (
                <form action={addDayOptimistically}>
                  <input type="hidden" name="itineraryId" value={itinerary.id} />
                  <button type="submit" disabled={!canAddDay} title={canAddDay ? "Add day" : "Maximum 7 days"} className="flex h-14 shrink-0 items-center rounded-xl border border-dashed border-amber-500/30 bg-amber-500/10 px-4 text-sm font-semibold text-amber-200 transition-colors hover:border-amber-500/60 hover:bg-amber-500/15 hover:text-amber-100 disabled:cursor-not-allowed disabled:opacity-50">
                    <Plus className="mr-1 inline h-4 w-4" />
                    Add Day {!canAddDay ? <span className="ml-1 text-[10px] uppercase tracking-wide">Max</span> : null}
                  </button>
                </form>
              ) : null}
            </div>
          </div>

          <div ref={itineraryScrollRef} className={cn("min-h-0 flex-1 overflow-y-auto", mobileView === "map" ? "hidden lg:block" : "block")} onClick={() => setSelectedActivityId(null)}>
            <div className="space-y-4 px-4 py-6 sm:px-8">
              <section className="rounded-2xl border border-border bg-card/80 p-4 shadow-lg shadow-black/10">
                <div className="flex min-w-0 items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium uppercase tracking-wide text-primary">Day {activeDay?.day_number ?? 1}</p>
                    <h2 className="mt-1 text-xl font-semibold leading-tight">{activeDay?.title || `Day ${activeDay?.day_number ?? 1}`}</h2>
                    <p className="mt-1 text-sm text-muted-foreground">{formatDaySummaryMeta(activeDay, activeDayStats)}</p>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                    {activeDayStats.stops ? <div className="rounded-full border border-primary/20 bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">{mapPoints.length} mapped</div> : null}
                    {isEditing && activeDay ? (
                      <>
                        <Button type="button" variant="ghost" size="icon-sm" onClick={() => setEditingDay((current) => !current)} aria-label="Edit day">
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <div className="relative">
                          <Button type="button" variant="ghost" size="icon-sm" disabled={!canDeleteDay} onClick={() => setConfirmDayDelete((current) => !current)} className="text-muted-foreground hover:bg-red-500/10 hover:text-red-400 disabled:opacity-40" aria-label="Delete day">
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
                {activeDayStats.stops ? (
                  activeDay?.summary ? <p className="mt-3 text-sm leading-6 text-muted-foreground">{activeDay.summary}</p> : null
                ) : (
                  <p className="mt-3 text-sm leading-6 text-muted-foreground">Add places or regenerate this day.</p>
                )}
                {isEditing && activeDay ? (
                  editingDay ? (
                    <form action={saveDay} className="mt-4 grid gap-3">
                      <input type="hidden" name="itineraryId" value={itinerary.id} />
                      <input type="hidden" name="dayId" value={activeDay.id} />
                      <input name="title" defaultValue={activeDay.title ?? ""} placeholder="Day title" className="rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary" />
                      <textarea name="summary" defaultValue={activeDay.summary ?? ""} placeholder="Day summary" rows={3} className="rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary" />
                      <input name="date" type="date" defaultValue={activeDay.date ?? ""} className="rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary" />
                      <div className="flex justify-end gap-2">
                        <Button type="button" variant="outline" size="sm" onClick={() => setEditingDay(false)}>Cancel</Button>
                        <Button type="submit" size="sm">Save day</Button>
                      </div>
                    </form>
                  ) : null
                ) : null}
              </section>

              <div className="relative space-y-2 before:absolute before:bottom-6 before:left-[18px] before:top-6 before:w-px before:bg-border">
                <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                  <SortableContext items={activities.map((activity) => activity.id)} strategy={verticalListSortingStrategy}>
                    {activities.map((activity, index) => (
                      <SortableActivityBlock
                        key={activity.id}
                        activity={activity}
                        index={index}
                        disabled={!isEditing}
                        isSelected={selectedActivityId === activity.id}
                        isEditing={isEditing}
                        isEditingActivity={editingActivityId === activity.id}
                        canMoveUp={index > 0}
                        canMoveDown={index < activities.length - 1}
                        itineraryId={itinerary.id}
                        refSetter={(node) => {
                          cardRefs.current[activity.id] = node;
                        }}
                        onSelect={() => selectActivity(activity.id)}
                        onEdit={() => setEditingActivityId(activity.id)}
                        onCloseEdit={() => setEditingActivityId(null)}
                        saveActivity={saveActivity}
                        onConfirmDelete={() => setConfirmActivityDeleteId(activity.id)}
                        onMoveUp={() => reorderActivity(activity.id, index - 1)}
                        onMoveDown={() => reorderActivity(activity.id, index + 1)}
                      >
                        {confirmActivityDeleteId === activity.id ? (
                          <>
                            <div className="ml-11 mt-2 hidden w-64 rounded-xl border border-border bg-card p-1 shadow-xl md:block">
                              <DeleteActivityPanel itineraryId={itinerary.id} activityId={activity.id} onCancel={() => setConfirmActivityDeleteId(null)} onDelete={() => setConfirmActivityDeleteId(null)} deleteActivity={deleteActivityOptimistically} />
                            </div>
                            <BottomSheet title="Delete this activity?" onClose={() => setConfirmActivityDeleteId(null)}>
                              <DeleteActivityPanel itineraryId={itinerary.id} activityId={activity.id} onCancel={() => setConfirmActivityDeleteId(null)} onDelete={() => setConfirmActivityDeleteId(null)} deleteActivity={deleteActivityOptimistically} />
                            </BottomSheet>
                          </>
                        ) : null}
                        {index < activities.length - 1 ? <WalkingConnector minutes={getApproxWalkingMinutes(activity, activities[index + 1])} /> : null}
                      </SortableActivityBlock>
                    ))}
                  </SortableContext>
                </DndContext>

                {!activities.length ? (
                  <div className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                    <p>No activities saved for this day yet.</p>
                    {isEditing && activeDay && !addingActivity ? (
                      <Button type="button" size="sm" onClick={() => setAddingActivity(true)} className="mt-4 bg-amber-400 text-black hover:bg-amber-300">
                        <Plus className="h-4 w-4" />
                        Add activity
                      </Button>
                    ) : null}
                  </div>
                ) : null}

                {isEditing && activeDay ? (
                  addingActivity ? (
                    <ActivityCreator itineraryId={itinerary.id} dayId={activeDay.id} onClose={() => setAddingActivity(false)} addActivity={addActivityOptimistically} />
                  ) : activities.length ? (
                    <div className="pl-11">
                      <button type="button" disabled={!canAddActivity} onClick={() => setAddingActivity(true)} className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-amber-500/25 bg-amber-500/5 py-4 text-sm text-amber-200 transition-colors hover:border-amber-500/50 hover:bg-amber-500/10 disabled:cursor-not-allowed disabled:opacity-50">
                        <Plus className="h-4 w-4" />
                        {canAddActivity ? "Add activity" : "Maximum 8 activities"}
                      </button>
                    </div>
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
              selectedActivityId={effectiveSelectedActivityId}
              onSelectActivity={selectActivity}
              onClearSelection={() => setSelectedActivityId(null)}
              emptyLabel={activeDay ? `No mapped stops for Day ${activeDay.day_number}. Add coordinates or refresh places to map this day.` : "No mapped stops for this day."}
            />
            <div className="pointer-events-none absolute left-4 top-4 max-w-[260px] rounded-xl border border-white/10 bg-black/75 px-4 py-3 text-white shadow-xl backdrop-blur-md">
              <p className="text-xs font-medium uppercase tracking-wide text-primary">Selected day map</p>
              <p className="mt-1 text-sm font-semibold">Day {activeDay?.day_number ?? 1} route</p>
              <p className="mt-0.5 text-xs text-white/65">{mapPoints.length} mapped stops</p>
            </div>
            {selectedActivity ? (
              <div className="pointer-events-none absolute inset-x-4 bottom-4 rounded-xl border border-white/10 bg-black/82 p-4 text-white shadow-xl backdrop-blur-md">
                <p className="text-xs font-medium uppercase tracking-wide text-primary">Selected stop</p>
                <p className="mt-1 text-sm font-semibold">{selectedActivity.title}</p>
                <p className="mt-1 line-clamp-2 text-xs text-white/68">{selectedActivity.address || selectedActivity.place_name || selectedActivity.description}</p>
              </div>
            ) : null}
          </div>
        </aside>
      </div>
    </div>
  );
}

function Metric({ value, accent = false }: { value: string; accent?: boolean }) {
  return (
    <span className={cn("inline-flex min-h-7 items-center rounded-full border px-2.5 py-1 text-xs font-medium leading-none", accent ? "border-primary/25 bg-primary/5 text-primary" : "border-border bg-card/70 text-muted-foreground")}>
      {value}
    </span>
  );
}

function WalkingConnector({ minutes }: { minutes: number | null }) {
  return (
    <div className="relative ml-[18px] flex min-h-9 items-center pl-8 pr-1">
      <div className="absolute left-0 top-0 h-full w-px bg-border" aria-hidden="true" />
      <div className="flex w-full items-center gap-2 text-[11px] font-medium text-muted-foreground">
        <span className="h-px flex-1 border-t border-dashed border-border" aria-hidden="true" />
        <span className="shrink-0 rounded-full border border-border bg-background px-2.5 py-1">
          {minutes ? `Approx ${minutes} min walk` : "Walk time unavailable"}
        </span>
        <span className="h-px flex-1 border-t border-dashed border-border" aria-hidden="true" />
      </div>
    </div>
  );
}

function SortableActivityBlock({
  activity,
  index,
  disabled,
  isSelected,
  isEditing,
  isEditingActivity,
  canMoveUp,
  canMoveDown,
  itineraryId,
  refSetter,
  onSelect,
  onEdit,
  onCloseEdit,
  saveActivity,
  onConfirmDelete,
  onMoveUp,
  onMoveDown,
  children,
}: {
  activity: ItineraryActivity;
  index: number;
  disabled: boolean;
  isSelected: boolean;
  isEditing: boolean;
  isEditingActivity: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  itineraryId: string;
  refSetter: (node: HTMLDivElement | null) => void;
  onSelect: () => void;
  onEdit: () => void;
  onCloseEdit: () => void;
  saveActivity: (formData: FormData, after: () => void) => Promise<void>;
  onConfirmDelete: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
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
        isEditing={isEditing}
        isEditingActivity={isEditingActivity}
        canMoveUp={canMoveUp}
        canMoveDown={canMoveDown}
        itineraryId={itineraryId}
        dragHandleProps={isEditing ? { ...attributes, ...listeners } : undefined}
        onSelect={onSelect}
        onEdit={onEdit}
        onCloseEdit={onCloseEdit}
        saveActivity={saveActivity}
        onConfirmDelete={onConfirmDelete}
        onMoveUp={onMoveUp}
        onMoveDown={onMoveDown}
      />
      {children}
    </div>
  );
}

function ActivityTimelineCard({
  activity,
  index,
  isSelected,
  isEditing,
  isEditingActivity,
  canMoveUp,
  canMoveDown,
  itineraryId,
  onSelect,
  onEdit,
  onCloseEdit,
  saveActivity,
  onConfirmDelete,
  onMoveUp,
  onMoveDown,
  dragHandleProps,
  refSetter,
}: {
  activity: ItineraryActivity;
  index: number;
  isSelected: boolean;
  isEditing: boolean;
  isEditingActivity: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  itineraryId: string;
  onSelect: () => void;
  onEdit: () => void;
  onCloseEdit: () => void;
  saveActivity: (formData: FormData, after: () => void) => Promise<void>;
  onConfirmDelete: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  dragHandleProps?: HTMLAttributes<HTMLSpanElement>;
  refSetter: (node: HTMLDivElement | null) => void;
}) {
  const isMeal = activity.activity_type === "meal";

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
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            event.stopPropagation();
            onSelect();
          }
        }}
        className={cn(
          "group w-full overflow-hidden rounded-2xl border bg-card/90 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
          isEditingActivity
            ? "border-amber-500/45 bg-amber-500/[0.04] shadow-xl shadow-amber-950/15 ring-1 ring-amber-500/20"
            : isSelected
              ? "border-primary bg-card shadow-xl shadow-primary/10 ring-1 ring-primary/30"
              : isEditing
                ? "border-amber-500/20 bg-amber-500/[0.03] hover:border-amber-500/40"
                : "border-border hover:border-primary/40 hover:bg-card",
        )}
        aria-pressed={isSelected}
      >
        <div className={cn("relative overflow-hidden border-b border-border transition-[height] duration-300", isSelected || isEditingActivity ? "h-32 sm:h-36" : "h-28 sm:h-32")}>
          <PlaceImage image={activity.image} alt="" size="selected" className="transition-transform duration-300 group-hover:scale-105" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
          {isEditingActivity ? (
            <div className="absolute bottom-3 left-4 rounded-full bg-amber-400 px-3 py-1 text-xs font-semibold text-black shadow-lg shadow-amber-950/20">Editing stop</div>
          ) : isSelected ? (
            <div className="absolute bottom-3 left-4 rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground">Selected stop</div>
          ) : null}
          <PhotoAttribution image={activity.image} className="absolute bottom-3 right-4 max-w-[45%] truncate" />
        </div>
        <div className="p-4">
          {isEditingActivity ? (
            <form
              action={(formData) => saveActivity(formData, onCloseEdit)}
              onClick={(event) => event.stopPropagation()}
              className="grid gap-3"
            >
              <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-200">Editing details</span>
                  <span className={cn("inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium", SLOT_STYLES[activity.time_slot])}>
                    {isMeal ? <UtensilsCrossed className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                    {SLOT_LABELS[activity.time_slot]}
                  </span>
                </div>
              </div>
              <input type="hidden" name="itineraryId" value={itineraryId} />
              <input type="hidden" name="activityId" value={activity.id} />
              <ActivityFields activity={activity} compact />
              <div className="flex justify-end gap-2 border-t border-border pt-3">
                <Button type="button" variant="outline" size="sm" onClick={onCloseEdit}>Cancel</Button>
                <Button type="submit" size="sm" className="bg-amber-400 text-black hover:bg-amber-300">Save activity</Button>
              </div>
            </form>
          ) : (
            <>
          <div className="mb-2 flex flex-wrap items-center gap-2">
              {isEditing ? (
                <span {...dragHandleProps} className="inline-flex cursor-grab touch-none items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs text-amber-200 active:cursor-grabbing">
                  <GripVertical className="h-3 w-3" />
                  Drag
                </span>
              ) : null}
              <span className={cn("inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium", SLOT_STYLES[activity.time_slot])}>
                {isMeal ? <UtensilsCrossed className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                {SLOT_LABELS[activity.time_slot]}
              </span>
              {activity.category ? <span className="rounded-full bg-secondary px-2.5 py-1 text-xs text-muted-foreground">{activity.category}</span> : null}
              {isSelected ? (
                <span className="rounded-full border border-primary/30 bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
                  Active on map - click to clear
                </span>
              ) : null}
          </div>
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <h3 className="text-base font-semibold leading-snug text-foreground">{activity.title}</h3>
              {activity.description ? <p className={cn("mt-1 text-sm leading-6 text-muted-foreground", isSelected ? "line-clamp-4" : "line-clamp-2")}>{activity.description}</p> : null}
            </div>
          </div>
          <div className="mt-3 grid gap-2 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-primary" />
              {activity.estimated_duration_minutes ? `${activity.estimated_duration_minutes} min` : "Flexible duration"}
            </span>
            <span className="inline-flex min-w-0 items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" />
              <span className="truncate">{activity.address || activity.place_name || "Location pending"}</span>
            </span>
          </div>
          {isSelected && activity.notes ? <p className="mt-3 rounded-xl border border-border bg-secondary/60 p-3 text-xs leading-5 text-muted-foreground">{activity.notes}</p> : null}
          {isEditing ? (
            <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-3">
              <Button type="button" variant="outline" size="sm" onClick={(event) => { event.stopPropagation(); onMoveUp(); }} disabled={!canMoveUp}>
                <ArrowUp className="h-4 w-4" />
                Up
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={(event) => { event.stopPropagation(); onMoveDown(); }} disabled={!canMoveDown}>
                <ArrowDown className="h-4 w-4" />
                Down
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={(event) => { event.stopPropagation(); onEdit(); }}>
                <Pencil className="h-4 w-4" />
                Edit
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={(event) => { event.stopPropagation(); onConfirmDelete(); }} className="text-red-500 hover:bg-red-500/10 hover:text-red-400">
                <Trash2 className="h-4 w-4" />
                Delete
              </Button>
            </div>
          ) : null}
            </>
          )}
        </div>
      </div>
    </div>
  );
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

function SharePanel({ itinerary, readonly, linkCopied, onCopy }: { itinerary: ItineraryViewModel; readonly: boolean; linkCopied: boolean; onCopy: (url?: string) => void }) {
  const canUsePublicLink = readonly || itinerary.is_public;
  const publicHref = `/itineraries/${itinerary.id}`;

  return (
    <>
      <div className="px-3 py-2">
        <p className="text-sm font-medium">Share this trip</p>
        <p className="mt-1 text-xs text-muted-foreground">{itinerary.is_public ? "Anyone with the link can view" : readonly ? "Shared read-only view" : "Only you can view this trip"}</p>
      </div>
      <div className="h-px bg-border" />
      {!readonly ? (
        <form action={updateShareAction} className="px-3 py-2">
          <input type="hidden" name="itineraryId" value={itinerary.id} />
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="submit"
              size="sm"
              variant="outline"
              name="visibility"
              value="private"
              aria-pressed={!itinerary.is_public}
              className={cn(!itinerary.is_public ? "border-primary/50 bg-primary/15 text-foreground ring-1 ring-primary/30" : "text-muted-foreground hover:text-foreground")}
            >
              <Lock className="h-4 w-4" />
              Private
            </Button>
            <Button
              type="submit"
              size="sm"
              variant="outline"
              name="visibility"
              value="public"
              aria-pressed={itinerary.is_public}
              className={cn(itinerary.is_public ? "border-primary/50 bg-primary/15 text-foreground ring-1 ring-primary/30" : "text-muted-foreground hover:text-foreground")}
            >
              <Share2 className="h-4 w-4" />
              Public
            </Button>
          </div>
        </form>
      ) : null}
      {canUsePublicLink ? (
        <>
          <button
            type="button"
            onClick={() => onCopy(`${window.location.origin}${publicHref}`)}
            className="flex w-full items-center rounded-md px-3 py-2 text-sm transition-colors hover:bg-secondary"
          >
            {linkCopied ? <Check className="mr-2 h-4 w-4 text-emerald-500" /> : <Copy className="mr-2 h-4 w-4" />}
            {linkCopied ? "Link copied" : "Copy link"}
          </button>
          <Link href={`/itineraries/${itinerary.id}`} target="_blank" rel="noreferrer" className="flex items-center rounded-md px-3 py-2 text-sm transition-colors hover:bg-secondary">
            <ExternalLink className="mr-2 h-4 w-4" />
            Public page
          </Link>
        </>
      ) : null}
    </>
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

function DeleteActivityPanel({
  itineraryId,
  activityId,
  onCancel,
  onDelete,
  deleteActivity,
}: {
  itineraryId: string;
  activityId: string;
  onCancel: () => void;
  onDelete: () => void;
  deleteActivity: (formData: FormData, after: () => void) => Promise<void>;
}) {
  return (
    <>
      <div className="px-3 py-2">
        <p className="text-sm font-medium">Delete this activity?</p>
        <p className="mt-1 text-xs text-muted-foreground">This stop will be removed from the day.</p>
      </div>
      <div className="grid grid-cols-2 gap-2 p-2 pt-1">
        <Button type="button" size="sm" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <form action={(formData) => deleteActivity(formData, onDelete)}>
          <input type="hidden" name="itineraryId" value={itineraryId} />
          <input type="hidden" name="activityId" value={activityId} />
          <Button type="submit" size="sm" className="w-full bg-red-500 text-white hover:bg-red-500/90">
            Delete
          </Button>
        </form>
      </div>
    </>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="grid gap-1.5 text-xs font-medium text-muted-foreground">
      {label}
      {children}
    </label>
  );
}

const inputClassName = "rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary";

function ActivityCreator({
  itineraryId,
  dayId,
  onClose,
  addActivity,
}: {
  itineraryId: string;
  dayId: string;
  onClose: () => void;
  addActivity: (formData: FormData, after: () => void) => Promise<void>;
}) {
  return (
    <form action={(formData) => addActivity(formData, onClose)} className="ml-11 grid max-w-[calc(100%-2.75rem)] gap-3 rounded-2xl border border-amber-500/25 bg-amber-500/[0.03] p-4">
      <input type="hidden" name="itineraryId" value={itineraryId} />
      <input type="hidden" name="dayId" value={dayId} />
      <ActivityFields />
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" size="sm" onClick={onClose}>Cancel</Button>
        <Button type="submit" size="sm">Add activity</Button>
      </div>
    </form>
  );
}

function ActivityFields({ activity, compact = false }: { activity?: ItineraryActivity; compact?: boolean }) {
  return (
    <div className="grid gap-3">
      <Field label="Title">
        <input name="title" required defaultValue={activity?.title ?? ""} className={inputClassName} />
      </Field>
      <Field label="Description">
        <textarea name="description" defaultValue={activity?.description ?? ""} rows={compact ? 2 : 3} className={inputClassName} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Type">
          <select name="activityType" defaultValue={activity?.activity_type ?? "activity"} className={inputClassName}>
            <option value="activity">Activity</option>
            <option value="meal">Meal</option>
          </select>
        </Field>
        <Field label="Time of day">
          <select name="timeSlot" defaultValue={activity?.time_slot ?? "afternoon"} className={inputClassName}>
            <option value="morning">Morning</option>
            <option value="lunch">Lunch</option>
            <option value="afternoon">Afternoon</option>
            <option value="dinner">Dinner</option>
          </select>
        </Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Category">
          <input name="category" defaultValue={activity?.category ?? ""} className={inputClassName} />
        </Field>
        <Field label="Duration minutes">
          <input name="estimatedDurationMinutes" type="number" min="1" defaultValue={activity?.estimated_duration_minutes ?? ""} className={inputClassName} />
        </Field>
      </div>
      <Field label="Place name">
        <input name="placeName" defaultValue={activity?.place_name ?? ""} className={inputClassName} />
      </Field>
      <Field label="Address">
        <input name="address" defaultValue={activity?.address ?? ""} className={inputClassName} />
      </Field>
      <Field label="Notes">
        <textarea name="notes" defaultValue={activity?.notes ?? ""} rows={2} className={inputClassName} />
      </Field>
    </div>
  );
}
