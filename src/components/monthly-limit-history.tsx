import { useRouter, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { getMonthlyLimits, type MonthlyLimit } from '../storage/budgets';
import { monthName } from '../lib/display-date';
import { formatCentavos } from '../lib/money';
import { BulsaButton } from './bulsa-button';
import { ReadState, useUI } from './bulsa-form';
import { ManageRow } from './manage-row';

export function MonthlyLimitHistory() {
  const router = useRouter();
  const ui = useUI();
  const [expanded, setExpanded] = useState(false);
  const [rows, setRows] = useState<MonthlyLimit[]>([]);
  const [loading, setLoading] = useState(true), [error, setError] = useState('');
  const request = useRef(0);
  const reload = useCallback(async () => {
    const version = ++request.current; setLoading(true); setError('');
    try { const next = await getMonthlyLimits(); if (version === request.current) setRows(next); }
    catch (cause) { if (version === request.current) setError(cause instanceof Error ? cause.message : 'Could not read monthly limits.'); }
    finally { if (version === request.current) setLoading(false); }
  }, []);
  useFocusEffect(useCallback(() => { void reload(); return () => { request.current++; }; }, [reload]));
  if (loading || error) return <ReadState loading={loading} error={error} retry={() => void reload()} />;
  if (!rows.length) return null;
  return <ManageRow title="Monthly Limit History" summary={rows.length === 1 ? '1 Month' : `${rows.length} Months`} expanded={expanded} onPress={() => setExpanded(value => !value)}>
    {expanded && <>
      <Text style={ui.caption}>Saved monthly spending plans</Text>
      {rows.map(row => <View key={row.month} style={{ gap: 8 }}>
        <Text style={ui.body}>{monthName(row.month)} · {formatCentavos(row.limitCentavos)}</Text>
        <BulsaButton secondary title={`Edit ${monthName(row.month)}`} onPress={() => router.push({ pathname: '/monthly-limit', params: { month: row.month } })} />
      </View>)}
    </>}
  </ManageRow>;
}
