import type { UseQueryResult } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { LoadProblem } from './LoadProblem';

/** A page that keeps its title, days and filters in view. Only its `PageContent` scrolls. */
export const Page = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="flex h-full flex-col">
    <title>{`${title} · CareVisit`}</title>
    {children}
  </div>
);

/** The line at the top of a page: the title and days on the left, choices on the right. */
export const PageHeader = ({ children }: { children: ReactNode }) => (
  <header className="flex flex-wrap items-center justify-between gap-x-7 gap-y-3.5">
    {children}
  </header>
);

export const PageTitle = ({ children }: { children: ReactNode }) => (
  <h1 className="mr-1 text-3xl font-semibold tracking-tight">{children}</h1>
);

interface PageContentProps {
  /** Pale while something else is loading. */
  isOld: boolean;
  className?: string;
  children: ReactNode;
}

/** The rest of a `Page`. In a very low window it keeps some height, and then the page scrolls. */
export const PageContent = ({ isOld, className = '', children }: PageContentProps) => (
  <div
    className={`part-scroll -mx-6 -mb-7 min-h-[320px] flex-1 px-6 pb-7 lg:-mx-9 lg:px-9 ${
      isOld ? 'opacity-50' : ''
    } ${className}`}
  >
    {children}
  </div>
);

interface LoadedProps<T> {
  query: UseQueryResult<T>;
  /** What is being loaded, such as "visits". */
  what: string;
  children: (data: T, isOld: boolean) => ReactNode;
}

/** Shows what was loaded, or why it is not there yet. */
export const Loaded = <T,>({ query, what, children }: LoadedProps<T>) =>
  query.data === undefined ? (
    <div className="py-8 text-soft">
      {query.isError ? (
        <LoadProblem
          error={query.error}
          text={`The ${what} could not be loaded.`}
          onRetry={() => void query.refetch()}
        />
      ) : (
        <p>Loading the {what}</p>
      )}
    </div>
  ) : (
    children(query.data, query.isPlaceholderData)
  );

export const Nothing = ({ children }: { children: ReactNode }) => (
  <p className="py-8 text-soft">{children}</p>
);
