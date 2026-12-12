import { useSearchParams } from 'react-router';
import { todayIn } from '@carevisit/shared';
import { Segments } from '../components/Segments';
import { Timesheets } from '../components/Timesheets';
import { VisitRecords } from '../components/VisitRecords';
import { useNow } from '../lib/use-now';

const reports = { records: 'Visit records', timesheets: 'Timesheets' };

/** What the office sends to others: visit records and everybody's hours. */
export function ReportsPage({ timeZone }: { timeZone: string }) {
  const [params, setParams] = useSearchParams();
  const today = todayIn(timeZone, new Date(useNow()));
  const shown = params.get('report') === 'timesheets' ? 'timesheets' : 'records';
  return (
    <>
      <title>Reports · CareVisit</title>
      <header className="flex flex-wrap items-center justify-between gap-x-7 gap-y-3.5">
        <h1 className="text-3xl font-semibold tracking-tight">Reports</h1>
        <Segments
          label="Report"
          options={reports}
          value={shown}
          onChange={(next) => {
            setParams((old) => {
              old.delete('visit');
              if (next === 'timesheets') old.set('report', next);
              else old.delete('report');
              return old;
            });
          }}
        />
      </header>
      {shown === 'records' ? (
        <VisitRecords today={today} timeZone={timeZone} />
      ) : (
        <Timesheets today={today} />
      )}
    </>
  );
}
