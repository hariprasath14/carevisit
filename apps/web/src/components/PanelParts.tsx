import type { ReactNode } from 'react';

export const Heading = ({ children }: { children: ReactNode }) => (
  <h3 className="mt-7 mb-2 text-base font-semibold">{children}</h3>
);

export const Small = ({ children }: { children: ReactNode }) => (
  <span className="block text-soft">{children}</span>
);

/** One line of a record. Goes inside a `dl`. */
export const Fact = ({ name, children }: { name: string; children: ReactNode }) => (
  <div className="grid grid-cols-[112px_minmax(0,1fr)] border-t border-hair py-[11px]">
    <dt className="text-soft">{name}</dt>
    <dd>{children}</dd>
  </div>
);
