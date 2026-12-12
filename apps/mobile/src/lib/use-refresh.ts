import { useState } from 'react';

/** Shows the turning circle only while a pull to refresh runs, not for every load. */
export function useRefresh(load: (() => Promise<unknown>) | undefined) {
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = () => {
    if (!load) return;
    setRefreshing(true);
    void load().finally(() => {
      setRefreshing(false);
    });
  };
  return { refreshing, onRefresh };
}
