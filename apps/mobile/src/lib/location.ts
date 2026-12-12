import * as Location from 'expo-location';
import type { CheckInput } from '@carevisit/shared';

/**
 * How exact a reading must be, and for how long. Waiting longer rarely helps indoors,
 * so after a few seconds a less exact one will do. The server marks weak ones.
 */
const GOOD_METRES = 30;
const GOOD_ENOUGH_LATER = [
  { fromMs: 3_000, metres: 50 },
  { fromMs: 5_000, metres: 100 },
  { fromMs: 8_000, metres: Infinity },
];
const GIVE_UP_MS = 15_000;
const TOO_OLD_MS = 30_000;

export type LocationProblem = 'denied' | 'off' | 'not_found';

export class LocationError extends Error {
  readonly problem: LocationProblem;

  constructor(problem: LocationProblem) {
    super(`Location: ${problem}`);
    this.name = 'LocationError';
    this.problem = problem;
  }
}

/** Reads where the phone is, once. The app never follows the caregiver around. */
export async function readPosition(): Promise<CheckInput> {
  const { granted } = await Location.requestForegroundPermissionsAsync();
  if (!granted) throw new LocationError('denied');
  if (!(await Location.hasServicesEnabledAsync())) throw new LocationError('off');

  const reading = await bestReading();
  if (!reading) throw new LocationError('not_found');
  const { coords, accuracyM } = reading;
  return {
    lat: coords.latitude,
    lng: coords.longitude,
    accuracyM,
    deviceTime: new Date().toISOString(),
  };
}

interface Reading {
  coords: Location.LocationObjectCoords;
  accuracyM: number;
}

/**
 * Asks for GPS and for a quicker, rougher position from Wi-Fi and phone masts at the same time,
 * and takes the most exact one as soon as it is good enough. Null when there was none.
 */
async function bestReading(): Promise<Reading | null> {
  let goodEnough = GOOD_METRES;
  let best: Reading | null = null;
  let stopLooking: () => void = () => undefined;
  const enough = new Promise<void>((resolve) => {
    stopLooking = resolve;
  });

  const stopIfGoodEnough = () => {
    if (best && best.accuracyM <= goodEnough) stopLooking();
  };
  const add = (position: Location.LocationObject) => {
    const reading = usable(position);
    if (reading && (!best || reading.accuracyM < best.accuracyM)) best = reading;
    stopIfGoodEnough();
  };
  let stillTrying = 2;
  const failed = () => {
    stillTrying -= 1;
    if (stillTrying === 0) stopLooking();
  };

  const timers = [
    ...GOOD_ENOUGH_LATER.map(({ fromMs, metres }) =>
      setTimeout(() => {
        goodEnough = metres;
        stopIfGoodEnough();
      }, fromMs),
    ),
    setTimeout(stopLooking, GIVE_UP_MS),
  ];
  const watching = Location.watchPositionAsync(
    { accuracy: Location.Accuracy.Highest, timeInterval: 1000, distanceInterval: 0 },
    add,
  );
  watching.catch(failed);
  Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }).then(add, failed);

  await enough;
  timers.forEach(clearTimeout);
  // The watch may still be starting, so it is stopped as soon as it can be.
  watching.then(
    (watch) => {
      watch.remove();
    },
    () => undefined,
  );
  return best;
}

/** A reading without an accuracy cannot be judged, and an old one may be another place. */
function usable({ coords, timestamp }: Location.LocationObject): Reading | null {
  if (coords.accuracy === null || Date.now() - timestamp > TOO_OLD_MS) return null;
  return { coords, accuracyM: coords.accuracy };
}
