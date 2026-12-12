import { todayIn, type ReportFilter } from '@carevisit/shared';
import { DaysPicker } from '../components/DaysPicker';
import { PeopleFilters, usePeople } from '../components/Filters';
import { HoursReport } from '../components/HoursReport';
import { OverviewReport } from '../components/OverviewReport';
import { Page, PageHeader, PageTitle } from '../components/Page';
import { RecordsReport } from '../components/RecordsReport';
import { Segments } from '../components/Segments';
import { useAddress } from '../lib/address';
import { useDays } from '../lib/period';
import { useNow } from '../lib/use-now';

const reports = { overview: 'Overview', hours: 'Hours', records: 'Visit records' };
type Report = keyof typeof reports;

/** Looking back: how the days went, everybody's hours, and the visit records. */
export function ReportsPage({ timeZone }: { timeZone: string }) {
  const { params, change } = useAddress();
  const { clientId, caregiverId } = usePeople();
  const today = todayIn(timeZone, new Date(useNow()));
  const days = useDays(today, today);
  const wanted = params.get('report');
  const shown: Report = wanted === 'hours' || wanted === 'records' ? wanted : 'overview';
  const filter: ReportFilter = {
    ...days.period,
    ...(clientId ? { clientId } : {}),
    ...(caregiverId ? { caregiverId } : {}),
  };
  return (
    <Page title="Reports">
      <PageHeader>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <PageTitle>Reports</PageTitle>
          <DaysPicker days={days} today={today} />
        </div>
        <Segments
          label="Report"
          options={reports}
          value={shown}
          onChange={(next) => {
            change({ report: next === 'overview' ? '' : next }, { isNewStep: true });
          }}
        />
      </PageHeader>
      <div className="mt-4">
        <PeopleFilters />
      </div>
      {shown === 'overview' ? (
        <OverviewReport filter={filter} days={days} today={today} timeZone={timeZone} />
      ) : shown === 'hours' ? (
        <HoursReport filter={filter} timeZone={timeZone} />
      ) : (
        <RecordsReport filter={filter} timeZone={timeZone} />
      )}
    </Page>
  );
}
