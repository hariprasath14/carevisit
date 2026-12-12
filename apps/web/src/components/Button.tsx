import type { ComponentProps } from 'react';

const looks = {
  main: 'bg-brand text-white hover:bg-[#4a4af0]',
  quiet: 'bg-fill text-ink hover:bg-[#ebebef]',
  /** On a coloured background. */
  dark: 'bg-ink text-white hover:bg-[#33333d]',
};

interface ButtonProps extends ComponentProps<'button'> {
  /** Use one main button on each screen. */
  look?: keyof typeof looks;
  /** Shows a turning circle and stops more clicks. */
  busy?: boolean;
}

export function Button({
  look = 'main',
  busy = false,
  type = 'button',
  disabled,
  className = '',
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || busy}
      className={`inline-flex min-h-11 cursor-pointer items-center justify-center gap-2.5 rounded-[15px] px-[18px] font-semibold whitespace-nowrap disabled:cursor-default disabled:bg-[#e6e6ec] disabled:text-soft ${looks[look]} ${className}`}
      {...props}
    >
      {busy ? (
        <span
          aria-hidden="true"
          className="size-[17px] animate-spin rounded-full border-[2.5px] border-soft/25 border-t-soft"
        />
      ) : null}
      {children}
    </button>
  );
}
