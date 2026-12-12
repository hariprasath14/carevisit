import { z } from 'zod';

/** Response of GET /health. */
export const healthSchema = z.object({
  status: z.enum(['ok', 'degraded']),
  database: z.enum(['ok', 'down']),
  /** PostGIS version, or null when the database cannot be reached. */
  postgis: z.string().nullable(),
});
export type Health = z.infer<typeof healthSchema>;
