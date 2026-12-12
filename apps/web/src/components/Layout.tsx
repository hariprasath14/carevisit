import type { CurrentUser } from '@carevisit/shared';
import { NavLink, Outlet } from 'react-router';
import { signOut } from '../lib/session';
import { Icon, type IconName } from './Icon';
import { Logo } from './Logo';
import { Message } from './Message';
import { VisitPanel } from './VisitPanel';

const links: { to: string; label: string; icon: IconName }[] = [
  { to: '/', label: 'Today', icon: 'today' },
  { to: '/review', label: 'Needs review', icon: 'review' },
  { to: '/visits', label: 'Visits', icon: 'visits' },
  { to: '/reports', label: 'Reports', icon: 'reports' },
];

export function Layout({ user }: { user: CurrentUser }) {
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
            to={to}
            end={to === '/'}
            title={label}
            className={({ isActive }) =>
              `flex min-h-11 items-center gap-3 rounded-xl px-3 font-medium hover:bg-fill ${
                isActive ? 'bg-fill text-ink [&_svg]:text-brand' : 'text-soft'
              }`
            }
          >
            <Icon name={icon} />
            <span className="sr-only lg:not-sr-only">{label}</span>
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
      <main className="overflow-auto px-6 py-7 lg:px-9">
        <Outlet />
      </main>
      <VisitPanel timeZone={user.agency.timeZone} />
      <Message />
    </div>
  );
}
