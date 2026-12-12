import { useSearchParams } from 'react-router';
import type { Period } from '@carevisit/shared';
import { isChoice, isDay, periodNames, readPeriod, writeChoice, writePeriod } from '../lib/period';
import { FilterField, FilterSelect } from './Filters';

const choices = Object.entries(periodNames).map(([value, label]) => ({ value, label }));

/** Chooses the days to show. The choice is in the page address. */
export function PeriodPicker({ today }: { today: string }) {
  const [params, setParams] = useSearchParams();
  const { choice, period, problem } = readPeriod(params, today);
  const change = (write: (params: URLSearchParams) => void) => {
    setParams(
      (old) => {
        write(old);
        return old;
      },
      { replace: true },
    );
  };
  const pick = (days: Partial<Period>) => {
    change((old) => {
      writePeriod(old, { ...period, ...days });
    });
  };
  return (
    <>
      <FilterSelect
        label="Dates"
        options={choices}
        value={choice}
        onChange={(next) => {
          change((old) => {
            if (isChoice(next)) writeChoice(old, next, period);
          });
        }}
      />
      {choice === 'pick' ? (
        <span className="flex flex-wrap items-center gap-2">
          <FilterField
            type="date"
            label="First day"
            value={period.from}
            onChange={({ target }) => {
              if (isDay(target.value)) pick({ from: target.value });
            }}
          />
          <span className="text-soft">to</span>
          <FilterField
            type="date"
            label="Last day"
            value={period.to}
            onChange={({ target }) => {
              if (isDay(target.value)) pick({ to: target.value });
            }}
          />
        </span>
      ) : null}
      {problem ? (
        <p role="alert" className="text-alert">
          {problem}
        </p>
      ) : null}
    </>
  );
}
