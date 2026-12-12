import L from 'leaflet';
import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { LatLng } from '@carevisit/shared';

/** Must stay visible on every map. */
export const MAP_CREDIT =
  '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>';

interface MapPinProps extends LatLng {
  map: L.Map;
  onTop?: boolean;
  children: ReactNode;
}

/** Puts ordinary React content at a place on the map. */
export function MapPin({ map, lat, lng, onTop = false, children }: MapPinProps) {
  const [content] = useState(() => document.createElement('div'));
  const [marker] = useState(() =>
    // The button inside takes the clicks and the keyboard, not the marker.
    L.marker([lat, lng], {
      icon: L.divIcon({ html: content, className: 'map-pin', iconSize: [0, 0] }),
      interactive: false,
      keyboard: false,
    }),
  );
  useEffect(() => {
    L.DomEvent.disableClickPropagation(content);
    marker.addTo(map);
    return () => {
      marker.remove();
    };
  }, [map, marker, content]);
  useEffect(() => {
    marker.setLatLng([lat, lng]);
  }, [marker, lat, lng]);
  useEffect(() => {
    marker.setZIndexOffset(onTop ? 10_000 : 0);
  }, [marker, onTop]);
  return createPortal(children, content);
}
