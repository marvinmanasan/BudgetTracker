import { useSafeRouter } from '../hooks/use-safe-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import type { MonthlyLimit } from '../storage/budgets';
import { monthlyLimitsResource } from '../hooks/use-monthly-limit';
import { useSharedResource } from '../hooks/shared-data';
import { monthName } from '../lib/display-date';
import { formatCentavos } from '../lib/money';
import { ReadState, useUI } from './bulsa-form';
import { BulsaButton } from './bulsa-button';
import { CenteredPopup } from './centered-popup';
import { Icons, ListRow } from './bulsa-ui';
import { ManageIcons, ManageRow } from './manage-row';

// History row in the Budgets Manage card: saved monthly limits, listed in a white list popup
// (Popup-MonthlyHistory draft) with Close in its footer.
export function MonthlyLimitHistory() {
  const router = useSafeRouter();
  const ui = useUI();
  const [expanded, setExpanded] = useState(false);
  // Shared, preloaded copy; refreshed quietly whenever Budgets gains focus.
  const { data, loaded, loading, error, reload } = useSharedResource(monthlyLimitsResource);
  const rows: MonthlyLimit[] = data ?? [];
  // A refresh keeps the row (and whether its list is open); only the first read or an error shows ReadState.
  if (error || (loading && !loaded)) return <ReadState loading={loading} error={error} retry={() => void reload()} />;
  if (!rows.length) return null;
  return <>
    <ManageRow icon={ManageIcons.history} title="History" value={rows.length === 1 ? '1 month' : `${rows.length} months`} onPress={() => setExpanded(true)} />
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
