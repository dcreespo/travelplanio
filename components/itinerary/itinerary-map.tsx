"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { MapPoi, MapPoint } from "@/components/itinerary/map-types";
import { getDictionary } from "@/lib/i18n/dictionaries";

type ItineraryMapProps = {
  points: MapPoint[];
  selectedPoiId?: string | null;
  routeKey?: string;
  selectedActivityId: string | null;
  onSelectActivity: (activityId: string) => void;
  onSelectPoi?: (poi: MapPoi) => void;
  onClearSelection: () => void;
  emptyLabel?: string;
};

type GoogleLatLngLiteral = {
  lat: number;
  lng: number;
};

type GoogleLatLng = {
  lat: () => number;
  lng: () => number;
};

type GoogleMapsListener = {
  remove: () => void;
};

type GoogleMapMouseEvent = {
  latLng?: GoogleLatLng;
  placeId?: string;
  stop?: () => void;
};

type GoogleMapControlArray = {
  push: (element: HTMLElement) => number;
};

type GoogleMap = {
  addListener: (eventName: string, handler: (event: GoogleMapMouseEvent) => void) => GoogleMapsListener;
  controls: Record<number, GoogleMapControlArray>;
  fitBounds: (bounds: GoogleLatLngBounds, padding?: number) => void;
  getZoom: () => number | undefined;
  panTo: (latLng: GoogleLatLngLiteral) => void;
  setCenter: (latLng: GoogleLatLngLiteral) => void;
  setOptions: (options: GoogleMapOptions) => void;
  setZoom: (zoom: number) => void;
};

type GoogleMapOptions = {
  backgroundColor?: string;
  center?: GoogleLatLngLiteral;
  clickableIcons?: boolean;
  colorScheme?: unknown;
  controlSize?: number;
  disableDefaultUI?: boolean;
  fullscreenControl?: boolean;
  gestureHandling?: string;
  mapId?: string;
  mapTypeControl?: boolean;
  restriction?: {
    latLngBounds: { north: number; south: number; east: number; west: number };
    strictBounds: boolean;
  };
  scaleControl?: boolean;
  streetViewControl?: boolean;
  styles?: GoogleMapStyle[];
  zoom?: number;
  zoomControl?: boolean;
};

type GoogleAdvancedMarker = {
  addListener: (eventName: string, handler: () => void) => GoogleMapsListener;
  map: GoogleMap | null;
  zIndex?: number;
};

type GooglePolyline = {
  setMap: (map: GoogleMap | null) => void;
};

type GoogleLatLngBounds = {
  extend: (latLng: GoogleLatLngLiteral) => void;
};

type GoogleMapStyle = {
  elementType?: string;
  featureType?: string;
  stylers: Array<Record<string, string | number | boolean>>;
};

type GoogleMapsNamespace = {
  ColorScheme?: { DARK: unknown; FOLLOW_SYSTEM: unknown; LIGHT: unknown };
  ControlPosition: { TOP_RIGHT: number };
  LatLngBounds: new () => GoogleLatLngBounds;
  Map: new (element: HTMLElement, options: GoogleMapOptions) => GoogleMap;
  importLibrary?: (libraryName: string) => Promise<unknown>;
  marker: {
    AdvancedMarkerElement: new (options: {
      content?: HTMLElement;
      map?: GoogleMap;
      position: GoogleLatLngLiteral;
      title?: string;
      zIndex?: number;
    }) => GoogleAdvancedMarker;
  };
  Polyline: new (options: {
    clickable?: boolean;
    geodesic?: boolean;
    map?: GoogleMap;
    path: GoogleLatLngLiteral[];
    strokeColor: string;
    strokeOpacity: number;
    strokeWeight: number;
    zIndex?: number;
  }) => GooglePolyline;
  event: {
    addListenerOnce: (instance: GoogleMap, eventName: string, handler: () => void) => GoogleMapsListener;
    clearInstanceListeners: (instance: GoogleMap | GoogleAdvancedMarker) => void;
  };
};

type GoogleGlobal = {
  maps: GoogleMapsNamespace;
};

declare global {
  interface Window {
    google?: GoogleGlobal;
    initTravelplanioGoogleMaps?: () => void;
    travelplanioGoogleMapsPromise?: Promise<GoogleGlobal>;
  }
}

const defaultMapCenter: GoogleLatLngLiteral = { lat: 20, lng: 0 };
const defaultMapZoom = 2;
const worldTileSize = 256;
const googleMapsScriptId = "travelplanio-google-maps-js";
let markerDeprecationWarningFilterInstalled = false;

