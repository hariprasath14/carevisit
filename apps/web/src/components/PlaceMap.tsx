import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useCallback, useState } from 'react';
import { doorPaletteFor, MAP_TILES, type VisitCheck, type VisitDetail } from '@carevisit/shared';
import { distanceText, firstName } from '../lib/board';
import { Avatar } from './Avatar';
import { Door } from './Door';
import { MAP_CREDIT, MapPin } from './MapPin';

const brand = '#5b5bff';
const ink = '#191922';
const label =
  'absolute left-1/2 -translate-x-1/2 rounded-full bg-white px-[9px] py-px font-sans text-[13px] font-semibold whitespace-nowrap text-ink';

interface PlaceMapProps {
  visit: VisitDetail;
  check: VisitCheck;
}

/** Where the caregiver was at a check, and how far that is from the client's door. */
export default function PlaceMap({ visit, check }: PlaceMapProps) {
  const { client, caregiver } = visit;
  const did = `${firstName(caregiver.name)} checked ${check.type === 'check_in' ? 'in' : 'out'} here`;
  const distance = distanceText(check.distanceM);
  const [map, setMap] = useState<L.Map | null>(null);
  // A saved check never changes, so the map is set up once.
  const [{ home, here, fenceM, accuracyM }] = useState(() => ({
    home: L.latLng(client),
    here: L.latLng(check),
    fenceM: client.fenceRadiusM,
    accuracyM: check.accuracyM,
  }));

  const attach = useCallback(
    (box: HTMLDivElement) => {
      // The wheel scrolls the page. The buttons zoom.
      const made = L.map(box, { maxZoom: 19, scrollWheelZoom: false, zoomSnap: 0.25 });
      made.attributionControl.setPrefix(false).setPosition('bottomleft');
      made.fitBounds(home.toBounds(fenceM * 2).extend(here.toBounds(accuracyM * 2)), {
        paddingTopLeft: [70, 45],
        paddingBottomRight: [70, 45],
        maxZoom: 17,
      });
      L.tileLayer(MAP_TILES, { maxZoom: 19, attribution: MAP_CREDIT }).addTo(made);
      L.circle(home, {
        interactive: false,
        radius: fenceM,
        color: ink,
        weight: 1.5,
        opacity: 0.35,
        fillColor: '#ffffff',
        fillOpacity: 0.55,
      }).addTo(made);
      L.circle(here, {
        interactive: false,
        radius: accuracyM,
        stroke: false,
        fillColor: brand,
        fillOpacity: 0.16,
      }).addTo(made);
      L.polyline([home, here], {
        interactive: false,
        color: ink,
        weight: 2.5,
        dashArray: '2 8',
      }).addTo(made);
      setMap(made);
      return () => {
        made.remove();
      };
    },
    [home, here, fenceM, accuracyM],
  );

  const apart = !check.insideFence;
  // Each name goes on the outer side, so the distance between them stays free.
  const hereIsAbove = apart && here.lat > home.lat;
  const above = 'bottom-full mb-1.5';
  const below = 'top-full mt-1.5';

  return (
    <>
      <div
        ref={attach}
        role="group"
        aria-label={`Map: ${did}, ${distance} from ${firstName(client.name)}’s home`}
        className="isolate h-[320px] overflow-hidden rounded-3xl"
      />
      {map ? (
        <>
          <MapPin map={map} lat={home.lat} lng={home.lng}>
            {/* A door stands on its point, unless it would cover the distance. */}
            <span
              className={`absolute -translate-x-1/2 ${apart ? '-translate-y-1/2' : '-translate-y-full'}`}
            >
              <Door
                palette={doorPaletteFor(client.id)}
                open={false}
                className="h-[42px] w-8 rounded-[9px] ring-[3px] ring-white"
              />
              <span className={`${label} ${hereIsAbove ? below : above}`}>
                {firstName(client.name)}’s home
              </span>
            </span>
          </MapPin>
          {apart ? (
            <MapPin map={map} lat={(home.lat + here.lat) / 2} lng={(home.lng + here.lng) / 2}>
              <span className="absolute -translate-1/2 rounded-full bg-ink px-3 py-1 font-sans text-sm font-semibold whitespace-nowrap text-white">
                {distance}
              </span>
            </MapPin>
          ) : null}
          <MapPin map={map} lat={here.lat} lng={here.lng} onTop>
            <span className="absolute -translate-1/2 rounded-full font-sans ring-[3px] ring-brand">
              <Avatar person={caregiver} />
              <span className={`${label} ${hereIsAbove ? above : below}`}>{did}</span>
            </span>
          </MapPin>
        </>
      ) : null}
    </>
  );
}
