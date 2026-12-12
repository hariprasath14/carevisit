import type { ReactNode } from 'react';
import type { VisitStatus } from '@carevisit/shared';

const badges: Record<VisitStatus, { colour: string; mark: string }> = {
  done: { colour: 'bg-soft', mark: 'M4.6 8.4l2.3 2.3 4.6-5' },
  // A round line end makes a dot.
  in_progress: { colour: 'bg-brand [&_path]:stroke-[5]', mark: 'M8 8h.01' },
  exception: { colour: 'bg-[#b97400]', mark: 'M8 4.2v4.4M8 11.6h.01' },
  late: { colour: 'bg-[#d2452d]', mark: 'M8 4.2V8l2.5 1.7' },
  missed: { colour: 'bg-alert', mark: 'M5.4 5.4l5.2 5.2M10.6 5.4l-5.2 5.2' },
  scheduled: { colour: 'border-2 border-[#b4b4be] bg-white', mark: '' },
};

interface StatusBadgeProps {
  status: VisitStatus;
  className?: string;
}

/** The round mark for a status. Each has its own shape, not only a colour. Show the word too. */
export function StatusBadge({ status, className = '' }: StatusBadgeProps) {
  const { colour, mark } = badges[status];
  return (
    <span
      aria-hidden="true"
      className={`block size-4 flex-none rounded-full ${colour} ${className}`}
    >
      {mark ? (
        <svg
          viewBox="0 0 16 16"
          fill="none"
          stroke="#fff"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d={mark} />
        </svg>
      ) : null}
    </span>
  );
}

interface WithStatusProps {
  status: VisitStatus;
  /** The size of the badge. */
  className?: string;
  children: ReactNode;
}

/** A person's picture with the visit's status on its corner. A visit to come has no badge. */
export const WithStatus = ({ status, className = '', children }: WithStatusProps) => (
  <span className="relative block flex-none">
    {children}
    {status === 'scheduled' ? null : (
      <StatusBadge
        status={status}
        className={`absolute -right-[5px] -bottom-[5px] ring-2 ring-white ${className}`}
      />
    )}
  </span>
);
