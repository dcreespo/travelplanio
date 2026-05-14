"use client";

import L from "leaflet";
import { useEffect } from "react";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";

import type { MapPoint } from "@/components/itinerary/map-types";

function createNumberedIcon(label: string) {
  return L.divIcon({
    className: "",
    html: `<div style="display:flex;height:2rem;min-width:2rem;align-items:center;justify-content:center;border-radius:9999px;background:#111827;color:white;padding:0 .5rem;font-size:.75rem;font-weight:700;box-shadow:0 10px 15px -3px rgb(0 0 0 / .3);border:2px solid white;">${label}</div>`,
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

export function LeafletItineraryMap({ points, fallbackLabel, pinsLabel, fallbackReason }: { points: MapPoint[]; fallbackLabel: string; pinsLabel: string; fallbackReason?: string }) {
  return (
    <>
      <MapContainer className="absolute inset-0 z-0" center={points[0] ? [points[0].latitude, points[0].longitude] : [20, 0]} zoom={points[0] ? 13 : 2} scrollWheelZoom>
        <TileLayer attribution="(c) OpenStreetMap contributors" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        <FitBounds points={points} />
        {points.map((point) => (
          <Marker key={point.id} position={[point.latitude, point.longitude]} icon={createNumberedIcon(point.label)}>
            <Popup>{point.title}</Popup>
          </Marker>
        ))}
      </MapContainer>
      <div className="absolute left-4 top-4 z-10 rounded-lg border bg-background/90 px-3 py-2 text-xs text-muted-foreground shadow-lg">{fallbackLabel} - {points.length} {pinsLabel}</div>
      {fallbackReason ? <div className="absolute inset-x-4 top-16 z-10 rounded-lg border bg-background/90 p-3 text-xs text-muted-foreground shadow-lg">{fallbackReason}</div> : null}
    </>
  );
}
