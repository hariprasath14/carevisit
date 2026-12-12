import { useQuery } from '@tanstack/react-query';
import { useAddress } from '../lib/address';
import { api } from '../lib/api';

interface FilterSelectProps {
  label: string;
  options: { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
}

const FilterSelect = ({ label, options, value, onChange }: FilterSelectProps) => (
  <span className="relative inline-block">
    <select
      aria-label={label}
      value={value}
      onChange={(event) => {
        onChange(event.target.value);
      }}
      className="min-h-11 max-w-[210px] cursor-pointer appearance-none truncate rounded-[13px] border-[1.5px] border-line bg-white pr-[38px] pl-[13px] hover:border-[#a9a9b6] focus:border-ink focus:ring-4 focus:ring-ink/6 focus:outline-none"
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

/** The client and caregiver in the page address. Visits and Reports share this choice. */
export function usePeople() {
  const { params } = useAddress();
  return { clientId: params.get('client'), caregiverId: params.get('caregiver') };
}

const toOptions = (all: string, people: { id: string; name: string }[] = []) => [
  { value: '', label: all },
  ...people.map(({ id, name }) => ({ value: id, label: name })),
];

/** Narrows a page to one client, one caregiver or both. */
export function PeopleFilters() {
  const { change } = useAddress();
  const { clientId, caregiverId } = usePeople();
  const people = useQuery({
    queryKey: ['people'],
    queryFn: ({ signal }) => api.people(signal),
    staleTime: 5 * 60_000,
  }).data;
  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <FilterSelect
        label="Client"
        options={toOptions('Every client', people?.clients)}
        value={clientId ?? ''}
        onChange={(client) => {
          change({ client });
        }}
      />
      <FilterSelect
        label="Caregiver"
        options={toOptions('Every caregiver', people?.caregivers)}
        value={caregiverId ?? ''}
        onChange={(caregiver) => {
          change({ caregiver });
        }}
      />
      {clientId || caregiverId ? (
        <button
          type="button"
          onClick={() => {
            change({ client: '', caregiver: '' });
          }}
          className="min-h-11 cursor-pointer px-1 font-semibold underline underline-offset-4"
        >
          Clear
        </button>
      ) : null}
    </div>
  );
}
