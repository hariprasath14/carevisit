import type { ReactNode } from 'react';

interface ListButtonProps {
  picture: ReactNode;
  /** What is on the right. */
  end?: ReactNode;
  onClick: () => void;
  children: ReactNode;
}

/** A line in a short list that opens something. */
export const ListButton = ({ picture, end, onClick, children }: ListButtonProps) => (
  <button
    type="button"
    onClick={onClick}
    className="relative -mx-2.5 flex min-h-14 w-[calc(100%+20px)] cursor-pointer items-center gap-[13px] rounded-xl px-2.5 py-2 text-left before:absolute before:inset-x-2.5 before:top-0 before:border-t before:border-hair first-of-type:before:hidden hover:bg-[#fafafb]"
  >
    {picture}
    <span className="min-w-0 flex-1">{children}</span>
    {end ? <span className="text-right whitespace-nowrap tabular-nums">{end}</span> : null}
  </button>
);
