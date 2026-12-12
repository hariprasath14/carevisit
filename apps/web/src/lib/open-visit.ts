import { useAddress } from './address';

/** The visit shown in the side panel. It is in the page address, so any page can open one. */
export function useOpenVisit() {
  const { params, change } = useAddress();
  return {
    visitId: params.get('visit'),
    open: (id: string) => {
      change({ visit: id, person: '' }, { isNewStep: true });
    },
    close: () => {
      change({ visit: '' }, { isNewStep: true });
    },
  };
}
