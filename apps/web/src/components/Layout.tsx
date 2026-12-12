import type { CurrentUser } from '@carevisit/shared';
import { NavLink, Outlet, useLocation } from 'react-router';
import { keepChoices } from '../lib/address';
import { toReviewCount } from '../lib/review';
import { useReviewQueue } from '../lib/review-queue';
import { signOut } from '../lib/session';
import { Icon, type IconName } from './Icon';
import { Logo } from './Logo';
import { Message } from './Message';
import { PersonPanel } from './PersonPanel';
import { VisitPanel } from './VisitPanel';

const links: { to: string; label: string; icon: IconName }[] = [
  { to: '/', label: 'Today', icon: 'today' },
  { to: '/review', label: 'Needs review', icon: 'review' },
  { to: '/visits', label: 'Visits', icon: 'visits' },
  { to: '/reports', label: 'Reports', icon: 'reports' },
];

export function Layout({ user }: { user: CurrentUser }) {
  const queue = useReviewQueue().data;
  const { pathname, search } = useLocation();
  const addressOf = (to: string) =>
    (to === '/visits' || to === '/reports') && (pathname === '/visits' || pathname === '/reports')
      ? keepChoices(to, new URLSearchParams(search))
      : to;
  const toReview = queue ? toReviewCount(queue) : 0;
  return (
    <div className="grid h-dvh grid-cols-[76px_minmax(0,1fr)] lg:grid-cols-[216px_minmax(0,1fr)]">
      <nav
        aria-label="Main"
        className="flex flex-col items-center gap-1 border-r border-hair px-3.5 py-6 lg:items-stretch"
      >
        <div className="pb-6 lg:px-2.5">
          <Logo nameClass="sr-only lg:not-sr-only" />
        </div>
        {links.map(({ to, label, icon }) => (
          <NavLink
            key={to}
            to={addressOf(to)}
            end={to === '/'}
            title={label}
            className={({ isActive }) =>
              `relative flex min-h-11 items-center gap-3 rounded-xl px-3 font-medium hover:bg-fill ${
                isActive ? 'bg-fill text-ink [&_svg]:text-brand' : 'text-soft'
              }`
            }
          >
            <Icon name={icon} />
            <span className="sr-only lg:not-sr-only">{label}</span>
            {to === '/review' && toReview > 0 ? (
              <span className="absolute top-0 right-0 grid h-5 min-w-5 place-items-center rounded-full bg-ink px-1.5 text-[13px] font-semibold text-white lg:static lg:ml-auto lg:h-6 lg:min-w-6">
                {toReview}
              </span>
            ) : null}
          </NavLink>
        ))}
        <div className="mt-auto lg:px-3">
          <div className="hidden lg:block">
            <p className="font-semibold">{user.name}</p>
            <p className="text-sm text-soft">{user.agency.name}</p>
          </div>
          <button
            type="button"
            onClick={signOut}
            className="min-h-11 cursor-pointer text-sm font-medium whitespace-nowrap underline underline-offset-4"
          >
            Sign out
          </button>
        </div>
      </nav>
      <main className="relative overflow-auto px-6 py-7 lg:px-9">
        <Outlet />
      </main>
      <VisitPanel timeZone={user.agency.timeZone} />
      <PersonPanel timeZone={user.agency.timeZone} />
      <Message />
    </div>
  );
}
