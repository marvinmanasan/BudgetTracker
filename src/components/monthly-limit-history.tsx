import { useRouter, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { getMonthlyLimits, type MonthlyLimit } from '../storage/budgets';
import { monthName } from '../lib/display-date';
import { formatCentavos } from '../lib/money';
import { ReadState, useUI } from './bulsa-form';
import { BulsaButton } from './bulsa-button';
import { CenteredPopup } from './centered-popup';
import { Icons, ListRow } from './bulsa-ui';

// History row in the Budgets Manage card: saved monthly limits, listed in a white list popup
// (Popup-MonthlyHistory draft) with Close in its footer.
export function MonthlyLimitHistory() {
  const router = useRouter();
  const ui = useUI();
  const [expanded, setExpanded] = useState(false);
  const [rows, setRows] = useState<MonthlyLimit[]>([]);
  const [loading, setLoading] = useState(true), [error, setError] = useState('');
  const [loaded, setLoaded] = useState(false);
  const request = useRef(0);
  const reload = useCallback(async () => {
    const version = ++request.current; setLoading(true); setError('');
    try { const next = await getMonthlyLimits(); if (version === request.current) { setRows(next); setLoaded(true); } }
    catch (cause) { if (version === request.current) setError(cause instanceof Error ? cause.message : 'Could not read monthly limits.'); }
    finally { if (version === request.current) setLoading(false); }
  }, []);
  useFocusEffect(useCallback(() => { void reload(); return () => { request.current++; }; }, [reload]));
  // A refresh keeps the row (and whether its list is open); only the first read or an error shows ReadState.
  if (error || (loading && !loaded)) return <ReadState loading={loading} error={error} retry={() => void reload()} />;
  if (!rows.length) return null;
  return <>
    <ListRow icon={Icons.history} title="History" value={rows.length === 1 ? '1 month' : `${rows.length} months`} onPress={() => setExpanded(true)} />
    {expanded && <CenteredPopup plain onClose={() => setExpanded(false)}
      footer={<BulsaButton secondary title="Close" onPress={() => setExpanded(false)} />}>
      <Text accessibilityRole="header" style={ui.heading}>History</Text>
      <View>
        {rows.map((row, index) => <ListRow key={row.month} icon={Icons.calendar} title={monthName(row.month)} value={formatCentavos(row.limitCentavos)}
          accessibilityLabel={`Edit ${monthName(row.month)}`} last={index === rows.length - 1}
          onPress={() => { setExpanded(false); router.push({ pathname: '/monthly-limit', params: { month: row.month } }); }} />)}
      </View>
    </CenteredPopup>}
  </>;
}
