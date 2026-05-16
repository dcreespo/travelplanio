"use client";

import maplibregl from "maplibre-gl";
import type { GeoJSONSource } from "maplibre-gl";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";

import type { MapPoint } from "@/components/itinerary/map-types";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { resolveMapTilerStyleUrl } from "@/lib/maps/maptiler-styles";

type ItineraryMapProps = {
  points: MapPoint[];
  selectedActivityId: string | null;
  onSelectActivity: (activityId: string) => void;
  onClearSelection: () => void;
  emptyLabel?: string;
};

const routeSourceId = "travelplanio-route";
const routeCasingLayerId = "travelplanio-route-casing";
const routeLayerId = "travelplanio-route";
const defaultMapCenter: [number, number] = [0, 20];
const defaultMapZoom = 1.5;
const zeroSizeNotice = "Map container has zero size. Check the active layout or hidden parent container.";

const LeafletItineraryMap = dynamic(() => import("@/components/itinerary/leaflet-itinerary-map").then((module) => module.LeafletItineraryMap), {
  ssr: false,
  loading: () => <div className="absolute inset-0 grid place-items-center text-sm text-muted-foreground">...</div>,
});

function buildRouteGeoJson(points: MapPoint[]) {
  return {
    type: "FeatureCollection" as const,
    features: points.length > 1
      ? [
          {
            type: "Feature" as const,
            properties: {},
            geometry: {
              type: "LineString" as const,
              coordinates: points.map((point) => [point.longitude, point.latitude]),
            },
          },
        ]
      : [],
  };
}

function fitMapLibreToPoints(map: maplibregl.Map, points: MapPoint[]) {
  if (points.length > 1) {
    const bounds = new maplibregl.LngLatBounds();
    points.forEach((point) => bounds.extend([point.longitude, point.latitude]));
    map.fitBounds(bounds, { padding: 72, maxZoom: 14 });
    return;
  }

  if (points[0]) {
    map.flyTo({ center: [points[0].longitude, points[0].latitude], zoom: 13 });
  }
}

function isValidMapPoint(latitude: number | null, longitude: number | null) {
  return typeof latitude === "number" && Number.isFinite(latitude) && latitude >= -90 && latitude <= 90 && typeof longitude === "number" && Number.isFinite(longitude) && longitude >= -180 && longitude <= 180;
}

function getElementSize(element: HTMLElement) {
  const rect = element.getBoundingClientRect();

  return {
    width: rect.width,
    height: rect.height,
  };
}

function getMapElementSizes(container: HTMLDivElement | null) {
  const canvas = container?.querySelector<HTMLCanvasElement>(".maplibregl-canvas") ?? null;
  const containerSize = container ? getElementSize(container) : null;
  const canvasSize = canvas ? getElementSize(canvas) : null;

  return {
    container: containerSize,
    parent: container?.parentElement ? getElementSize(container.parentElement) : null,
    canvas: canvasSize ? { ...canvasSize, attributeWidth: canvas?.width, attributeHeight: canvas?.height } : null,
  };
}

function hasUsableSize(element: HTMLElement) {
  const size = getElementSize(element);
  return size.width > 0 && size.height > 0;
}

function getZeroSizeDiagnostic(container: HTMLDivElement) {
  const sizes = getMapElementSizes(container);
  return `Map container is still zero-sized. Container ${sizes.container?.width ?? 0}x${sizes.container?.height ?? 0}; parent ${sizes.parent?.width ?? 0}x${sizes.parent?.height ?? 0}.`;
}

function isZeroSizeMapNotice(notice: string | null) {
  return notice === zeroSizeNotice || notice?.startsWith("Map container is still zero-sized.");
}

function addOrUpdateRouteLine(map: maplibregl.Map, points: MapPoint[]) {
  if (!map.isStyleLoaded()) {
    return false;
  }

  const routeData = buildRouteGeoJson(points);
  const existingSource = map.getSource(routeSourceId);

  if (existingSource && "setData" in existingSource) {
    (existingSource as GeoJSONSource).setData(routeData);
  } else {
    map.addSource(routeSourceId, {
      type: "geojson",
      data: routeData,
    });
  }

  if (!map.getLayer(routeCasingLayerId)) {
    map.addLayer({
      id: routeCasingLayerId,
      type: "line",
      source: routeSourceId,
      layout: {
        "line-cap": "round",
        "line-join": "round",
      },
      paint: {
        "line-color": "#020617",
        "line-opacity": 0.85,
        "line-width": 9,
      },
    });
  }

  if (!map.getLayer(routeLayerId)) {
    map.addLayer({
      id: routeLayerId,
      type: "line",
      source: routeSourceId,
      layout: {
        "line-cap": "round",
        "line-join": "round",
      },
      paint: {
        "line-color": "#22d3ee",
        "line-opacity": 0.95,
        "line-width": 4,
      },
    });
  }

  return true;
}

