import { useQuery } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import {
  hoursText,
  todayIn,
  weekOf,
  type CaregiverStory,
  type ClientStory,
} from '@carevisit/shared';
import { useAddress } from '../lib/address';
import { api } from '../lib/api';
import { countText, dayName, statusNames, weekdayName } from '../lib/board';
import { useOpenPerson, type Person } from '../lib/open-person';
import { readDays } from '../lib/period';
import { useNow } from '../lib/use-now';
import { timesText } from '../lib/visit-list';
import { Avatar } from './Avatar';
import { FrontDoor } from './FrontDoor';
import { ListButton } from './ListButton';
import { EnglishNote } from './NoteSection';
import { Loaded } from './Page';
import { Fact, Heading, Small } from './PanelParts';
import { SidePanel } from './SidePanel';
import { StatusBadge } from './StatusBadge';
import { ClientPicture } from './Table';

/** One client or caregiver, sliding in from the right, with the week the page shows. */
export function PersonPanel({ timeZone }: { timeZone: string }) {
  const { person, close } = useOpenPerson();
  const { params } = useAddress();
  const today = todayIn(timeZone, new Date(useNow()));
  const week = weekOf(readDays(params, today).period.from)[0] ?? today;
  // Keeps the person in view while the panel slides away.
  const [shown, setShown] = useState(person);
  if (person && (person.id !== shown?.id || person.kind !== shown.kind)) setShown(person);
  const props = { week, isThisWeek: weekOf(today)[0] === week, timeZone, isOpen: person !== null };

  return (
    <SidePanel
      label={shown?.kind === 'caregiver' ? 'Caregiver details' : 'Client details'}
      closeLabel="Close"
      isOpen={person !== null}
      onClose={close}
    >
      {shown ? (
        // Only this part scrolls, so the button above stays in reach.
        <div key={shown.id} className="part-scroll h-full">
          {shown.kind === 'client' ? (
            <Client id={shown.id} {...props} />
          ) : (
            <Caregiver id={shown.id} {...props} />
          )}
        </div>
      ) : null}
    </SidePanel>
  );
}

interface ContentsProps {
  id: string;
  /** The Monday of the week to show. */
  week: string;
  isThisWeek: boolean;
  timeZone: string;
  isOpen: boolean;
}

function Client({ id, isOpen, ...props }: ContentsProps) {
  const { open } = useOpenPerson();
  const query = useQuery({
    queryKey: ['client', id, props.week],
    queryFn: ({ signal }) => api.client(id, props.week, signal),
    enabled: isOpen,
  });
  return (
    <Frame query={query} what="client">
      {(story: ClientStory) => (
        <>
          <FrontDoor client={story.client} open={false} className="h-[190px] w-full" />
          <div className="px-6 pt-6 pb-10">
            <Name name={story.client.name} text={story.client.address} />
            <Week story={story} with={story.next?.caregiver.name} {...props} />
            <Heading>Who visits</Heading>
            <People
              people={story.caregivers.map(({ caregiver, visits }) => ({
                id: caregiver.id,
                name: caregiver.name,
                visits,
                picture: <Avatar person={caregiver} />,
              }))}
              kind="caregiver"
              onOpen={open}
            />
            <Heading>From the latest notes</Heading>
            {story.notes.length > 0 ? (
              story.notes.map(({ visitId, date, note }) => (
                <div key={visitId} className="border-t border-hair py-3">
                  <p className="text-sm text-soft">{dayName(date)}</p>
                  <EnglishNote note={note} className="" />
                </div>
              ))
            ) : (
              <p className="text-soft">No notes yet.</p>
            )}
          </div>
        </>
      )}
    </Frame>
  );
}

