import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { getSpendingLimits } from '../storage/spending-limits';
import type { SpendingLimit } from '../lib/spending-limits';

export function useSpendingLimits() {
  const [rules, setRules] = useState<SpendingLimit[]>([]);
  // loaded: true after the first successful read, so screens can keep showing it while refreshing.
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const request = useRef(0);
  const reload = useCallback(() => {
    const version = ++request.current;
    setLoading(true);
    setError('');
    void getSpendingLimits().then(rows => { if (version === request.current) { setRules(rows); setLoaded(true); } })
      .catch(() => { if (version === request.current) setError('Could not load spending limits.'); })
      .finally(() => { if (version === request.current) setLoading(false); });
  }, []);
  useFocusEffect(useCallback(() => { reload(); return () => { request.current++; }; }, [reload]));
  return { rules, loaded, loading, error, reload };
}
