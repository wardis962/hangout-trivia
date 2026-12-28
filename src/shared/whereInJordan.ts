// Maps and scoring of Where in Jordan?, shared by client (map, pins) and server (verdicts).

export const WHERE_IN_JORDAN = "where-in-jordan";

export type MapId = "jordan" | "amman";
export interface Pin {
  lat: number;
  lon: number;
}

interface MapSpec {
  /** What you see at the start of a round: west, south, east, north. */
  view: readonly [number, number, number, number];
  /** How far you can move the map, and where a pin is accepted. Roomy, so every screen shape can show the whole view. */
  limits: readonly [number, number, number, number];
  /** Closer than this is a perfect guess. */
  perfectKm: number;
  /** Points drop to about a third every time you are this much further off. */
  fadeKm: number;
}

export const MAPS: Record<MapId, MapSpec> = {
  jordan: { view: [34.85, 29.15, 39.35, 33.4], limits: [29, 26.5, 45.2, 36], perfectKm: 5, fadeKm: 60 },
  amman: { view: [35.79, 31.875, 36.02, 32.055], limits: [35.35, 31.6, 36.46, 32.33], perfectKm: 0.3, fadeKm: 3 },
};

export const MAX_POINTS = 100;

export function isOnMap(map: MapId, { lat, lon }: Pin): boolean {
  const [west, south, east, north] = MAPS[map].limits;
  return lon >= west && lon <= east && lat >= south && lat <= north;
}

/** Great-circle distance. */
export function kmBetween(a: Pin, b: Pin): number {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lon - a.lon) * rad) / 2) ** 2;
  return 12_742 * Math.asin(Math.sqrt(h));
}

export function pointsFor(map: MapId, km: number): number {
  const { perfectKm, fadeKm } = MAPS[map];
  return Math.round(MAX_POINTS * Math.exp(-Math.max(0, km - perfectKm) / fadeKm));
}
