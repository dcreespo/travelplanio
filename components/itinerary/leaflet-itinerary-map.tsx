"use client";

import L from "leaflet";
import { useEffect } from "react";
import { MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from "react-leaflet";

import type { MapPoint } from "@/components/itinerary/map-types";

function createNumberedIcon(label: string, isSelected: boolean) {
  return L.divIcon({
    className: "",
    html: `<div style="display:flex;height:${isSelected ? "2.75rem" : "2.1rem"};min-width:${isSelected ? "2.75rem" : "2.1rem"};align-items:center;justify-content:center;border-radius:9999px;background:${isSelected ? "linear-gradient(135deg,#06b6d4,#0891b2 58%,#0f172a)" : "linear-gradient(135deg,#020617,#0f172a 62%,#155e75)"};color:white;padding:0 .5rem;font-size:${isSelected ? ".9rem" : ".78rem"};font-weight:900;box-shadow:${isSelected ? "0 0 0 7px rgba(34,211,238,.18),0 18px 42px rgba(34,211,238,.36)" : "0 14px 30px rgb(2 6 23 / .45)"};border:${isSelected ? "3px solid #a5f3fc" : "2px solid rgba(255,255,255,.9)"};">${label}</div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    popupAnchor: [0, -16],
  });
}

function FitBounds({ points }: { points: MapPoint[] }) {
  const map = useMap();

  useEffect(() => {
    window.setTimeout(() => map.invalidateSize(), 0);

    if (points.length > 1) {
      map.fitBounds(points.map((point) => [point.latitude, point.longitude]), { padding: [56, 56], maxZoom: 15 });
      return;
    }

    if (points[0]) {
      map.setView([points[0].latitude, points[0].longitude], 14);
    }
  }, [map, points]);

  return null;
}

function MapClickClear({ onClearSelection }: { onClearSelection: () => void }) {
  useMapEvents({
    click: () => onClearSelection(),
  });

  return null;
}

export function LeafletItineraryMap({
  points,
  selectedActivityId,
  onSelectActivity,
  onClearSelection,
  fallbackLabel,
  pinsLabel,
  fallbackReason,
}: {
  points: MapPoint[];
  selectedActivityId: string | null;
  onSelectActivity: (activityId: string) => void;
  onClearSelection: () => void;
  fallbackLabel: string;
  pinsLabel: string;
  fallbackReason?: string;
}) {
  return (
    <>
      <MapContainer className="absolute inset-0 z-0" center={points[0] ? [points[0].latitude, points[0].longitude] : [20, 0]} zoom={points[0] ? 13 : 2} scrollWheelZoom>
        <TileLayer attribution="(c) OpenStreetMap contributors" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        <FitBounds points={points} />
        <MapClickClear onClearSelection={onClearSelection} />
        {points.map((point) => (
          <Marker
            key={point.id}
            position={[point.latitude, point.longitude]}
            icon={createNumberedIcon(point.label, point.activityId === selectedActivityId)}
            eventHandlers={{
              click: (event) => {
                event.originalEvent.stopPropagation();
                onSelectActivity(point.activityId);
              },
            }}
          >
            <Popup>{point.title}</Popup>
          </Marker>
        ))}
      </MapContainer>
      <div className="absolute left-4 top-4 z-10 rounded-lg border bg-background/90 px-3 py-2 text-xs text-muted-foreground shadow-lg">{fallbackLabel} - {points.length} {pinsLabel}</div>
      {fallbackReason ? <div className="absolute inset-x-4 top-16 z-10 rounded-lg border bg-background/90 p-3 text-xs text-muted-foreground shadow-lg">{fallbackReason}</div> : null}
    </>
  );
}
