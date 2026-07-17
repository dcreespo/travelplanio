"use client";

import type { KeyboardEvent } from "react";
import { useEffect, useId, useRef, useState } from "react";
import { MapPin, Search } from "lucide-react";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type PlaceSuggestion = {
  id: string;
  label: string;
  secondaryText: string | null;
  geographicKind: "city" | "region" | "country" | null;
};

export type SelectedDestination = {
  placeId: string;
  label: string;
  secondaryText: string | null;
  description: string;
  geographicKind: "city" | "region" | "country" | null;
  sessionToken?: string;
};

type DestinationAutocompleteProps = {
  value: string;
  onChange: (value: string) => void;
  selectedDestination: SelectedDestination | null;
  onSelectedDestinationChange: (destination: SelectedDestination | null) => void;
  name?: string;
  placeIdName?: string;
  sessionTokenName?: string;
  placeholder?: string;
  required?: boolean;
  invalid?: boolean;
  className?: string;
  searchKind?: "destination" | "city";
};

export function DestinationAutocomplete({
  value,
  onChange,
  selectedDestination,
  onSelectedDestinationChange,
  name,
  placeIdName,
  sessionTokenName = "destinationSessionToken",
  placeholder = "Search for a city, region, or country",
  required = false,
  invalid = false,
  className,
  searchKind = "destination",
}: DestinationAutocompleteProps) {
  const listboxId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [sessionToken, setSessionToken] = useState(() => createAutocompleteSessionToken());

  function resetSessionToken() {
    setSessionToken(createAutocompleteSessionToken());
  }

  function handleValueChange(nextValue: string) {
    if (nextValue.trim().length < 2) {
      setSuggestions([]);
      setIsOpen(false);
      setIsLoading(false);
      setHasSearched(false);
    }

    if (selectedDestination && nextValue !== selectedDestination.description) {
      onSelectedDestinationChange(null);
      resetSessionToken();
    }

    onChange(nextValue);
  }

  useEffect(() => {
    const trimmedValue = value.trim();

    if (trimmedValue.length < 2) {
      return;
    }

    if (selectedDestination && trimmedValue === selectedDestination.description) {
      return;
    }

    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      setIsLoading(true);

      try {
        const params = new URLSearchParams({ q: trimmedValue, sessionToken, kind: searchKind });
        const response = await fetch(`/api/places/autocomplete?${params.toString()}`, {
          signal: controller.signal,
        });
        const payload = (await response.json()) as { suggestions?: PlaceSuggestion[] };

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
  }, [searchKind, selectedDestination, sessionToken, value]);

  useEffect(() => {
    function handlePointerDown(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    window.addEventListener("pointerdown", handlePointerDown);
    return () => window.removeEventListener("pointerdown", handlePointerDown);
  }, []);

  function selectSuggestion(suggestion: PlaceSuggestion) {
    const destination = [suggestion.label, suggestion.secondaryText].filter(Boolean).join(", ");
    onChange(destination);
    onSelectedDestinationChange({
      placeId: suggestion.id,
      label: suggestion.label,
      secondaryText: suggestion.secondaryText,
      description: destination,
      geographicKind: suggestion.geographicKind,
      sessionToken,
    });
    setSuggestions([]);
    setHasSearched(false);
    setIsOpen(false);
    setActiveIndex(-1);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      setIsOpen(false);
      setActiveIndex(-1);
      return;
    }

    if (!isOpen || suggestions.length === 0) {
      return;
    }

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
    <div ref={containerRef} className="relative">
      {placeIdName ? <input type="hidden" name={placeIdName} value={selectedDestination?.placeId ?? ""} /> : null}
      {sessionTokenName ? <input type="hidden" name={sessionTokenName} value={selectedDestination?.sessionToken ?? sessionToken} /> : null}
      <MapPin className="pointer-events-none absolute left-3 top-1/2 z-10 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
      <Input
        name={name}
        placeholder={placeholder}
        value={value}
        onChange={(event) => handleValueChange(event.target.value)}
        onFocus={() => {
          if (suggestions.length > 0 || isLoading || hasSearched) setIsOpen(true);
        }}
        onKeyDown={handleKeyDown}
        role="combobox"
        aria-autocomplete="list"
        aria-controls={showPanel ? listboxId : undefined}
        aria-expanded={showPanel}
        aria-activedescendant={activeIndex >= 0 ? `${listboxId}-${activeIndex}` : undefined}
        aria-invalid={invalid}
        autoComplete="off"
        className={cn("h-12 border-border bg-secondary pl-11 text-sm transition-all focus:border-primary md:text-sm", invalid ? "border-destructive/70 focus-visible:border-destructive" : null, className)}
        required={required}
      />

      {showPanel ? (
        <div id={listboxId} role="listbox" className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-xl border border-border bg-card shadow-xl">
          {isLoading && suggestions.length === 0 ? (
            <div className="flex items-center gap-2 px-3 py-3 text-sm text-muted-foreground">
              <Search className="h-4 w-4 animate-pulse" />
              Searching destinations...
            </div>
          ) : null}

          {!isLoading && hasSearched && suggestions.length === 0 ? <div className="px-3 py-3 text-sm text-muted-foreground">No suggestions found. You can keep this destination.</div> : null}

          {suggestions.map((suggestion, index) => (
            <button
              key={suggestion.id}
              id={`${listboxId}-${index}`}
              type="button"
              role="option"
              aria-selected={activeIndex === index}
              onMouseEnter={() => setActiveIndex(index)}
              onClick={() => selectSuggestion(suggestion)}
              className={cn(
                "flex w-full items-start gap-3 px-3 py-3 text-left transition-colors",
                activeIndex === index ? "bg-primary/10 text-foreground" : "hover:bg-secondary",
              )}
            >
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <span className="min-w-0">
                <span className="flex items-center gap-2 text-sm font-medium text-foreground">
                  <span className="truncate">{suggestion.label}</span>
                  {suggestion.geographicKind ? <span className="shrink-0 rounded-full border border-border px-2 py-0.5 text-[10px] font-semibold uppercase text-muted-foreground">{suggestion.geographicKind}</span> : null}
                </span>
                {suggestion.secondaryText ? <span className="block truncate text-xs text-muted-foreground">{suggestion.secondaryText}</span> : null}
              </span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function createAutocompleteSessionToken() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
