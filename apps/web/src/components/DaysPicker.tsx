import { daysTitle, type Days, type Length } from '../lib/period';
import { Icon } from './Icon';
import { Segments } from './Segments';

const lengths: Record<Length, string> = { day: 'Day', week: 'Week' };

/** One day or one week, with arrows to the ones before and after. */
export function DaysPicker({ days, today }: { days: Days; today: string }) {
  const word = lengths[days.length];
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
      <Segments label="Days" options={lengths} value={days.length} onChange={days.setLength} />
      <div className="flex items-center gap-1 text-[17px] font-semibold">
        <Arrow
          label={`${word} before`}
          icon="left"
          onClick={() => {
            days.move(-1);
          }}
        />
        <h2 aria-live="polite" className="min-w-[212px] text-center whitespace-nowrap">
          {daysTitle(days, today)}
        </h2>
        <Arrow
          label={`${word} after`}
          icon="right"
          disabled={!days.hasNext}
          onClick={() => {
            days.move(1);
          }}
        />
      </div>
    </div>
  );
}

interface ArrowProps {
  label: string;
  icon: 'left' | 'right';
  disabled?: boolean;
  onClick: () => void;
}

const Arrow = ({ label, icon, disabled = false, onClick }: ArrowProps) => (
  <button
    type="button"
    aria-label={label}
    disabled={disabled}
    onClick={onClick}
    className="grid size-9 cursor-pointer place-items-center rounded-full hover:bg-fill disabled:cursor-default disabled:bg-transparent disabled:opacity-25"
  >
    <Icon name={icon} size={20} />
  </button>
);
