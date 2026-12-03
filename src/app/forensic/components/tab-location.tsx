"use client";

import dynamic from "next/dynamic";
import { MapPin, Copy, ArrowSquareOut as ExternalLink } from "@phosphor-icons/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Spinner } from "@/components/spinner";
import type { ForensicResult } from "../forensic-types";
import { Row, SectionTitle } from "./ui-primitives";

const LocationMap = dynamic(() => import("./location-map"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[300px] w-full items-center justify-center rounded-lg border bg-muted/20">
      <Spinner className="size-5" />
    </div>
  ),
});

export function TabLocation({ result }: { result: ForensicResult }) {
  const gps = result.exif?.gps ?? result.mediaMeta?.gps;
  const source = result.exif?.gps ? "EXIF" : result.mediaMeta?.gps ? "Vídeo (ISO 6709)" : null;

  if (!gps) {
    return (
      <p className="text-muted-foreground text-sm py-4 text-center">
        Nenhuma informação de localização GPS encontrada.
      </p>
    );
  }

  const lat = gps.latitude.toFixed(6);
  const lon = gps.longitude.toFixed(6);
  const gmaps = `https://maps.google.com/?q=${lat},${lon}`;
  const osm = `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}&zoom=15`;

  return (
    <div className="space-y-4">
      <LocationMap lat={gps.latitude} lon={gps.longitude} />

      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <SectionTitle icon={<MapPin size={14} />}>Coordenadas GPS</SectionTitle>
          {source && <Badge variant="outline" className="text-[10px] mt-2">{source}</Badge>}
        </div>
        <Row label="Latitude" value={`${lat}°`} />
        <Row label="Longitude" value={`${lon}°`} />
        {gps.altitude !== undefined && <Row label="Altitude" value={`${gps.altitude.toFixed(1)}m`} />}
        <div className="flex gap-2 mt-4 flex-wrap">
          <Button size="sm" variant="outline" onClick={() => window.open(gmaps, "_blank")}>
            <ExternalLink size={13} className="mr-1.5" />Google Maps
          </Button>
          <Button size="sm" variant="outline" onClick={() => window.open(osm, "_blank")}>
            <ExternalLink size={13} className="mr-1.5" />OpenStreetMap
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              navigator.clipboard.writeText(`${lat},${lon}`);
              toast.success("Coordenadas copiadas!");
            }}
          >
            <Copy size={13} className="mr-1.5" />Copiar coordenadas
          </Button>
        </div>
      </div>
    </div>
  );
}
