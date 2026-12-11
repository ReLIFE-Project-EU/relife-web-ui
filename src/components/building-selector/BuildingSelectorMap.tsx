import { useEffect, useMemo } from "react";
import {
  MapContainer,
  Marker,
  TileLayer,
  useMap,
  useMapEvents,
} from "react-leaflet";
import L from "leaflet";
import { Box } from "@mantine/core";

import "leaflet/dist/leaflet.css";
import iconUrl from "leaflet/dist/images/marker-icon.png";
import iconRetinaUrl from "leaflet/dist/images/marker-icon-2x.png";
import shadowUrl from "leaflet/dist/images/marker-shadow.png";

const pinIcon = new L.Icon({
  iconUrl,
  iconRetinaUrl,
  shadowUrl,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

/** Wide enough to show most of a country around the pin. */
const COUNTRY_ZOOM = 6;
const COMPACT_COUNTRY_ZOOM = 5;

const MAP_HEIGHT = 360;
const COMPACT_MAP_HEIGHT = 240;

function MapClickHandler({
  onMapClick,
}: {
  onMapClick: (lat: number, lng: number) => void;
}) {
  useMapEvents({
    click: (event) => {
      onMapClick(event.latlng.lat, event.latlng.lng);
    },
  });
  return null;
}

function MapViewFollower({
  lat,
  lng,
  zoom,
}: {
  lat: number;
  lng: number;
  zoom: number;
}) {
  const map = useMap();

  useEffect(() => {
    map.setView([lat, lng], zoom);
  }, [lat, lng, zoom, map]);

  return null;
}

export interface BuildingSelectorMapProps {
  lat: number;
  lng: number;
  /** Keep the view on the pin; off once the user has placed it themselves. */
  followPin: boolean;
  compact?: boolean;
  onLocationChange: (lat: number, lng: number) => void;
}

export function BuildingSelectorMap({
  lat,
  lng,
  followPin,
  compact = false,
  onLocationChange,
}: BuildingSelectorMapProps) {
  const zoom = compact ? COMPACT_COUNTRY_ZOOM : COUNTRY_ZOOM;
  const markerHandlers = useMemo(
    () => ({
      dragend: (event: L.DragEndEvent) => {
        const position = (event.target as L.Marker).getLatLng();
        onLocationChange(position.lat, position.lng);
      },
    }),
    [onLocationChange],
  );

  return (
    <Box
      h={compact ? COMPACT_MAP_HEIGHT : MAP_HEIGHT}
      style={{
        border: "1px solid var(--mantine-color-gray-3)",
        borderRadius: "var(--mantine-radius-md)",
        overflow: "hidden",
        position: "relative",
        zIndex: 0,
        isolation: "isolate",
      }}
    >
      <MapContainer
        center={[lat, lng]}
        zoom={zoom}
        style={{ height: "100%", width: "100%" }}
        zoomControl={!compact}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <MapClickHandler onMapClick={onLocationChange} />
        {followPin && <MapViewFollower lat={lat} lng={lng} zoom={zoom} />}
        <Marker
          position={[lat, lng]}
          icon={pinIcon}
          draggable
          eventHandlers={markerHandlers}
        />
      </MapContainer>
    </Box>
  );
}
