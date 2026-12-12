import { useSearchParams } from 'react-router';

/** The visit shown in the side panel. It is in the page address, so any page can open one. */
export function useOpenVisit() {
  const [params, setParams] = useSearchParams();
  const show = (id: string | null) => {
    setParams((old) => {
      if (id) old.set('visit', id);
      else old.delete('visit');
      return old;
    });
  };
  return {
    visitId: params.get('visit'),
    open: show,
    close: () => {
      show(null);
    },
  };
}