const darkGoogleMapStyles: GoogleMapStyle[] = [
  { elementType: "geometry", stylers: [{ color: "#1f2933" }] },
  { elementType: "labels.icon", stylers: [{ visibility: "on" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#cbd5e1" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#0b1120" }] },
  { featureType: "administrative", elementType: "geometry", stylers: [{ color: "#334155" }] },
  { featureType: "administrative.country", elementType: "labels.text.fill", stylers: [{ color: "#e2e8f0" }] },
  { featureType: "landscape", elementType: "geometry", stylers: [{ color: "#17212f" }] },
  { featureType: "poi", elementType: "geometry", stylers: [{ color: "#1e3341" }] },
  { featureType: "poi", elementType: "labels.text.fill", stylers: [{ color: "#9ee6d0" }] },
  { featureType: "poi.park", elementType: "geometry", stylers: [{ color: "#16372f" }] },
  { featureType: "poi.park", elementType: "labels.text.fill", stylers: [{ color: "#7dd3a8" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ color: "#2b3544" }] },
  { featureType: "road", elementType: "geometry.stroke", stylers: [{ color: "#111827" }] },
  { featureType: "road", elementType: "labels.text.fill", stylers: [{ color: "#94a3b8" }] },
  { featureType: "road.highway", elementType: "geometry", stylers: [{ color: "#374151" }] },
  { featureType: "road.highway", elementType: "geometry.stroke", stylers: [{ color: "#0f172a" }] },
  { featureType: "transit", elementType: "geometry", stylers: [{ color: "#253244" }] },
  { featureType: "transit.station", elementType: "labels.text.fill", stylers: [{ color: "#a5b4fc" }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#07111f" }] },
  { featureType: "water", elementType: "labels.text.fill", stylers: [{ color: "#64748b" }] },
];

function getGoogleMapsApiKey() {
  const mapsEnabled = process.env.NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_ENABLED;
  if (mapsEnabled && ["0", "false", "off", "no"].includes(mapsEnabled.trim().toLowerCase())) {
    return null;
  }

  return process.env.NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY?.trim() || null;
}

function getGoogleMapsMapId() {
  return process.env.NEXT_PUBLIC_GOOGLE_MAPS_DARK_MAP_ID?.trim() || undefined;
}

function latLngToWorldPixel(latLng: GoogleLatLngLiteral, zoom: number) {
  const scale = worldTileSize * 2 ** zoom;
  const sinLat = Math.sin((latLng.lat * Math.PI) / 180);
  const clampedSinLat = Math.min(Math.max(sinLat, -0.9999), 0.9999);

  return {
    x: ((latLng.lng + 180) / 360) * scale,
    y: (0.5 - Math.log((1 + clampedSinLat) / (1 - clampedSinLat)) / (4 * Math.PI)) * scale,
  };
}

function worldPixelToLatLng(point: { x: number; y: number }, zoom: number): GoogleLatLngLiteral {
  const scale = worldTileSize * 2 ** zoom;
  const lng = (point.x / scale) * 360 - 180;
  const mercatorY = 0.5 - point.y / scale;
  const lat = (90 - (360 * Math.atan(Math.exp(-mercatorY * 2 * Math.PI))) / Math.PI);

  return { lat, lng };
}

function getSelectedPointCameraCenter(point: GoogleLatLngLiteral, mapHeight: number, zoom: number): GoogleLatLngLiteral {
  if (!Number.isFinite(zoom) || mapHeight <= 0) {
    return point;
  }

  const selectedPoint = latLngToWorldPixel(point, zoom);
  const verticalOffset = Math.min(260, Math.max(120, Math.round(mapHeight * 0.24)));

  return worldPixelToLatLng(
    {
      x: selectedPoint.x,
      y: selectedPoint.y + verticalOffset,
    },
    zoom,
  );
}

function installGoogleMarkerDeprecationWarningFilter() {
  if (markerDeprecationWarningFilterInstalled || typeof console === "undefined") {
    return;
  }

  const originalWarn = console.warn.bind(console);
  console.warn = (...args: unknown[]) => {
    const message = String(args[0] ?? "");
    if (message.includes("google.maps.Marker is deprecated")) {
      return;
    }

    originalWarn(...args);
  };
  markerDeprecationWarningFilterInstalled = true;
}

function loadGoogleMaps(apiKey: string) {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Google Maps can only load in the browser."));
  }

  installGoogleMarkerDeprecationWarningFilter();

  if (window.google?.maps) {
    return ensureGoogleMarkerLibrary(window.google);
  }

  if (window.travelplanioGoogleMapsPromise) {
    return window.travelplanioGoogleMapsPromise;
  }

  window.travelplanioGoogleMapsPromise = new Promise<GoogleGlobal>((resolve, reject) => {
    window.initTravelplanioGoogleMaps = () => {
      if (window.google?.maps) {
        ensureGoogleMarkerLibrary(window.google).then(resolve).catch(reject);
      } else {
        reject(new Error("Google Maps loaded without the maps namespace."));
      }
    };

    const existingScript = document.getElementById(googleMapsScriptId) as HTMLScriptElement | null;
    if (existingScript) {
      existingScript.addEventListener("error", () => reject(new Error("Google Maps script failed to load.")), { once: true });
      return;
    }

    const script = document.createElement("script");
    const params = new URLSearchParams({
      key: apiKey,
      callback: "initTravelplanioGoogleMaps",
      libraries: "marker",
      loading: "async",
      v: "weekly",
    });

    script.id = googleMapsScriptId;
    script.src = `https://maps.googleapis.com/maps/api/js?${params.toString()}`;
    script.async = true;
    script.defer = true;
    script.onerror = () => reject(new Error("Google Maps script failed to load."));
    document.head.appendChild(script);
  });

  return window.travelplanioGoogleMapsPromise;
}

async function ensureGoogleMarkerLibrary(google: GoogleGlobal) {
  if (!google.maps.ColorScheme && google.maps.importLibrary) {
    await google.maps.importLibrary("core");
  }

  if (google.maps.marker?.AdvancedMarkerElement) {
    return google;
  }

  if (google.maps.importLibrary) {
    await google.maps.importLibrary("marker");
  }

  if (!google.maps.marker?.AdvancedMarkerElement) {
    throw new Error("Google Maps marker library is not available.");
  }

  return google;
}

function isValidMapPoint(latitude: number | null, longitude: number | null) {
  return typeof latitude === "number" && Number.isFinite(latitude) && latitude >= -90 && latitude <= 90 && typeof longitude === "number" && Number.isFinite(longitude) && longitude >= -180 && longitude <= 180;
}

function hasUsableSize(element: HTMLElement) {
  const rect = element.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

function createMarkerContent({ label, isSelected, isPoi = false }: { label: string; isSelected: boolean; isPoi?: boolean }) {
  const element = document.createElement("button");
  element.type = "button";
  element.textContent = label;
  element.style.display = "grid";
  element.style.placeItems = "center";
  element.style.width = isSelected ? "2.9rem" : "2.2rem";
  element.style.height = isSelected ? "2.9rem" : "2.2rem";
  element.style.borderRadius = "9999px";
  element.style.border = isSelected ? "3px solid #a5f3fc" : "2px solid rgba(255,255,255,0.92)";
  element.style.background = isSelected ? "linear-gradient(135deg, #06b6d4, #0891b2 58%, #0f172a)" : isPoi ? "linear-gradient(135deg, #14b8a6, #0f766e)" : "linear-gradient(135deg, #020617, #0f172a 62%, #155e75)";
  element.style.color = "white";
  element.style.fontSize = isSelected ? "0.9rem" : "0.78rem";
  element.style.fontWeight = "900";
  element.style.lineHeight = "1";
  element.style.boxShadow = isSelected ? "0 0 0 7px rgba(34,211,238,0.18), 0 18px 42px rgba(34,211,238,0.36)" : "0 14px 30px rgb(2 6 23 / 0.45)";
  element.style.cursor = "pointer";
  element.style.userSelect = "none";
  return element;
}

function createRouteKey(routeKey: string, points: MapPoint[]) {
  return `${routeKey}:${points.map((point) => `${point.id}:${point.latitude.toFixed(5)},${point.longitude.toFixed(5)}`).join("|")}`;
}

type ItineraryCopy = ReturnType<typeof getDictionary>["itinerary"];

function MapLoadingOverlay({ copy }: { copy: ItineraryCopy }) {
  return (
    <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden bg-background">
      <div className="absolute inset-0 bg-[linear-gradient(135deg,rgba(20,184,166,0.16),transparent_34%),linear-gradient(45deg,rgba(14,165,233,0.18),transparent_40%),linear-gradient(180deg,var(--muted),var(--background))]" />
      <div className="absolute inset-0 opacity-35 [background-image:linear-gradient(var(--border)_1px,transparent_1px),linear-gradient(90deg,var(--border)_1px,transparent_1px)] [background-size:64px_64px] dark:opacity-20" />
      <div className="absolute left-[16%] top-[34%] h-2 w-[58%] rotate-[-8deg] rounded-md bg-primary/25 shadow-[0_0_40px_rgba(14,165,233,0.18)]" />
      <div className="absolute left-[28%] top-[52%] h-2 w-[42%] rotate-[16deg] rounded-md bg-accent/35" />
      <div className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-4 rounded-lg border bg-background/85 px-6 py-5 text-center shadow-2xl backdrop-blur-md">
        <div className="relative size-12 rounded-md border border-primary/25 bg-primary/10">
          <div className="absolute inset-2 animate-ping rounded-md bg-primary/20" />
          <div className="absolute inset-3 rounded-md bg-primary shadow-[0_0_28px_rgba(14,165,233,0.45)]" />
        </div>
        <div>
          <p className="text-sm font-medium">{copy.mapLoading}</p>
          <p className="mt-1 text-xs text-muted-foreground">{copy.mapLoadingBody}</p>
        </div>
      </div>
    </div>
  );
}

function GoogleItineraryMap({ points, selectedPoiId, routeKey, selectedActivityId, onSelectActivity, onSelectPoi, onClearSelection, emptyLabel }: ItineraryMapProps & { copy: ItineraryCopy }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<GoogleMap | null>(null);
  const mapsRef = useRef<GoogleMapsNamespace | null>(null);
  const markersRef = useRef<GoogleAdvancedMarker[]>([]);
  const selectedPoiMarkerRef = useRef<GoogleAdvancedMarker | null>(null);
  const routeLinesRef = useRef<GooglePolyline[]>([]);
  const listenersRef = useRef<GoogleMapsListener[]>([]);
  const fitTimeoutsRef = useRef<number[]>([]);
  const pointsRef = useRef(points);
  const selectedActivityRef = useRef(selectedActivityId);
  const onSelectActivityRef = useRef(onSelectActivity);
  const onSelectPoiRef = useRef(onSelectPoi);
  const onClearSelectionRef = useRef(onClearSelection);
  const lastAutoFitKeyRef = useRef<string | null>(null);
  const hadUsableSizeRef = useRef(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [isMapLoaded, setIsMapLoaded] = useState(false);
  const copy = getDictionary("en").itinerary;

  useEffect(() => {
    pointsRef.current = points;
  }, [points]);

  useEffect(() => {
    selectedActivityRef.current = selectedActivityId;
  }, [selectedActivityId]);

  useEffect(() => {
    onSelectActivityRef.current = onSelectActivity;
  }, [onSelectActivity]);

  useEffect(() => {
    onSelectPoiRef.current = onSelectPoi;
  }, [onSelectPoi]);

  useEffect(() => {
    onClearSelectionRef.current = onClearSelection;
  }, [onClearSelection]);

  const clearFitTimeouts = useCallback(() => {
    fitTimeoutsRef.current.forEach((timeoutId) => window.clearTimeout(timeoutId));
    fitTimeoutsRef.current = [];
  }, []);

  const fitRouteBounds = useCallback(
    (fitPoints: MapPoint[]) => {
      const map = mapRef.current;
      const maps = mapsRef.current;

      if (!map || !maps || !fitPoints.length || !containerRef.current || !hasUsableSize(containerRef.current)) {
        return;
      }

      if (fitPoints.length === 1) {
        map.setCenter({ lat: fitPoints[0].latitude, lng: fitPoints[0].longitude });
        map.setZoom(13);
        return;
      }

      const bounds = new maps.LatLngBounds();
      fitPoints.forEach((point) => bounds.extend({ lat: point.latitude, lng: point.longitude }));
      map.fitBounds(bounds, 78);
    },
    [],
  );

  const fitRouteAfterLayoutSettles = useCallback(
    (fitPoints: MapPoint[]) => {
      clearFitTimeouts();
      fitTimeoutsRef.current = [window.setTimeout(() => fitRouteBounds(fitPoints), 90)];
    },
    [clearFitTimeouts, fitRouteBounds],
  );

  const updateRoute = useCallback((map: GoogleMap, maps: GoogleMapsNamespace, routePoints: MapPoint[]) => {
    routeLinesRef.current.forEach((line) => line.setMap(null));
    routeLinesRef.current = [];

    if (routePoints.length < 2) {
      return;
    }

    const path = routePoints.map((point) => ({ lat: point.latitude, lng: point.longitude }));
    routeLinesRef.current = [
      new maps.Polyline({
        clickable: false,
        geodesic: false,
        map,
        path,
        strokeColor: "#020617",
        strokeOpacity: 0.85,
        strokeWeight: 9,
        zIndex: 10,
      }),
      new maps.Polyline({
        clickable: false,
        geodesic: false,
        map,
        path,
        strokeColor: "#22d3ee",
        strokeOpacity: 0.96,
        strokeWeight: 4,
        zIndex: 11,
      }),
    ];
  }, []);

  const updateMarkers = useCallback((map: GoogleMap, maps: GoogleMapsNamespace, markerPoints: MapPoint[], currentSelectedActivityId: string | null) => {
    markersRef.current.forEach((marker) => {
      maps.event.clearInstanceListeners(marker);
      marker.map = null;
    });
    markersRef.current = [];

    markerPoints.forEach((point) => {
      const isSelected = point.activityId === currentSelectedActivityId;
      const marker = new maps.marker.AdvancedMarkerElement({
        content: createMarkerContent({ label: point.label, isSelected }),
        map,
        position: { lat: point.latitude, lng: point.longitude },
        title: point.title,
        zIndex: isSelected ? 35 : 25,
      });

      marker.addListener("click", () => onSelectActivityRef.current(point.activityId));
      markersRef.current.push(marker);
    });
  }, []);

  useEffect(() => {
    const apiKey = getGoogleMapsApiKey();
    const container = containerRef.current;

    if (!container) {
      return;
    }

    if (!apiKey) {
      queueMicrotask(() => {
        setIsMapLoaded(true);
        setNotice("Google Maps is not configured. Set NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY.");
      });
      return;
    }

    let cancelled = false;
    let resizeObserver: ResizeObserver | null = null;

    function createMapIfReady(google: GoogleGlobal) {
      const target = containerRef.current;
      if (cancelled || !target || mapRef.current || !hasUsableSize(target)) {
        return;
      }

      const maps = google.maps;
      const initialPoint = pointsRef.current[0];
      const mapId = getGoogleMapsMapId();
      const map = new maps.Map(target, {
        backgroundColor: "#020617",
        center: initialPoint ? { lat: initialPoint.latitude, lng: initialPoint.longitude } : defaultMapCenter,
        clickableIcons: true,
        colorScheme: maps.ColorScheme?.DARK,
        controlSize: 32,
        disableDefaultUI: false,
        fullscreenControl: false,
        gestureHandling: "greedy",
        mapId,
        mapTypeControl: false,
        scaleControl: false,
        streetViewControl: false,
        styles: mapId ? undefined : darkGoogleMapStyles,
        zoom: initialPoint ? 12 : defaultMapZoom,
        zoomControl: true,
      });

      mapRef.current = map;
      mapsRef.current = maps;
      setIsMapLoaded(true);
      setNotice(null);

      listenersRef.current.push(
        map.addListener("dragstart", () => {
          clearFitTimeouts();
        }),
        map.addListener("click", (event) => {
          if (event.placeId) {
            event.stop?.();

            const matchingStop = pointsRef.current.find((point) => point.googlePlaceId === event.placeId);
            if (matchingStop) {
              if (selectedPoiMarkerRef.current) {
                selectedPoiMarkerRef.current.map = null;
                selectedPoiMarkerRef.current = null;
              }
              onSelectActivityRef.current(matchingStop.activityId);
              return;
            }

            const latitude = event.latLng?.lat();
            const longitude = event.latLng?.lng();
            if (typeof latitude === "number" && typeof longitude === "number") {
              if (selectedPoiMarkerRef.current) {
                selectedPoiMarkerRef.current.map = null;
              }
              selectedPoiMarkerRef.current = new maps.marker.AdvancedMarkerElement({
                content: createMarkerContent({ label: "+", isSelected: true, isPoi: true }),
                map,
                position: { lat: latitude, lng: longitude },
                title: "Selected place",
                zIndex: 45,
              });

              onSelectPoiRef.current?.({
                placeId: event.placeId,
                name: "Loading place",
                address: null,
                latitude,
                longitude,
                types: [],
                rating: null,
                userRatingsTotal: null,
                openNow: null,
              });
            }
            return;
          }

          onClearSelectionRef.current();
        }),
      );

      updateRoute(map, maps, pointsRef.current);
      updateMarkers(map, maps, pointsRef.current, selectedActivityRef.current);
      fitRouteAfterLayoutSettles(pointsRef.current);
    }

    loadGoogleMaps(apiKey)
      .then((google) => {
        if (cancelled) return;
        resizeObserver = new ResizeObserver(() => {
          const isUsable = Boolean(containerRef.current && hasUsableSize(containerRef.current));
          if (!mapRef.current) {
            createMapIfReady(google);
            hadUsableSizeRef.current = isUsable;
            return;
          }

          if (!hadUsableSizeRef.current && isUsable) {
            fitRouteAfterLayoutSettles(pointsRef.current);
          }

          hadUsableSizeRef.current = isUsable;
        });
        resizeObserver.observe(container);
        hadUsableSizeRef.current = hasUsableSize(container);
        createMapIfReady(google);
      })
      .catch((error: Error) => {
        if (cancelled) return;
        setIsMapLoaded(true);
        setNotice(error.message);
      });

    return () => {
      cancelled = true;
      clearFitTimeouts();
      resizeObserver?.disconnect();
      listenersRef.current.forEach((listener) => listener.remove());
      listenersRef.current = [];
      routeLinesRef.current.forEach((line) => line.setMap(null));
      routeLinesRef.current = [];
      markersRef.current.forEach((marker) => (marker.map = null));
      markersRef.current = [];
      if (selectedPoiMarkerRef.current) {
        selectedPoiMarkerRef.current.map = null;
      }
      selectedPoiMarkerRef.current = null;
      mapRef.current = null;
    };
  }, [clearFitTimeouts, fitRouteAfterLayoutSettles, updateMarkers, updateRoute]);

  useEffect(() => {
    const map = mapRef.current;
    const maps = mapsRef.current;
    if (!map || !maps) return;

    updateRoute(map, maps, points);
    updateMarkers(map, maps, points, selectedActivityId);

    const fitKey = createRouteKey(routeKey ?? "route", points);
    if (lastAutoFitKeyRef.current !== fitKey) {
      lastAutoFitKeyRef.current = fitKey;
      fitRouteAfterLayoutSettles(points);
    }
  }, [fitRouteAfterLayoutSettles, points, routeKey, selectedActivityId, updateMarkers, updateRoute]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const selectedPoint = points.find((point) => point.activityId === selectedActivityId);
    if (!selectedPoint) return;

    const zoom = map.getZoom() ?? defaultMapZoom;
    const mapHeight = containerRef.current?.clientHeight ?? 0;
    const cameraCenter = getSelectedPointCameraCenter({ lat: selectedPoint.latitude, lng: selectedPoint.longitude }, mapHeight, zoom);

    map.panTo(cameraCenter);
  }, [points, selectedActivityId]);

  useEffect(() => {
    if (selectedPoiId) return;
    if (selectedPoiMarkerRef.current) {
      selectedPoiMarkerRef.current.map = null;
    }
    selectedPoiMarkerRef.current = null;
  }, [selectedPoiId]);

  return (
    <>
      <div ref={containerRef} className="absolute inset-0 h-full w-full bg-slate-950" />
      <button
        type="button"
        onClick={() => {
          clearFitTimeouts();
          fitRouteBounds(pointsRef.current);
        }}
        className="absolute right-4 top-4 z-10 rounded-md border border-white/10 bg-white px-3 py-2 text-xs font-bold text-slate-900 shadow-lg transition-colors hover:bg-cyan-50"
      >
        Center route
      </button>
      {!isMapLoaded ? <MapLoadingOverlay copy={copy} /> : null}
      {notice ? <div className="absolute inset-x-4 top-4 z-10 rounded-lg border bg-background/90 p-3 text-xs text-muted-foreground shadow-lg">{notice}</div> : null}
      {!points.length ? <div className="absolute inset-x-4 bottom-4 rounded-lg border bg-background/90 p-4 text-sm text-muted-foreground shadow-lg">{emptyLabel ?? copy.noCoordinates}</div> : null}
    </>
  );
}

export function ItineraryMap(props: ItineraryMapProps) {
  const copy = getDictionary("en").itinerary;

  return (
    <div className="relative h-full min-h-[360px] overflow-hidden rounded-none border-0 bg-muted lg:h-full">
      <GoogleItineraryMap {...props} copy={copy} />
    </div>
  );
}

export { isValidMapPoint };
