import type { ComponentProps } from 'react';

const box =
  'min-h-11 rounded-[13px] border-[1.5px] border-line bg-white px-[13px] hover:border-[#a9a9b6] focus:border-ink focus:ring-4 focus:ring-ink/6 focus:outline-none';

/** A field above a table. It is small, so its label is only for screen readers. */
export const FilterField = ({
  label,
  className = '',
  ...props
}: ComponentProps<'input'> & { label: string }) => (
  <input
    aria-label={label}
    className={`${box} placeholder:text-[#74747f] ${className}`}
    {...props}
  />
);

interface FilterSelectProps {
  label: string;
  options: { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
}

export const FilterSelect = ({ label, options, value, onChange }: FilterSelectProps) => (
  <span className="relative inline-block">
    <select
      aria-label={label}
      value={value}
      onChange={(event) => {
        onChange(event.target.value);
      }}
      className={`${box} cursor-pointer appearance-none pr-[38px]`}
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
    <svg
      viewBox="0 0 20 20"
      aria-hidden="true"
      className="pointer-events-none absolute top-1/2 right-3 size-[18px] -translate-y-1/2 fill-none stroke-ink stroke-[1.8]"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M5.5 8l4.5 4.5L14.5 8" />
    </svg>
  </span>
);
