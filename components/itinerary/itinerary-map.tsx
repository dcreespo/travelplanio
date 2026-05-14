"use client";

import maplibregl from "maplibre-gl";
import type { GeoJSONSource } from "maplibre-gl";
import dynamic from "next/dynamic";
import { useTheme } from "next-themes";
import { useEffect, useMemo, useRef, useState } from "react";

import type { MapPoint } from "@/components/itinerary/map-types";
import type { ItineraryViewModel } from "@/components/itinerary/types";
import { resolveMapTilerStyleUrl } from "@/lib/maps/maptiler-styles";

type ItineraryMapProps = {
  itinerary: ItineraryViewModel;
};

const routeSourceId = "travelplanio-route";
const routeCasingLayerId = "travelplanio-route-casing";
const routeLayerId = "travelplanio-route";
const defaultMapCenter: [number, number] = [0, 20];
const defaultMapZoom = 1.5;
const zeroSizeNotice = "Map container has zero size. Check the active layout or hidden parent container.";

const LeafletItineraryMap = dynamic(() => import("@/components/itinerary/leaflet-itinerary-map").then((module) => module.LeafletItineraryMap), {
  ssr: false,
  loading: () => <div className="absolute inset-0 grid place-items-center text-sm text-muted-foreground">Loading map fallback...</div>,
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
        "line-color": "#ffffff",
        "line-opacity": 0.9,
        "line-width": 7,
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
        "line-color": "#0284c7",
        "line-opacity": 0.95,
        "line-width": 3.5,
      },
    });
  }

  return true;
}

function createMapLibreMarkerElement(point: MapPoint) {
  const element = document.createElement("button");
  element.type = "button";
  element.textContent = point.label;
  element.title = point.title;
  element.style.display = "flex";
  element.style.minWidth = "2.25rem";
  element.style.height = "2.25rem";
  element.style.alignItems = "center";
  element.style.justifyContent = "center";
  element.style.borderRadius = "9999px";
  element.style.border = "2px solid white";
  element.style.background = "linear-gradient(135deg, #0f172a, #0369a1)";
  element.style.color = "white";
  element.style.fontSize = "0.75rem";
  element.style.fontWeight = "800";
  element.style.boxShadow = "0 18px 35px rgb(2 6 23 / 0.35)";
  element.style.padding = "0 0.5rem";
  element.style.cursor = "pointer";
  return element;
}

function hasWebGLSupport() {
  const canvas = document.createElement("canvas");
  return Boolean(canvas.getContext("webgl2") ?? canvas.getContext("webgl") ?? canvas.getContext("experimental-webgl"));
}

function MapLoadingOverlay() {
  return (
    <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden bg-background">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(14,165,233,0.22),transparent_18rem),radial-gradient(circle_at_80%_30%,rgba(99,102,241,0.18),transparent_20rem),linear-gradient(135deg,rgba(15,23,42,0.08),transparent)] dark:bg-[radial-gradient(circle_at_20%_20%,rgba(14,165,233,0.16),transparent_18rem),radial-gradient(circle_at_80%_30%,rgba(99,102,241,0.14),transparent_20rem),linear-gradient(135deg,rgba(15,23,42,0.92),rgba(2,6,23,0.98))]" />
      <div className="absolute inset-0 opacity-35 [background-image:linear-gradient(rgba(148,163,184,0.24)_1px,transparent_1px),linear-gradient(90deg,rgba(148,163,184,0.24)_1px,transparent_1px)] [background-size:72px_72px] dark:opacity-20" />
      <div className="absolute left-[12%] top-[18%] h-28 w-44 rounded-full border border-foreground/10 bg-card/40 blur-[1px]" />
      <div className="absolute right-[10%] top-[38%] h-36 w-52 rounded-full border border-foreground/10 bg-card/35 blur-[1px]" />
      <div className="absolute bottom-[18%] left-[28%] h-24 w-56 rounded-full border border-foreground/10 bg-card/30 blur-[1px]" />
      <div className="absolute left-[18%] top-[32%] h-2 w-[58%] rotate-[-8deg] rounded-full bg-primary/20 shadow-[0_0_40px_rgba(14,165,233,0.24)]" />
      <div className="absolute left-[26%] top-[48%] h-2 w-[44%] rotate-[16deg] rounded-full bg-primary/15" />
      <div className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-4 rounded-2xl border bg-background/82 px-6 py-5 text-center shadow-2xl backdrop-blur-md">
        <div className="relative size-12 rounded-full border border-primary/25 bg-primary/10">
          <div className="absolute inset-2 animate-ping rounded-full bg-primary/20" />
          <div className="absolute inset-3 rounded-full bg-primary shadow-[0_0_28px_rgba(14,165,233,0.55)]" />
        </div>
        <div>
          <p className="text-sm font-medium">Preparing your map</p>
          <p className="mt-1 text-xs text-muted-foreground">Loading places, route, and map details...</p>
        </div>
      </div>
    </div>
  );
}

