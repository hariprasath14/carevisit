import { PrismaPg } from '@prisma/adapter-pg';
import type { Health } from '@carevisit/shared';
import { PrismaClient, type Prisma } from './generated/prisma/client';

export type Db = PrismaClient;
/** The database, or a transaction on it. */
export type DbClient = PrismaClient | Prisma.TransactionClient;

export function createDb(databaseUrl: string): Db {
  const adapter = new PrismaPg({ connectionString: databaseUrl, connectionTimeoutMillis: 3000 });
  return new PrismaClient({ adapter });
}

/** Checks that the database answers and that PostGIS is installed. */
export async function checkHealth(db: Db): Promise<Health> {
  const rows = await db.$queryRaw<{ version: string }[]>`SELECT PostGIS_Lib_Version() AS version`;
  return { status: 'ok', database: 'ok', postgis: rows[0]?.version ?? null };
}
