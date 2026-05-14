"use client";

import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Pencil, Plus, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState, useTransition, type ReactNode } from "react";

import type { ItineraryActivity } from "@/components/itinerary/types";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { addActivityAction, deleteActivityAction, reorderActivitiesAction, updateActivityAction } from "@/lib/itinerary/mutations";

type EditableActivityListProps = {
  itineraryId: string;
  dayId: string;
  locale: Locale;
  activities: ItineraryActivity[];
};

type ItineraryCopy = ReturnType<typeof getDictionary>["itinerary"];

function getTimeSlotLabel(value: string, copy: ItineraryCopy) {
  const labels: Record<string, string> = {
    morning: copy.morning,
    lunch: copy.lunch,
    afternoon: copy.afternoon,
    dinner: copy.dinner,
  };

  return labels[value] ?? value;
}

function ActivityCardBody({ activity, itineraryId, locale, copy, dragHandle }: { activity: ItineraryActivity; itineraryId: string; locale: Locale; copy: ItineraryCopy; dragHandle: ReactNode }) {
  return (
    <>
      <div className="mb-3 flex items-start gap-3">
        {dragHandle}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-medium">{activity.title}</h3>
            <span className="rounded-md border bg-secondary px-2 py-0.5 text-xs text-secondary-foreground">{getTimeSlotLabel(activity.time_slot, copy)}</span>
            {activity.category ? <span className="rounded-md border px-2 py-0.5 text-xs text-muted-foreground">{activity.category}</span> : null}
          </div>
          {activity.place_name ? <p className="mt-1 text-sm text-muted-foreground">{activity.place_name}{activity.address ? `, ${activity.address}` : ""}</p> : null}
        </div>
      </div>

      <details className="group">
        <summary className="inline-flex cursor-pointer items-center gap-2 text-sm text-muted-foreground transition hover:text-foreground">
          <Pencil className="size-4" />
          {copy.editActivity}
        </summary>
        <form action={updateActivityAction} className="mt-4 grid gap-3">
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="itineraryId" value={itineraryId} />
          <input type="hidden" name="activityId" value={activity.id} />
          <input className="h-10 rounded-md border bg-background/70 px-3 text-sm" name="title" defaultValue={activity.title} required />
          <textarea className="min-h-20 rounded-md border bg-background/70 px-3 py-2 text-sm" name="description" defaultValue={activity.description ?? ""} placeholder={copy.description} />
          <div className="grid gap-3 sm:grid-cols-2">
            <input className="h-10 rounded-md border bg-background/70 px-3 text-sm" name="category" defaultValue={activity.category ?? ""} placeholder={copy.category} />
            <input className="h-10 rounded-md border bg-background/70 px-3 text-sm" name="placeName" defaultValue={activity.place_name ?? ""} placeholder={copy.placeName} />
          </div>
          <input className="h-10 rounded-md border bg-background/70 px-3 text-sm" name="address" defaultValue={activity.address ?? ""} placeholder={copy.address} />
          <textarea className="min-h-16 rounded-md border bg-background/70 px-3 py-2 text-sm" name="notes" defaultValue={activity.notes ?? ""} placeholder={copy.privateNotes} />
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="sm">{copy.saveChanges}</Button>
          </div>
        </form>
        <form action={deleteActivityAction} className="mt-2">
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="itineraryId" value={itineraryId} />
          <input type="hidden" name="activityId" value={activity.id} />
          <Button type="submit" size="sm" variant="destructive">
            <Trash2 className="size-4" />
            {copy.delete}
          </Button>
        </form>
      </details>
    </>
  );
}

function StaticActivityCard({ activity, itineraryId, locale, copy }: { activity: ItineraryActivity; itineraryId: string; locale: Locale; copy: ItineraryCopy }) {
  return (
    <div className="rounded-lg border bg-background/70 p-4 shadow-sm">
      <ActivityCardBody activity={activity} itineraryId={itineraryId} locale={locale} copy={copy} dragHandle={<div className="mt-1 rounded-md p-1 text-muted-foreground"><GripVertical className="size-4" /></div>} />
    </div>
  );
}

