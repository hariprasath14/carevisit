import type { DoorPalette } from '@carevisit/shared';

interface DoorProps {
  palette: DoorPalette;
  open?: boolean;
  className?: string;
}

/** The small front door that stands for one client. */
export function Door({ palette, open = false, className }: DoorProps) {
  return (
    <svg viewBox="0 0 44 58" className={className} aria-hidden="true">
      <rect width="44" height="58" fill={palette.wall} />
      <path d="M0 8h44M0 18h44M0 28h44M0 38h44" stroke={palette.siding} strokeWidth="1.5" />
      <path d="M8 52V22a14 14 0 0 1 28 0v30z" fill="#fff" />
      <path d="M11 22a11 11 0 0 1 22 0z" fill="#dff0f5" />
      <path d="M11 25h22v27H11z" fill={open ? '#ffd793' : palette.door} />
      {open ? (
        <path d="M11 25l7 3v27l-7-3z" fill={palette.door} />
      ) : (
        <>
          <path d="M14 28h7v9h-7zM23 28h7v9h-7zM14 41h7v8h-7zM23 41h7v8h-7z" fill={palette.panel} />
          <circle cx="30.5" cy="39" r="1.5" fill="#e8c573" />
        </>
      )}
      <path d="M0 52h44v6H0z" fill="#d8d3cf" />
    </svg>
  );
}
