import type { ComponentProps, ReactNode } from 'react';
import { doorPaletteFor } from '@carevisit/shared';
import { Avatar } from './Avatar';
import { Door } from './Door';

/** A plain table with thin lines. It scrolls sideways by itself when the page is narrow. */
export const Table = ({ children }: { children: ReactNode }) => (
  <div className="-mx-6 overflow-x-auto px-6 [scrollbar-color:#cfcfd8_transparent] [scrollbar-width:thin] lg:-mx-9 lg:px-9">
    <table className="w-full border-collapse tabular-nums">{children}</table>
  </div>
);

export const Head = ({ className = 'text-left', ...props }: ComponentProps<'th'>) => (
  <th
    scope="col"
    className={`py-2.5 pr-5 text-sm font-medium whitespace-nowrap text-soft last:pr-0 ${className}`}
    {...props}
  />
);

export const Cell = ({ className = '', ...props }: ComponentProps<'td'>) => (
  <td
    className={`border-t border-hair py-2.5 pr-5 leading-snug whitespace-nowrap last:pr-0 ${className}`}
    {...props}
  />
);

/** A row that opens something. Keyboards reach it through the button in its first cell. */
export const OpenRow = (props: ComponentProps<'tr'>) => (
  <tr className="cursor-pointer hover:[&>td]:bg-[#fafafb]" {...props} />
);

/** A click on this also reaches the row, so it needs no action of its own. */
export const RowButton = ({ className = '', ...props }: ComponentProps<'button'>) => (
  <button
    type="button"
    className={`flex cursor-pointer items-center gap-3 text-left ${className}`}
    {...props}
  />
);

interface ClientNameProps {
  client: { id: string; name: string };
  isOpen?: boolean;
  /** A second line under the name. */
  children?: ReactNode;
}

export const ClientName = ({ client, isOpen = false, children }: ClientNameProps) => (
  <RowButton>
    <Door
      palette={doorPaletteFor(client.id)}
      open={isOpen}
      className="h-[38px] w-[29px] flex-none rounded-[7px]"
    />
    <span>
      <b className="block font-semibold">{client.name}</b>
      {children ? <span className="block text-sm text-soft">{children}</span> : null}
    </span>
  </RowButton>
);

interface CaregiverNameProps {
  caregiver: { id: string; name: string; photo: string | null };
}

export const CaregiverName = ({ caregiver }: CaregiverNameProps) => (
  <span className="flex items-center gap-2.5">
    <Avatar person={caregiver} />
    {caregiver.name}
  </span>
);
