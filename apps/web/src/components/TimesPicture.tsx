import { clockIn, type VisitDetail } from '@carevisit/shared';
import { firstName } from '../lib/board';

const MINUTE = 60_000;
/** A check-out hours later must not squeeze the rest of the picture. */
const LONGEST_AFTER = 240 * MINUTE;
/** Below this share of the width, two times do not fit inside a bar. */
const ROOMY = 24;

const bar =
  'absolute flex h-[38px] items-center justify-between rounded-[11px] px-3.5 font-semibold';

interface TimesPictureProps {
  visit: VisitDetail;
  timeZone: string;
  now: number;
}

/** The planned times above the real ones, on the same scale. */
export function TimesPicture({ visit, timeZone, now }: TimesPictureProps) {
  const start = Date.parse(visit.scheduledStart);
  const end = Date.parse(visit.scheduledEnd);
  const came = Date.parse(visit.checkedInAt ?? visit.scheduledStart);
  const forgot = !visit.checkedOutAt && visit.problems.includes('missing_check_out');

  let left = Math.max(now, came + MINUTE);
  let leftText = 'now';
  if (visit.checkedOutAt) {
    left = Math.min(Date.parse(visit.checkedOutAt), end + LONGEST_AFTER);
    leftText = clockIn(timeZone, new Date(visit.checkedOutAt));
  } else if (forgot) {
    // Nobody knows when the visit ended, so the bar fades out after the planned end.
    left = Math.max(end, came + 20 * MINUTE);
    leftText = '';
  }

  const from = Math.min(start, came) - 15 * MINUTE;
  const to = Math.max(end, left) + (forgot ? 45 : 15) * MINUTE;
  const share = (time: number) => ((time - from) / (to - from)) * 100;
  const between = (a: number, b: number) => ({
    left: `${share(a)}%`,
    width: `${share(b) - share(a)}%`,
  });
  const clock = (time: number) => clockIn(timeZone, new Date(time));
  const roomy = share(left) - share(came) > ROOMY;

  return (
    <div className="overflow-hidden rounded-3xl bg-fill px-3 py-7">
      <Caption left={share(start)} text="Planned" />
      <div className="relative mb-4 h-[38px]">
        <div className={`${bar} border-[1.5px] border-line bg-white`} style={between(start, end)}>
          <span>{clock(start)}</span>
          <span>{clock(end)}</span>
        </div>
      </div>
      <Caption left={share(came)} text={`${firstName(visit.caregiver.name)} was there`} />
      <div className="relative h-[38px]">
        {came - start > 5 * MINUTE ? (
          <div
            className="absolute top-[17px] border-t-[3px] border-dotted border-[#e2533c]"
            style={between(start, came)}
          />
        ) : null}
        <div
          className={`${bar} bg-brand text-white ${forgot ? 'rounded-r-none' : ''}`}
          style={between(came, left)}
        >
          {roomy ? (
            <>
              <span>{clock(came)}</span>
              <span>{leftText}</span>
            </>
          ) : null}
        </div>
        {forgot ? (
          <div
            className="absolute flex h-[38px] items-center justify-center border-y-2 border-dashed border-brand text-sm font-semibold whitespace-nowrap text-alert"
            style={between(left, to)}
          >
            No check-out
          </div>
        ) : roomy ? null : (
          <span
            className="absolute top-2 pl-2.5 font-semibold whitespace-nowrap"
            style={{ left: `${share(left)}%` }}
          >
            {clock(came)} – {leftText}
          </span>
        )}
      </div>
    </div>
  );
}

const Caption = ({ left, text }: { left: number; text: string }) => (
  <p className="relative h-6 text-sm text-soft">
    <span className="absolute whitespace-nowrap" style={{ left: `${left}%` }}>
      {text}
    </span>
  </p>
);
