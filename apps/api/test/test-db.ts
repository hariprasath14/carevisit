import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** The test database's address. Tests empty it, so any other database is refused. */
export function testDatabaseUrl(): string {
  const file = fileURLToPath(new URL('../../../.env', import.meta.url));
  if (existsSync(file)) process.loadEnvFile(file);

  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error('TEST_DATABASE_URL is missing. Copy it from .env.example.');
  if (!new URL(url).pathname.endsWith('_test')) {
    throw new Error('TEST_DATABASE_URL must point to a database whose name ends in _test.');
  }
  return url;
}
