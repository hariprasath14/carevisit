import { Link } from 'react-router';

/** Says how many visits are left out of a report, and where to settle them. */
export const HeldBack = ({ count, text }: { count: number; text: string }) =>
  count > 0 ? (
    <span>
      <span className="text-soft">
        {count} {count === 1 ? 'visit is' : 'visits are'} {text}
      </span>{' '}
      <Link to="/review" className="font-semibold underline underline-offset-4">
        Review now
      </Link>
    </span>
  ) : null;
