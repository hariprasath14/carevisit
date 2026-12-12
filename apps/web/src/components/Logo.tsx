import { doorPalettes } from '@carevisit/shared';
import { Door } from './Door';

/** The name is hidden, but still read aloud, where `nameClass` says so. */
export function Logo({ nameClass = '' }: { nameClass?: string }) {
  return (
    <div className="flex items-center gap-2.5 text-lg font-semibold tracking-tight">
      <Door palette={doorPalettes[0]} className="h-[30px] w-6 rounded-md" />
      <span className={nameClass}>CareVisit</span>
    </div>
  );
}
