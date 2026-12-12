import { useQuery } from '@tanstack/react-query';
import { getHealth } from '../lib/api';

/** Shows whether the dashboard can reach the API and database. Removed once real visits load. */
export function SetupStatus() {
  const health = useQuery({
    queryKey: ['health'],
    queryFn: ({ signal }) => getHealth(signal),
    refetchInterval: 5000,
    retry: false,
  });

  const rows = [
    { name: 'API', ok: health.isSuccess, help: 'Run pnpm dev:api' },
    { name: 'Database', ok: health.data?.database === 'ok', help: 'Run pnpm db:up' },
    { name: 'Maps support (PostGIS)', ok: Boolean(health.data?.postgis), help: 'Run pnpm db:up' },
  ];

  return (
    <dl className="mt-7 max-w-xl" aria-busy={health.isPending}>
      {rows.map(({ name, ok, help }) => (
        <div key={name} className="flex justify-between gap-6 border-t border-hair py-3">
          <dt>{name}</dt>
          <dd className={ok ? 'font-semibold' : 'text-soft'}>
            {health.isPending ? 'Checking' : ok ? 'Connected' : help}
          </dd>
        </div>
      ))}
    </dl>
  );
}
