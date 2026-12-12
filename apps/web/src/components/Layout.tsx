import { doorPalettes } from '@carevisit/shared';
import { NavLink, Outlet } from 'react-router';
import { Door } from './Door';
import { Icon, type IconName } from './Icon';

const links: { to: string; label: string; icon: IconName }[] = [
  { to: '/', label: 'Today', icon: 'today' },
  { to: '/review', label: 'Needs review', icon: 'review' },
  { to: '/visits', label: 'Visits', icon: 'visits' },
  { to: '/reports', label: 'Reports', icon: 'reports' },
];

export function Layout() {
  return (
    <div className="grid h-dvh grid-cols-[76px_minmax(0,1fr)] lg:grid-cols-[216px_minmax(0,1fr)]">
      <nav
        aria-label="Main"
        className="flex flex-col items-center gap-1 border-r border-hair px-3.5 py-6 lg:items-stretch"
      >
        <div className="flex items-center gap-2.5 pb-6 text-lg font-semibold lg:px-2.5">
          <Door palette={doorPalettes[0]} className="h-[30px] w-6 rounded-md" />
          <span className="hidden lg:inline">CareVisit</span>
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
      </nav>
      <main className="overflow-auto px-6 py-7 lg:px-9">
        <Outlet />
      </main>
    </div>
  );
}
