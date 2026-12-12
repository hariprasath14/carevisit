import { useState } from 'react';
import { initialsOf, tintFor } from '@carevisit/shared';
import { api } from '../lib/api';

interface PictureProps {
  person: { id: string; name: string; photo: string | null };
  className: string;
}

/** A person's photo, or their initials. The name is next to it, so it needs no words of its own. */
function Picture({ person, className }: PictureProps) {
  const [missing, setMissing] = useState<string | null>(null);
  if (person.photo && person.photo !== missing) {
    return (
      <img
        src={api.photoUrl(person.photo)}
        alt=""
        onError={() => {
          setMissing(person.photo);
        }}
        className={`block flex-none object-cover ${className}`}
      />
    );
  }
  const { back, ink } = tintFor(person.id);
  return (
    <span
      aria-hidden="true"
      className={`grid flex-none place-items-center text-[13px] leading-none font-semibold ${className}`}
      style={{ backgroundColor: back, color: ink }}
    >
      {initialsOf(person.name)}
    </span>
  );
}

interface AvatarProps {
  person: PictureProps['person'];
  /** The size of the circle. */
  className?: string;
}

/** A caregiver. Always a circle, so nobody takes them for a client. */
export const Avatar = ({ person, className = 'size-[34px]' }: AvatarProps) => (
  <Picture person={person} className={`rounded-full ${className}`} />
);

interface ClientPictureProps {
  client: PictureProps['person'];
  /** The size and corners of the square. */
  className?: string;
}

/** A client. Always a square with round corners. */
export const ClientPicture = ({
  client,
  className = 'size-[38px] rounded-[11px]',
}: ClientPictureProps) => <Picture person={client} className={className} />;
