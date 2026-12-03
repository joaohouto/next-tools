"use client";

import "leaflet/dist/leaflet.css";

import L from "leaflet";
import { useTheme } from "next-themes";
import { MapContainer, Marker, TileLayer } from "react-leaflet";
import { cn } from "@/lib/utils";

const markerIcon = L.divIcon({
  className: "forensic-gps-marker",
  html: `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="hsl(var(--destructive))" stroke="hsl(var(--background))" stroke-width="1.5"><path d="M12 22s8-7.58 8-13a8 8 0 1 0-16 0c0 5.42 8 13 8 13Z"/><circle cx="12" cy="9" r="2.5" fill="hsl(var(--background))" stroke="none"/></svg>`,
  iconSize: [32, 32],
  iconAnchor: [16, 32],
});

export default function LocationMap({ lat, lon }: { lat: number; lon: number }) {
  const { resolvedTheme } = useTheme();

  return (
    <div
      className={cn(
        "h-[300px] w-full overflow-hidden rounded-lg border",
        resolvedTheme === "dark" && "coordenadas-map-dark",
      )}
    >
      <MapContainer
        key={`${lat},${lon}`}
        center={[lat, lon]}
        zoom={15}
        className="h-full w-full"
        scrollWheelZoom={false}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Marker position={[lat, lon]} icon={markerIcon} />
      </MapContainer>
    </div>
  );
}
