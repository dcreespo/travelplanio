"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";

import { cn } from "@/lib/utils";

const WEEKDAY_LABELS = ["M", "T", "W", "T", "F", "S", "S"] as const;

type DatePickerFieldProps = {
  name?: string;
  value: string;
  onChange: (value: string) => void;
  min?: string;
  max?: string;
  placeholder: string;
  label: string;
  rangeStart?: string;
  rangeEnd?: string;
};

function toDateKey(date: Date) {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseDateKey(value: string) {
  if (!value) return null;
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return null;
  return new Date(year, month - 1, day);
}

function formatDateLabel(value: string) {
  const date = parseDateKey(value);
  if (!date) return "";
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(date);
}

function addMonths(date: Date, amount: number) {
  return new Date(date.getFullYear(), date.getMonth() + amount, 1);
}

export function DatePickerField({ name, value, onChange, min, max, placeholder, label, rangeStart, rangeEnd }: DatePickerFieldProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const selectedDate = parseDateKey(value);
  const [isOpen, setIsOpen] = useState(false);
  const [visibleMonth, setVisibleMonth] = useState(() => selectedDate ?? parseDateKey(min ?? "") ?? new Date());

  useEffect(() => {
    function handlePointerDown(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    window.addEventListener("pointerdown", handlePointerDown);
    return () => window.removeEventListener("pointerdown", handlePointerDown);
  }, []);

  const days = useMemo(() => {
    const year = visibleMonth.getFullYear();
    const month = visibleMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const startOffset = (firstDay.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<Date | null> = Array.from({ length: startOffset }, () => null);

    for (let day = 1; day <= daysInMonth; day += 1) {
      cells.push(new Date(year, month, day));
    }

    while (cells.length % 7 !== 0) {
      cells.push(null);
    }

    return cells;
  }, [visibleMonth]);

  function isDisabled(date: Date) {
    const key = toDateKey(date);
    return Boolean((min && key < min) || (max && key > max));
  }

  function isInRange(date: Date) {
    const key = toDateKey(date);
    return Boolean(rangeStart && rangeEnd && key > rangeStart && key < rangeEnd);
  }

  function handleSelect(date: Date) {
    if (isDisabled(date)) return;
    onChange(toDateKey(date));
    setIsOpen(false);
  }

  const monthLabel = new Intl.DateTimeFormat("en", { month: "long", year: "numeric" }).format(visibleMonth);
  const calendarPanel = (
    <>
      <div className="mb-3 flex items-center justify-between">
        <button type="button" aria-label="Previous month" onClick={() => setVisibleMonth((month) => addMonths(month, -1))} className="rounded-md p-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground">
          <ChevronLeft className="h-4 w-4" />
        </button>
        <p className="text-sm font-semibold text-foreground">{monthLabel}</p>
        <button type="button" aria-label="Next month" onClick={() => setVisibleMonth((month) => addMonths(month, 1))} className="rounded-md p-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground">
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium uppercase text-muted-foreground">
        {WEEKDAY_LABELS.map((day, index) => (
          <span key={`${day}-${index}`} className="py-1">
            {day}
          </span>
        ))}
      </div>

      <div className="mt-1 grid grid-cols-7 gap-1">
        {days.map((date, index) => {
          if (!date) {
            return <span key={`empty-${index}`} className="h-9" />;
          }

          const key = toDateKey(date);
          const isSelected = key === value;
          const disabled = isDisabled(date);
          const inRange = isInRange(date);

          return (
            <button
              key={key}
              type="button"
              onClick={() => handleSelect(date)}
              disabled={disabled}
              className={cn(
                "h-9 rounded-md text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                inRange ? "bg-primary/10 text-primary" : "text-foreground hover:bg-secondary",
                isSelected ? "bg-primary text-primary-foreground hover:bg-primary" : null,
                disabled ? "cursor-not-allowed text-muted-foreground/35 hover:bg-transparent" : null,
              )}
            >
              {date.getDate()}
            </button>
          );
        })}
      </div>

      {value ? (
        <button type="button" onClick={() => onChange("")} className="mt-3 w-full rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground">
          Clear date
        </button>
      ) : null}
    </>
  );

  return (
    <div ref={containerRef} className="relative">
      {name ? <input type="hidden" name={name} value={value} /> : null}
      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        className="flex h-12 w-full items-center gap-3 rounded-md border border-border bg-secondary px-3 text-left text-sm text-foreground shadow-xs transition-all hover:border-primary/60 focus-visible:border-ring focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
      >
        <Calendar className="h-5 w-5 shrink-0 text-muted-foreground" />
        <span className={cn("truncate", value ? "text-foreground" : "text-muted-foreground")}>{value ? formatDateLabel(value) : placeholder}</span>
      </button>

      {isOpen ? (
        <>
          <div role="dialog" aria-label={label} className="absolute left-0 top-full z-50 mt-2 hidden w-72 rounded-xl border border-border bg-card p-3 shadow-2xl sm:block">
            {calendarPanel}
          </div>
          <div className="fixed inset-0 z-[110] bg-black/60 backdrop-blur-sm sm:hidden" onClick={() => setIsOpen(false)} />
          <div role="dialog" aria-modal="true" aria-label={label} className="fixed inset-x-0 bottom-0 z-[111] rounded-t-2xl border border-border bg-card p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-2xl sm:hidden">
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-border" />
            <div className="mx-auto max-w-sm">{calendarPanel}</div>
          </div>
        </>
      ) : null}
    </div>
  );
}
