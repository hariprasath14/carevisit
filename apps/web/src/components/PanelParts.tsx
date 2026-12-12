import type { ReactNode } from 'react';
import { Avatar, ClientPicture } from './Avatar';
import { FrontDoor } from './FrontDoor';

interface PanelTopProps {
  /** Fills the space behind the picture. Only a background. */
  cover: ReactNode;
  picture: ReactNode;
  name: string;
  /** The line under the name. */
  text: string;
}

/** The top of a side panel: who it is about, in front of a cover. */
const PanelTop = ({ cover, picture, name, text }: PanelTopProps) => (
  <>
    <div className="h-[164px] overflow-hidden">{cover}</div>
    <div className="relative -mt-[46px] px-6">
      {picture}
      <h2 className="mt-3.5 text-[26px] leading-tight font-semibold tracking-tight">{name}</h2>
      <p className="mt-1 text-soft">{text}</p>
    </div>
  </>
);

const large = 'size-[92px] text-[30px]! ring-[5px] ring-white';

interface ClientTopProps {
  client: { id: string; name: string; address: string; photo: string | null };
  /** The door is open while the caregiver is there. */
  isOpen?: boolean;
}

export const ClientTop = ({ client, isOpen = false }: ClientTopProps) => (
  <PanelTop
    cover={<FrontDoor client={client} open={isOpen} className="size-full" />}
    picture={<ClientPicture client={client} className={`rounded-[26px] ${large}`} />}
    name={client.name}
    text={client.address}
  />
);

interface CaregiverTopProps {
  caregiver: { id: string; name: string; phone: string; photo: string | null };
}

export const CaregiverTop = ({ caregiver }: CaregiverTopProps) => (
  <PanelTop
    cover={<div className="size-full bg-brand-fill" />}
    picture={<Avatar person={caregiver} className={large} />}
    name={caregiver.name}
    text={`Caregiver, ${caregiver.phone}`}
  />
);

export const Heading = ({ children }: { children: ReactNode }) => (
  <h3 className="mt-7 mb-2 text-base font-semibold">{children}</h3>
);

export const Small = ({ children }: { children: ReactNode }) => (
  <span className="block text-soft">{children}</span>
);

/** One line of a record. Goes inside a `dl`. */
export const Fact = ({ name, children }: { name: string; children: ReactNode }) => (
  <div className="grid grid-cols-[112px_minmax(0,1fr)] border-t border-hair py-[11px]">
    <dt className="text-soft">{name}</dt>
    <dd>{children}</dd>
  </div>
);
