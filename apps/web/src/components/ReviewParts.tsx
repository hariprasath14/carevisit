import type { ReactNode } from 'react';
import { useOpenVisit } from '../lib/open-visit';

/** The right side of the review page, where one problem or concern is shown. */
export const ReviewSection = ({ name, children }: { name: string; children: ReactNode }) => (
  <section
    aria-label={name}
    className="md:part-scroll md:-mr-6 md:pr-6 md:pb-7 md:pl-3 lg:-mr-9 lg:pr-9"
  >
    <div className="max-w-[680px]">{children}</div>
  </section>
);

/** One line of facts. Goes inside a `dl`. */
export const ReviewFact = ({ name, children }: { name: string; children: ReactNode }) => (
  <div className="grid grid-cols-[112px_minmax(0,1fr)] border-t border-hair py-[11px] lg:grid-cols-[150px_minmax(0,1fr)]">
    <dt className="text-soft">{name}</dt>
    <dd>{children}</dd>
  </div>
);

export function FullVisitButton({ visitId }: { visitId: string }) {
  const { open } = useOpenVisit();
  return (
    <button
      type="button"
      onClick={() => {
        open(visitId);
      }}
      className="mt-3 min-h-11 cursor-pointer font-medium underline underline-offset-4"
    >
      See the full visit
    </button>
  );
}