function SortableActivityCard({ activity, itineraryId, locale, copy }: { activity: ItineraryActivity; itineraryId: string; locale: Locale; copy: ItineraryCopy }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: activity.id });
  const style = { transform: CSS.Transform.toString(transform), transition };

  return (
    <div ref={setNodeRef} style={style} className={`rounded-lg border bg-background/70 p-4 shadow-sm transition hover:border-primary/35 ${isDragging ? "opacity-70" : ""}`}>
      <ActivityCardBody
        activity={activity}
        itineraryId={itineraryId}
        locale={locale}
        copy={copy}
        dragHandle={
          <button className="mt-1 cursor-grab rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-accent-foreground" type="button" aria-label={copy.dragActivity} {...attributes} {...listeners}>
            <GripVertical className="size-4" />
          </button>
        }
      />
    </div>
  );
}

export function EditableActivityList({ itineraryId, dayId, locale, activities }: EditableActivityListProps) {
  const sortedActivities = useMemo(() => [...activities].sort((a, b) => a.sort_order - b.sort_order), [activities]);
  const [items, setItems] = useState(sortedActivities);
  const [isMounted, setIsMounted] = useState(false);
  const [isPending, startTransition] = useTransition();
  const sensors = useSensors(useSensor(PointerSensor), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const copy = getDictionary(locale).itinerary;

  useEffect(() => {
    const frameId = requestAnimationFrame(() => setIsMounted(true));
    return () => cancelAnimationFrame(frameId);
  }, []);

  function onDragEnd(event: DragEndEvent) {
    const { active, over } = event;

    if (!over || active.id === over.id) {
      return;
    }

    const oldIndex = items.findIndex((item) => item.id === active.id);
    const newIndex = items.findIndex((item) => item.id === over.id);
    const nextItems = arrayMove(items, oldIndex, newIndex).map((item, index) => ({ ...item, sort_order: index }));

    setItems(nextItems);
    startTransition(async () => {
      await reorderActivitiesAction({ locale, itineraryId, dayId, activityIds: nextItems.map((item) => item.id) });
    });
  }

  return (
    <div className="grid gap-3">
      {isMounted ? (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={items.map((item) => item.id)} strategy={verticalListSortingStrategy}>
            {items.map((activity) => (
              <SortableActivityCard key={activity.id} activity={activity} itineraryId={itineraryId} locale={locale} copy={copy} />
            ))}
          </SortableContext>
        </DndContext>
      ) : (
        items.map((activity) => <StaticActivityCard key={activity.id} activity={activity} itineraryId={itineraryId} locale={locale} copy={copy} />)
      )}
      {isPending ? <p className="text-xs text-muted-foreground">{copy.savingOrder}</p> : null}
      <details className="rounded-lg border border-dashed bg-background/40 p-4">
        <summary className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium">
          <Plus className="size-4" />
          {copy.addActivity}
        </summary>
        <form action={addActivityAction} className="mt-4 grid gap-3">
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="itineraryId" value={itineraryId} />
          <input type="hidden" name="dayId" value={dayId} />
          <input className="h-10 rounded-md border bg-background/70 px-3 text-sm" name="title" placeholder={copy.activityTitle} required />
          <textarea className="min-h-20 rounded-md border bg-background/70 px-3 py-2 text-sm" name="description" placeholder={copy.description} />
          <div className="grid gap-3 sm:grid-cols-2">
            <select className="h-10 rounded-md border bg-background/70 px-3 text-sm" name="activityType" defaultValue="activity">
              <option value="activity">{copy.activity}</option>
              <option value="meal">{copy.meal}</option>
            </select>
            <select className="h-10 rounded-md border bg-background/70 px-3 text-sm" name="timeSlot" defaultValue="afternoon">
              <option value="morning">{copy.morning}</option>
              <option value="lunch">{copy.lunch}</option>
              <option value="afternoon">{copy.afternoon}</option>
              <option value="dinner">{copy.dinner}</option>
            </select>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <input className="h-10 rounded-md border bg-background/70 px-3 text-sm" name="category" placeholder={copy.category} />
            <input className="h-10 rounded-md border bg-background/70 px-3 text-sm" name="placeName" placeholder={copy.placeName} />
          </div>
          <input className="h-10 rounded-md border bg-background/70 px-3 text-sm" name="address" placeholder={copy.address} />
          <Button type="submit" size="sm">{copy.addToDay}</Button>
        </form>
      </details>
    </div>
  );
}
