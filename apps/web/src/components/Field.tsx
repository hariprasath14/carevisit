import { useId, useState, type ComponentProps, type ReactNode } from 'react';

const box =
  'block min-h-[52px] w-full rounded-[15px] border-[1.5px] bg-white px-[15px] text-base placeholder:text-[#74747f] focus:border-ink focus:ring-4 focus:ring-ink/6 focus:outline-none';
const edge = (invalid: boolean) =>
  invalid ? 'border-[#c9452b]' : 'border-line hover:border-[#a9a9b6]';

interface FieldProps extends Omit<ComponentProps<'input'>, 'id'> {
  label: string;
  invalid?: boolean;
}

function Labelled({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-medium">
        {label}
      </label>
      {children}
    </div>
  );
}

export function TextField({ label, invalid = false, ...props }: FieldProps) {
  const id = useId();
  return (
    <Labelled id={id} label={label}>
      <input id={id} aria-invalid={invalid} className={`${box} ${edge(invalid)}`} {...props} />
    </Labelled>
  );
}

export function PasswordField({ label, invalid = false, ...props }: Omit<FieldProps, 'type'>) {
  const id = useId();
  const [shown, setShown] = useState(false);
  return (
    <Labelled id={id} label={label}>
      <div className="relative">
        <input
          id={id}
          type={shown ? 'text' : 'password'}
          aria-invalid={invalid}
          className={`${box} pr-[76px] ${edge(invalid)}`}
          {...props}
        />
        <button
          type="button"
          aria-controls={id}
          aria-label={shown ? 'Hide password' : 'Show password'}
          onClick={() => {
            setShown(!shown);
          }}
          className="absolute top-1/2 right-[5px] min-h-10 -translate-y-1/2 cursor-pointer rounded-[10px] px-3 text-sm font-semibold hover:bg-fill"
        >
          {shown ? 'Hide' : 'Show'}
        </button>
      </div>
    </Labelled>
  );
}

interface TextAreaProps extends Omit<ComponentProps<'textarea'>, 'id'> {
  label: string;
}

/** A field for a few sentences. Anything inside it goes between the label and the field. */
export function TextArea({ label, children, ...props }: TextAreaProps) {
  const id = useId();
  return (
    <Labelled id={id} label={label}>
      {children}
      <textarea id={id} rows={3} className={`${box} resize-y py-3 ${edge(false)}`} {...props} />
    </Labelled>
  );
}

export function Checkbox({ label, ...props }: ComponentProps<'input'> & { label: string }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-2.5">
      <span className="relative grid size-[22px] flex-none">
        <input
          type="checkbox"
          className="peer size-full cursor-pointer appearance-none rounded-[7px] border-[1.5px] border-[#a9a9b6] checked:border-ink checked:bg-ink"
          {...props}
        />
        <svg
          viewBox="0 0 22 22"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 hidden fill-none stroke-white stroke-[2.2] peer-checked:block"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M6 11.5l3.5 3.5 6.5-7.5" />
        </svg>
      </span>
      {label}
    </label>
  );
}