function createMapLibreMarkerElement(point: MapPoint, isSelected: boolean) {
  const element = document.createElement("button");
  element.type = "button";
  element.textContent = point.label;
  element.title = point.title;
  element.setAttribute("aria-label", `Select ${point.title}`);
  element.style.display = "flex";
  element.style.minWidth = isSelected ? "2.75rem" : "2.1rem";
  element.style.height = isSelected ? "2.75rem" : "2.1rem";
  element.style.alignItems = "center";
  element.style.justifyContent = "center";
  element.style.borderRadius = "9999px";
  element.style.border = isSelected ? "3px solid #a5f3fc" : "2px solid rgba(255,255,255,0.9)";
  element.style.background = isSelected ? "linear-gradient(135deg, #06b6d4, #0891b2 58%, #0f172a)" : "linear-gradient(135deg, #020617, #0f172a 62%, #155e75)";
  element.style.color = "white";
  element.style.fontSize = isSelected ? "0.9rem" : "0.78rem";
  element.style.fontWeight = "900";
  element.style.boxShadow = isSelected ? "0 0 0 7px rgba(34,211,238,0.18), 0 18px 42px rgba(34,211,238,0.36)" : "0 14px 30px rgb(2 6 23 / 0.45)";
  element.style.padding = "0 0.5rem";
  element.style.cursor = "pointer";
  element.style.willChange = "transform";
  return element;
}

function createPopupContent(point: MapPoint) {
  const wrapper = document.createElement("div");
  wrapper.className = "travelplanio-popup-content";

  const eyebrow = document.createElement("p");
  eyebrow.className = "travelplanio-popup-eyebrow";
  eyebrow.textContent = `Stop ${point.label}${point.timeSlot ? ` - ${point.timeSlot}` : ""}`;

  const title = document.createElement("p");
  title.className = "travelplanio-popup-title";
  title.textContent = point.title;

  wrapper.append(eyebrow, title);
  return wrapper;
}

