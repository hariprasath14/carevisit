import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { MAP_TILES, type BoardVisit, type LatLng, type VisitStatus } from '@carevisit/shared';
import { firstName, lookOf, statusNames } from '../lib/board';
import { ClientDoor } from './ClientDoor';

const credit =
  '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>';

const rings: Record<VisitStatus, string> = {
  done: 'ring-[3px] ring-white',
  scheduled: 'ring-[3px] ring-white',
  in_progress: 'ring-4 ring-brand',
  exception: 'ring-4 ring-[#f0a52e]',
  late: 'ring-4 ring-[#e2533c]',
  missed: 'ring-4 ring-[#e2533c]',
};

interface BoardMapProps {
  visits: BoardVisit[];
  openId: string | null;
  onOpen: (id: string) => void;
}

/** The day's visits on a map. It starts with every client in view. */
export default function BoardMap({ visits, openId, onOpen }: BoardMapProps) {
  const [map, setMap] = useState<L.Map | null>(null);
  const [everyone] = useState(() => L.latLngBounds(visits.map(({ client }) => client)));
  const attach = useCallback(
    (box: HTMLDivElement) => {
      const made = L.map(box, { maxZoom: 19 });
      made.attributionControl.setPrefix(false).setPosition('bottomleft');
      // A door stands above its point, so it needs more room at the top.
      made.fitBounds(everyone, {
        paddingTopLeft: [50, 90],
        paddingBottomRight: [50, 30],
        maxZoom: 16,
      });
      L.tileLayer(MAP_TILES, { maxZoom: 19, attribution: credit }).addTo(made);
      setMap(made);
      return () => {
        made.remove();
      };
    },
    [everyone],
  );

  return (
    <>
      <div
        ref={attach}
        role="group"
        aria-label="Map of the visits"
        className="isolate h-[max(440px,calc(100dvh-260px))] overflow-hidden rounded-[26px]"
      />
      {map
        ? visits.map((visit) => {
            const { client } = visit;
            const isOpen = visit.id === openId;
            return (
              <Pin key={visit.id} map={map} lat={client.lat} lng={client.lng} onTop={isOpen}>
                <button
                  type="button"
                  onClick={() => {
                    onOpen(visit.id);
                  }}
                  aria-pressed={isOpen}
                  aria-label={`${client.name}, ${statusNames[lookOf(visit)]}`}
                  className="group absolute flex -translate-x-1/2 -translate-y-full cursor-pointer flex-col items-center gap-1.5 font-sans"
                >
                  <ClientDoor
                    visit={visit}
                    className={`h-[42px] w-8 rounded-[9px] ${rings[lookOf(visit)]}`}
                  />
                  <span className="rounded-full bg-white px-[9px] py-px text-[13px] font-semibold whitespace-nowrap text-ink group-aria-pressed:bg-ink group-aria-pressed:text-white">
                    {firstName(client.name)}
                  </span>
                </button>
              </Pin>
            );
          })
        : null}
    </>
  );
}

interface PinProps extends LatLng {
  map: L.Map;
  onTop: boolean;
  children: ReactNode;
}

/** Puts ordinary React content at a place on the map. */
function Pin({ map, lat, lng, onTop, children }: PinProps) {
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
