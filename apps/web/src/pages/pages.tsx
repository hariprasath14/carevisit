import { useQuery } from '@tanstack/react-query';
import { ApiError } from '@carevisit/shared';
import { api } from '../lib/api';

function Page({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <>
      <title>{`${title} · CareVisit`}</title>
      <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
      {children}
    </>
  );
}

const Empty = ({ text }: { text: string }) => <p className="mt-2 text-soft">{text}</p>;

export function TodayPage() {
  const board = useQuery({ queryKey: ['board'], queryFn: ({ signal }) => api.board(signal) });
  const offline = board.error instanceof ApiError && board.error.status === null;

  return (
    <Page title="Today">
      {board.isSuccess ? (
        <Empty
          text={`${board.data.visits.length} visits today. The live board will appear here.`}
        />
      ) : board.isError ? (
        <div role="alert" className="mt-2">
          <p>{offline ? 'CareVisit can’t be reached.' : 'Today’s visits could not be loaded.'}</p>
          <button
            type="button"
            onClick={() => void board.refetch()}
            className="min-h-11 cursor-pointer font-medium underline underline-offset-4"
          >
            Try again
          </button>
        </div>
      ) : (
        <Empty text="Loading today’s visits" />
      )}
    </Page>
  );
}

export const ReviewPage = () => (
  <Page title="Needs review">
    <Empty text="Check-in problems and concerns will appear here." />
  </Page>
);

export const VisitsPage = () => (
  <Page title="Visits">
    <Empty text="Every visit for the day will appear here." />
  </Page>
);

export const ReportsPage = () => (
  <Page title="Reports">
    <Empty text="Visit records and timesheets will appear here." />
  </Page>
);

export const NotFoundPage = () => (
  <Page title="Page not found">
    <Empty text="Use the menu to go to another page." />
  </Page>
);