function hasWebGLSupport() {
  const canvas = document.createElement("canvas");
  return Boolean(canvas.getContext("webgl2") ?? canvas.getContext("webgl") ?? canvas.getContext("experimental-webgl"));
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

function MapLibreItineraryMap({
  points,
  styleUrl,
  copy,
  selectedActivityId,
  onSelectActivity,
  onClearSelection,
}: {
  points: MapPoint[];
  styleUrl: string | null;
  copy: ItineraryCopy;
  selectedActivityId: string | null;
  onSelectActivity: (activityId: string) => void;
  onClearSelection: () => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const markerByActivityRef = useRef<Map<string, maplibregl.Marker>>(new Map());
  const pointsRef = useRef(points);
  const styleUrlRef = useRef(styleUrl);
  const onClearSelectionRef = useRef(onClearSelection);
  const [notice, setNotice] = useState<string | null>(null);
  const [mapReadyVersion, setMapReadyVersion] = useState(0);
  const [isMapLoaded, setIsMapLoaded] = useState(false);

  useEffect(() => {
    pointsRef.current = points;
  }, [points]);

  useEffect(() => {
    onClearSelectionRef.current = onClearSelection;
  }, [onClearSelection]);

  useEffect(() => {
    const map = mapRef.current;

    if (!styleUrl) {
      queueMicrotask(() => setNotice("Map style is not configured. Set NEXT_PUBLIC_MAPTILER_KEY or NEXT_PUBLIC_MAP_STYLE_URL."));
      return;
    }

    if (!map || styleUrlRef.current === styleUrl) {
      styleUrlRef.current = styleUrl;
      return;
    }

    styleUrlRef.current = styleUrl;
    setIsMapLoaded(false);
    map.setStyle(styleUrl);
  }, [styleUrl]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) {
      return;
    }

    if (!hasWebGLSupport()) {
      queueMicrotask(() => {
        setNotice("MapLibre WebGL is not supported in this browser.");
      });
      return;
    }

    const container = containerRef.current;
    let cancelled = false;
    let map: maplibregl.Map | null = null;
    let secondFrameId: number | undefined;
    let resizeFrameId: number | undefined;
    let resizeTimeoutId: number | undefined;
    let diagnosticTimeoutId: number | undefined;

    const resizeMap = () => {
      if (!map) {
        return;
      }

      map.resize();
      const sizes = getMapElementSizes(container);
      if (sizes.container && (sizes.container.width === 0 || sizes.container.height === 0)) {
        setNotice(zeroSizeNotice);
      } else {
        setNotice((currentNotice) => (isZeroSizeMapNotice(currentNotice) ? null : currentNotice));
        if (map.loaded() || map.isStyleLoaded()) {
          setIsMapLoaded(true);
        }
      }
    };

    const scheduleResize = () => {
      resizeFrameId = requestAnimationFrame(() => resizeMap());
      resizeTimeoutId = window.setTimeout(() => resizeMap(), 100);
    };

    const markMapReady = () => {
      setNotice((currentNotice) => (isZeroSizeMapNotice(currentNotice) ? null : currentNotice));
      setIsMapLoaded(true);
      setMapReadyVersion((version) => version + 1);
      scheduleResize();
    };

    const createMap = () => {
      if (cancelled || mapRef.current || !hasUsableSize(container)) {
        return false;
      }

      setNotice((currentNotice) => (isZeroSizeMapNotice(currentNotice) ? null : currentNotice));

      const initialStyleUrl = styleUrlRef.current;

      if (!initialStyleUrl) {
        setNotice("Map style is not configured. Set NEXT_PUBLIC_MAPTILER_KEY or NEXT_PUBLIC_MAP_STYLE_URL.");
        setIsMapLoaded(true);
        return false;
      }

      const currentPoints = pointsRef.current;

      map = new maplibregl.Map({
        container,
        style: initialStyleUrl,
        center: currentPoints[0] ? [currentPoints[0].longitude, currentPoints[0].latitude] : defaultMapCenter,
        zoom: currentPoints[0] ? 12 : defaultMapZoom,
        pitch: 0,
        attributionControl: { compact: true },
      });

      mapRef.current = map;
      map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "top-right");

      map.on("styleimagemissing", (event) => {
        if (!map || !event.id || map.hasImage(event.id)) {
          return;
        }

        map.addImage(event.id, { width: 1, height: 1, data: new Uint8Array([0, 0, 0, 0]) });
      });

      map.on("load", () => markMapReady());

      map.on("style.load", () => {
        markMapReady();
      });

      map.on("error", (event) => {
        const message = event.error instanceof Error ? event.error.message : "MapLibre emitted an unknown error.";
        const diagnostic = `MapLibre error: ${message}`;
        setIsMapLoaded(true);
        setNotice(diagnostic);
        console.error("[Travelplanio map] MapLibre error", { message, styleUrl: styleUrlRef.current, error: event.error, sizes: getMapElementSizes(container) });
      });

      map.on("click", () => onClearSelectionRef.current());

      scheduleResize();
      return true;
    };

    const tryCreateMap = () => {
      if (createMap() && diagnosticTimeoutId) {
        window.clearTimeout(diagnosticTimeoutId);
        diagnosticTimeoutId = undefined;
      }
    };

    const handleWindowResize = () => (mapRef.current ? resizeMap() : tryCreateMap());
    const resizeObserver = new ResizeObserver(() => (mapRef.current ? resizeMap() : tryCreateMap()));
    resizeObserver.observe(container);
    window.addEventListener("resize", handleWindowResize);

    const firstFrameId = requestAnimationFrame(() => tryCreateMap());
    secondFrameId = requestAnimationFrame(() => {
      secondFrameId = requestAnimationFrame(() => tryCreateMap());
    });
    const retryTimeoutId = window.setTimeout(() => tryCreateMap(), 100);
    diagnosticTimeoutId = window.setTimeout(() => {
      if (!mapRef.current) {
        setNotice(getZeroSizeDiagnostic(container));
      }
    }, 500);

    return () => {
      cancelled = true;
      window.removeEventListener("resize", handleWindowResize);
      resizeObserver.disconnect();
      cancelAnimationFrame(firstFrameId);
      if (secondFrameId !== undefined) {
        cancelAnimationFrame(secondFrameId);
      }
      if (resizeFrameId !== undefined) {
        cancelAnimationFrame(resizeFrameId);
      }
      if (resizeTimeoutId) {
        window.clearTimeout(resizeTimeoutId);
      }
      if (retryTimeoutId) {
        window.clearTimeout(retryTimeoutId);
      }
      if (diagnosticTimeoutId) {
        window.clearTimeout(diagnosticTimeoutId);
      }
      markersRef.current.forEach((marker) => marker.remove());
      markersRef.current = [];
      map?.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;

    if (!map || !map.loaded()) {
      return;
    }

    markersRef.current.forEach((marker) => marker.remove());
    markersRef.current = [];
    markerByActivityRef.current.clear();

    points.forEach((point) => {
      const marker = new maplibregl.Marker({ element: createMapLibreMarkerElement(point, point.activityId === selectedActivityId), anchor: "center" })
        .setLngLat([point.longitude, point.latitude])
        .setPopup(new maplibregl.Popup({ offset: 18, className: "travelplanio-map-popup", closeButton: false }).setDOMContent(createPopupContent(point)))
        .addTo(map);
      marker.getElement().addEventListener("click", (event) => {
        event.stopPropagation();
        onSelectActivity(point.activityId);
      });
      markersRef.current.push(marker);
      markerByActivityRef.current.set(point.activityId, marker);
    });

    if (map.isStyleLoaded()) {
      addOrUpdateRouteLine(map, points);
      fitMapLibreToPoints(map, points);
    }
  }, [mapReadyVersion, onSelectActivity, points, selectedActivityId]);

  useEffect(() => {
    const map = mapRef.current;
    const selectedPoint = points.find((point) => point.activityId === selectedActivityId);
    const selectedMarker = selectedActivityId ? markerByActivityRef.current.get(selectedActivityId) : null;

    if (!map) {
      return;
    }

    if (!selectedPoint) {
      markersRef.current.forEach((marker) => marker.getPopup()?.remove());
      return;
    }

    map.flyTo({ center: [selectedPoint.longitude, selectedPoint.latitude], zoom: Math.max(map.getZoom(), 13), essential: true });
    selectedMarker?.getPopup()?.addTo(map);
  }, [points, selectedActivityId]);

  return (
    <>
      <div ref={containerRef} className="absolute inset-0 h-full w-full bg-slate-950" />
      <style>{`
        .travelplanio-map-popup .maplibregl-popup-content {
          background: rgba(2, 6, 23, 0.94);
          border: 1px solid rgba(255, 255, 255, 0.14);
          border-radius: 14px;
          box-shadow: 0 18px 50px rgba(0, 0, 0, 0.45);
          color: #ffffff;
          padding: 0;
          overflow: hidden;
          backdrop-filter: blur(14px);
        }
        .travelplanio-map-popup .maplibregl-popup-tip {
          border-top-color: rgba(2, 6, 23, 0.94);
          border-bottom-color: rgba(2, 6, 23, 0.94);
        }
        .travelplanio-popup-content {
          max-width: 220px;
          padding: 12px 14px;
        }
        .travelplanio-popup-eyebrow {
          margin: 0 0 4px;
          color: #22d3ee;
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 0.08em;
          text-transform: uppercase;
        }
        .travelplanio-popup-title {
          margin: 0;
          color: #ffffff;
          font-size: 13px;
          font-weight: 750;
          line-height: 1.35;
        }
      `}</style>
      {!isMapLoaded ? <MapLoadingOverlay copy={copy} /> : null}
      {notice ? <div className="absolute inset-x-4 top-4 z-10 rounded-lg border bg-background/90 p-3 text-xs text-muted-foreground shadow-lg">{notice}</div> : null}
    </>
  );
}

