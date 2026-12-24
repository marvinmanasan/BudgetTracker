import { useEffect, useRef } from 'react';
import type { SharedResource } from './shared-store';
import { useCurrentDate } from './use-current-date';

// A screen left open into a new month gets no focus event, so look again when the month changes.
export function useRefreshOnNewMonth(resource: SharedResource<unknown>) {
  const month = useCurrentDate().slice(0, 7);
  const seen = useRef(month);
  useEffect(() => {
    if (seen.current === month) return;
    seen.current = month;
    void resource.refreshIfStale();
  }, [month, resource]);
}