function Caregiver({ id, isOpen, ...props }: ContentsProps) {
  const { open } = useOpenPerson();
  const query = useQuery({
    queryKey: ['caregiver', id, props.week],
    queryFn: ({ signal }) => api.caregiver(id, props.week, signal),
    enabled: isOpen,
  });
  return (
    <Frame query={query} what="caregiver">
      {(story: CaregiverStory) => (
        <>
          <div className="grid h-[190px] place-items-center bg-fill">
            <Avatar person={story.caregiver} className="size-24 text-[30px]!" />
          </div>
          <div className="px-6 pt-6 pb-10">
            <Name name={story.caregiver.name} text={`Caregiver, ${story.caregiver.phone}`} />
            <Week story={story} with={story.next?.client.name} {...props}>
              <Small>
                {story.last4Weeks.onTime} of {story.last4Weeks.happened} started on time
              </Small>
            </Week>
            <Heading>Visits most</Heading>
            <People
              people={story.clients.map(({ client, visits }) => ({
                id: client.id,
                name: client.name,
                visits,
                picture: <ClientPicture id={client.id} />,
              }))}
              kind="client"
              onOpen={open}
            />
          </div>
        </>
      )}
    </Frame>
  );
}

const Frame: typeof Loaded = ({ query, what, children }) =>
  query.data === undefined ? (
    <div className="px-6 pt-20">
      <Loaded query={query} what={what}>
        {children}
      </Loaded>
    </div>
  ) : (
    children(query.data, false)
  );

const Name = ({ name, text }: { name: string; text: string }) => (
  <>
    <h2 className="text-[26px] font-semibold tracking-tight">{name}</h2>
    <p className="mt-1 text-soft">{text}</p>
  </>
);

interface WeekProps {
  story: Pick<
    ClientStory | CaregiverStory,
    'days' | 'next' | 'plannedMinutes' | 'minutes' | 'last4Weeks'
  >;
  /** Who the next visit is with. */
  with: string | undefined;
  isThisWeek: boolean;
  timeZone: string;
  /** More about the last four weeks. */
  children?: ReactNode;
}

function Week({ story, with: other, isThisWeek, timeZone, children }: WeekProps) {
  const { days, next, plannedMinutes, minutes, last4Weeks } = story;
  return (
    <>
      <ul className="mt-4 grid grid-cols-7 gap-1.5 text-center text-[13px] text-soft">
        {days.map(({ date, status }) => (
          <li key={date}>
            {weekdayName(date).slice(0, 3)}
            <span className="mt-1 grid h-6 place-items-center">
              {status ? <StatusBadge status={status} className="size-5!" /> : '–'}
            </span>
            <span className="sr-only">{status ? statusNames[status] : 'No visit'}</span>
          </li>
        ))}
      </ul>
      <dl className="mt-4">
        <Fact name="Next visit">
          {next ? (
            <>
              {dayName(todayIn(timeZone, new Date(next.scheduledStart)))}
              <Small>
                {timesText(timeZone, next.scheduledStart, next.scheduledEnd)}, with {other}
              </Small>
            </>
          ) : (
            <span className="text-soft">None planned</span>
          )}
        </Fact>
        <Fact name={isThisWeek ? 'This week' : 'That week'}>
          {plannedMinutes > 0 ? (
            `${hoursText(minutes)} of ${hoursText(plannedMinutes)} planned`
          ) : (
            <span className="text-soft">No finished visits</span>
          )}
        </Fact>
        <Fact name="Last 4 weeks">
          {last4Weeks.planned > 0 ? (
            <>
              {last4Weeks.happened} of {countText(last4Weeks.planned, 'visit')} happened
              {children}
            </>
          ) : (
            <span className="text-soft">No visits</span>
          )}
        </Fact>
      </dl>
    </>
  );
}

interface PeopleProps {
  people: { id: string; name: string; visits: number; picture: ReactNode }[];
  kind: Person['kind'];
  onOpen: (person: Person) => void;
}

const MOST = 5;

const People = ({ people, kind, onOpen }: PeopleProps) =>
  people.length > 0 ? (
    people.slice(0, MOST).map(({ id, name, visits, picture }) => (
      <ListButton
        key={id}
        picture={picture}
        end={<span className="text-soft">{countText(visits, 'visit')}</span>}
        onClick={() => {
          onOpen({ kind, id });
        }}
      >
        {name}
      </ListButton>
    ))
  ) : (
    <p className="text-soft">Nobody in the last 4 weeks.</p>
  );
