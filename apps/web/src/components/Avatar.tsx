import { useState } from 'react';

const tints = [
  'bg-[#dde7f3] text-[#2f4a6b]',
  'bg-[#f4e5d6] text-[#6b4a2b]',
  'bg-[#dbeae4] text-[#2b5a4c]',
  'bg-[#e8e1f4] text-[#4d3d73]',
];

interface AvatarProps {
  person: { id: string; name: string; photo: string | null };
  /** The size of the circle. */
  className?: string;
}

/** A caregiver's photo, or their initials. Clients are shown as doors, so the two stay apart. */
export function Avatar({ person, className = 'size-[34px]' }: AvatarProps) {
  const [missing, setMissing] = useState<string | null>(null);
  if (person.photo && person.photo !== missing) {
    return (
      // The name is next to it, so the picture needs no words of its own.
      <img
        src={person.photo}
        alt=""
        onError={() => {
          setMissing(person.photo);
        }}
        className={`flex-none rounded-full object-cover ${className}`}
      />
    );
  }
  let sum = 0;
  for (const char of person.id) sum += char.charCodeAt(0);
  const initials = person.name
    .split(' ')
    .map((word) => word.charAt(0))
    .slice(0, 2)
    .join('');
  return (
    <span
      aria-hidden="true"
      className={`grid flex-none place-items-center rounded-full text-[13px] font-semibold ${className} ${tints[sum % tints.length]}`}
    >
      {initials}
    </span>
  );
}
