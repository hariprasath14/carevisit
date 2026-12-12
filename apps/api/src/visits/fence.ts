import type { DbClient } from '../db';

export interface Position {
  lat: number;
  lng: number;
}

export interface FenceResult {
  distanceM: number;
  insideFence: boolean;
}

/** Measures how far a position is from a client's home. PostGIS takes longitude first. */
export async function measureFence(
  db: DbClient,
  agencyId: string,
  clientId: string,
  position: Position,
): Promise<FenceResult> {
  const rows = await db.$queryRaw<FenceResult[]>`
    SELECT ST_Distance(home, here) AS "distanceM",
           ST_DWithin(home, here, fence_radius_m) AS "insideFence"
    FROM (
      SELECT fence_radius_m,
             ST_MakePoint(lng, lat)::geography AS home,
             ST_MakePoint(${position.lng}::float8, ${position.lat}::float8)::geography AS here
      FROM clients
      WHERE id = ${clientId}::uuid AND agency_id = ${agencyId}::uuid
    ) AS points`;
  const result = rows[0];
  if (!result) throw new Error('Client not found');
  return result;
}