export function ItineraryMap({ points, selectedActivityId, onSelectActivity, onClearSelection, emptyLabel }: ItineraryMapProps) {
  const configuredProvider = process.env.NEXT_PUBLIC_MAP_PROVIDER?.trim().toLowerCase();
  const styleUrl = resolveMapTilerStyleUrl();
  const copy = getDictionary("en").itinerary;

  return (
    <div className="relative h-full min-h-[360px] overflow-hidden rounded-none border-0 bg-muted lg:h-full">
      {configuredProvider === "leaflet" ? (
        <LeafletItineraryMap points={points} selectedActivityId={selectedActivityId} onSelectActivity={onSelectActivity} onClearSelection={onClearSelection} fallbackLabel={copy.leafletFallback} pinsLabel={copy.pins} fallbackReason={copy.mapProviderLeaflet} />
      ) : (
        <MapLibreItineraryMap points={points} selectedActivityId={selectedActivityId} onSelectActivity={onSelectActivity} onClearSelection={onClearSelection} styleUrl={styleUrl} copy={copy} />
      )}
      {!points.length ? <div className="absolute inset-x-4 bottom-4 rounded-lg border bg-background/90 p-4 text-sm text-muted-foreground shadow-lg">{emptyLabel ?? copy.noCoordinates}</div> : null}
    </div>
  );
}

export { isValidMapPoint };
