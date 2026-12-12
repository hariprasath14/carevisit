import { doorPaletteFor, type BoardVisit } from '@carevisit/shared';
import { lookOf } from '../lib/board';
import { Door } from './Door';
import { StatusBadge } from './StatusBadge';

interface ClientDoorProps {
  visit: BoardVisit;
  /** The size and corners of the door. */
  className: string;
}

/** A client's small door with the visit's status on its corner. A visit to come has no badge. */
export function ClientDoor({ visit, className }: ClientDoorProps) {
  const look = lookOf(visit);
  return (
    <span className="relative block flex-none">
      <Door
        palette={doorPaletteFor(visit.client.id)}
        open={visit.status === 'in_progress'}
        className={className}
      />
      {look === 'scheduled' ? null : (
        <StatusBadge
          status={look}
          className="absolute -right-[5px] -bottom-[5px] ring-2 ring-white"
        />
      )}
    </span>
  );
}
