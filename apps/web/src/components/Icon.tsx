const paths = {
  today: 'M3.5 6.5h9M7 12h11M11 17.5h9.5',
  review:
    'M4 13.5V6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7M4 13.5h4.5c0 2 1.5 3 3.5 3s3.5-1 3.5-3H20v4a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5z',
  visits: 'M6 21V8a6 6 0 0 1 12 0v13M3.5 21h17M14.5 13.5v1',
  reports: 'M6 3.5h8l4.5 4.5v12.5H6zM13.5 3.5v5h5M9 13h6M9 16.5h6',
  left: 'M14.5 5.5L8 12l6.5 6.5',
  right: 'M9.5 5.5L16 12l-6.5 6.5',
  close: 'M6 6l12 12M18 6L6 18',
  done: 'M5.5 12.5l4.5 4.5 9-10',
  play: 'M9 6.5v11l8.5-5.5z',
  pause: 'M9 6.5v11M15 6.5v11',
  open: 'M6.5 12a5.5 5.5 0 1 0 11 0a5.5 5.5 0 1 0-11 0',
} as const;

export type IconName = keyof typeof paths;

export function Icon({ name, size = 22 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}
