import { SetupStatus } from '../components/SetupStatus';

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

export const TodayPage = () => (
  <Page title="Today">
    <Empty text="Visits will appear here. First, check that everything is connected." />
    <SetupStatus />
  </Page>
);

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
