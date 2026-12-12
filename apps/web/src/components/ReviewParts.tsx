import type { ReactNode } from 'react';
import type { VisitDetail } from '@carevisit/shared';
import { useOpenVisit } from '../lib/open-visit';
import { Avatar } from './Avatar';

/** The right side of the review page, where one problem or concern is shown. */
export const ReviewSection = ({ name, children }: { name: string; children: ReactNode }) => (
  <section
    aria-label={name}
    className="md:part-scroll md:-mr-6 md:pr-6 md:pb-7 md:pl-3 lg:-mr-9 lg:pr-9"
  >
    <div className="max-w-[680px]">{children}</div>
  </section>
);

/** Who was at the visit, and how to reach them. */
export const ReviewCaregiver = ({ caregiver }: Pick<VisitDetail, 'caregiver'>) => (
  <div className="mt-4 flex items-center gap-3">
    <Avatar person={caregiver} className="size-11" />
    <p className="leading-snug">
      <b className="block font-semibold">{caregiver.name}</b>
      <span className="text-soft">Caregiver, {caregiver.phone}</span>
    </p>
  </div>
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