function MapLibreItineraryMap({ points, styleUrl }: { points: MapPoint[]; styleUrl: string | null }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const pointsRef = useRef(points);
  const styleUrlRef = useRef(styleUrl);
  const [notice, setNotice] = useState<string | null>(null);
  const [mapReadyVersion, setMapReadyVersion] = useState(0);
  const [isMapLoaded, setIsMapLoaded] = useState(false);

  useEffect(() => {
    pointsRef.current = points;
  }, [points]);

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
        setNotice((currentNotice) => (currentNotice === zeroSizeNotice ? null : currentNotice));
      }
    };

    const scheduleResize = () => {
      resizeFrameId = requestAnimationFrame(() => resizeMap());
      resizeTimeoutId = window.setTimeout(() => resizeMap(), 100);
    };

    const markMapReady = () => {
      setNotice((currentNotice) => (currentNotice === zeroSizeNotice ? null : currentNotice));
      setIsMapLoaded(true);
      setMapReadyVersion((version) => version + 1);
      scheduleResize();
    };

    const createMap = () => {
      if (cancelled || mapRef.current || !hasUsableSize(container)) {
        return false;
      }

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

    points.forEach((point) => {
      const marker = new maplibregl.Marker({ element: createMapLibreMarkerElement(point), anchor: "center" })
        .setLngLat([point.longitude, point.latitude])
        .setPopup(new maplibregl.Popup({ offset: 18 }).setText(point.popupTitle))
        .addTo(map);
      markersRef.current.push(marker);
    });

    if (map.isStyleLoaded()) {
      addOrUpdateRouteLine(map, points);
      fitMapLibreToPoints(map, points);
    }
  }, [mapReadyVersion, points]);

  return (
    <>
      <div ref={containerRef} className="absolute inset-0 h-full w-full bg-slate-950" />
      {!isMapLoaded ? <MapLoadingOverlay /> : null}
      {notice ? <div className="absolute inset-x-4 top-4 z-10 rounded-xl border bg-background/90 p-3 text-xs text-muted-foreground shadow-lg">{notice}</div> : null}
    </>
  );
}

export function ItineraryMap({ itinerary }: ItineraryMapProps) {
  const configuredProvider = process.env.NEXT_PUBLIC_MAP_PROVIDER?.trim().toLowerCase();
  const { resolvedTheme } = useTheme();
  const mapTheme = resolvedTheme === "light" ? "light" : "dark";
  const styleUrl = resolveMapTilerStyleUrl(mapTheme);
  const points = useMemo(
    () => {
      const mappableActivities = [...itinerary.days]
        .sort((a, b) => a.sort_order - b.sort_order || a.day_number - b.day_number)
        .flatMap((day) =>
          [...day.activities]
            .sort((a, b) => a.sort_order - b.sort_order)
            .filter((activity) => isValidMapPoint(activity.latitude, activity.longitude))
            .map((activity, stopIndex) => ({ activity, day, stopIndex })),
        );

      return mappableActivities.map(({ activity, day, stopIndex }, index) => ({
        id: activity.id,
        label: String(index + 1),
        title: activity.title,
        popupTitle: `Day ${day.day_number} · Stop ${stopIndex + 1}\n${activity.title}`,
        longitude: activity.longitude as number,
        latitude: activity.latitude as number,
      }));
    },
    [itinerary.days],
  );

  return (
    <div className="relative h-[520px] min-h-[520px] overflow-hidden rounded-2xl border bg-muted lg:sticky lg:top-6 lg:h-[calc(100vh-3rem)]">
      {configuredProvider === "leaflet" ? <LeafletItineraryMap points={points} fallbackReason="Map provider is configured as Leaflet." /> : <MapLibreItineraryMap points={points} styleUrl={styleUrl} />}
      {!points.length ? <div className="absolute inset-x-4 bottom-4 rounded-xl border bg-background/90 p-4 text-sm text-muted-foreground shadow-lg">No coordinates are available yet. Places still render in the itinerary list.</div> : null}
    </div>
  );
}
