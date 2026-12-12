import pg from 'pg';
import type { Health } from '@carevisit/shared';

export function createPool(databaseUrl: string): pg.Pool {
  return new pg.Pool({ connectionString: databaseUrl, connectionTimeoutMillis: 3000 });
}

/** Checks that the database answers and that PostGIS is installed. */
export async function checkHealth(pool: pg.Pool): Promise<Health> {
  const result = await pool.query<{ version: string }>('SELECT PostGIS_Lib_Version() AS version');
  return { status: 'ok', database: 'ok', postgis: result.rows[0]?.version ?? null };
}
