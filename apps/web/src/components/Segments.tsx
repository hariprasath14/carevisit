interface SegmentsProps<T extends string> {
  label: string;
  options: Record<T, string>;
  value: T;
  onChange: (value: T) => void;
}

/** A small switch between a few views of the same thing. */
export function Segments<T extends string>({ label, options, value, onChange }: SegmentsProps<T>) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-[13px] bg-fill p-1">
      {(Object.keys(options) as T[]).map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={option === value}
          onClick={() => {
            onChange(option);
          }}
          className="min-h-9 cursor-pointer rounded-[10px] px-4 font-medium whitespace-nowrap text-soft aria-pressed:bg-white aria-pressed:text-ink aria-pressed:shadow-[0_1px_3px_#1919221f]"
        >
          {options[option]}
        </button>
      ))}
    </div>
  );
}
