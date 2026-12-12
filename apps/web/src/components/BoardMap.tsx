import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useCallback, useState } from 'react';
import { MAP_TILES, type BoardVisit, type VisitStatus } from '@carevisit/shared';
import { firstName, lookOf, statusNames } from '../lib/board';
import { ClientPicture } from './Avatar';
import { MAP_CREDIT, MapPin } from './MapPin';
import { WithStatus } from './StatusBadge';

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
      // A picture stands above its point, so it needs more room at the top.
      made.fitBounds(everyone, {
        paddingTopLeft: [50, 90],
        paddingBottomRight: [50, 30],
        maxZoom: 16,
      });
      L.tileLayer(MAP_TILES, { maxZoom: 19, attribution: MAP_CREDIT }).addTo(made);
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
              <MapPin key={visit.id} map={map} lat={client.lat} lng={client.lng} onTop={isOpen}>
                <button
                  type="button"
                  onClick={() => {
                    onOpen(visit.id);
                  }}
                  aria-pressed={isOpen}
                  aria-label={`${client.name}, ${statusNames[lookOf(visit)]}`}
                  className="group absolute flex -translate-x-1/2 -translate-y-full cursor-pointer flex-col items-center gap-1.5 font-sans"
                >
                  <WithStatus status={lookOf(visit)}>
                    <ClientPicture
                      client={client}
                      className={`size-10 rounded-xl ${rings[lookOf(visit)]}`}
                    />
                  </WithStatus>
                  <span className="rounded-full bg-white px-[9px] py-px text-[13px] font-semibold whitespace-nowrap text-ink group-aria-pressed:bg-ink group-aria-pressed:text-white">
                    {firstName(client.name)}
                  </span>
                </button>
              </MapPin>
            );
          })
        : null}
    </>
  );
}
