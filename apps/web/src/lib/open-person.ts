import { useAddress } from './address';

export interface Person {
  kind: 'client' | 'caregiver';
  id: string;
}

/** "client-0190…", for the page address. */
const toText = ({ kind, id }: Person) => `${kind}-${id}`;

function fromText(text: string | null): Person | null {
  const [, kind, id] = /^(client|caregiver)-(.+)$/.exec(text ?? '') ?? [];
  return (kind === 'client' || kind === 'caregiver') && id ? { kind, id } : null;
}

/** The client or caregiver shown in the side panel. It takes the place of a visit. */
export function useOpenPerson() {
  const { params, change } = useAddress();
  return {
    person: fromText(params.get('person')),
    open: (person: Person) => {
      change({ person: toText(person), visit: '' }, { isNewStep: true });
    },
    close: () => {
      change({ person: '' }, { isNewStep: true });
    },
  };
}
