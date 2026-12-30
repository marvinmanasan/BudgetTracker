import { memo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useBulsaLook } from '../hooks/use-bulsa-theme';
import { useResponsive } from '../hooks/use-responsive';
import { formatCentavos } from '../lib/money';
import { recordText, shortDate } from '../lib/savings-screen';
import { withInteractionSound } from '../services/feedback';
import type { SavingsContribution } from '../storage/savings';
import { useUI } from './bulsa-form';
import { BulsaSymbol } from './bulsa-symbol';
import { Icons } from './bulsa-ui';
import { SoftButton } from './monthly-limit-notice';

const FIRST = 5;

/** The records of one goal, the newest first. Without onEdit and onDelete they can only be read. */
export const SavingsHistory = memo(function SavingsHistory({ title = '', records, startedOn, today, disabled = false, onEdit, onDelete }: {
  /** Names the goal where the screen shows more than one. */
  title?: string;
  records: SavingsContribution[]; today: string;
  /** Set for an ipon without a weekly amount: its weeks come from the dates. */
  startedOn?: string | null;
  disabled?: boolean;
  onEdit?: (record: SavingsContribution) => void; onDelete?: (record: SavingsContribution) => void;
}) {
  const ui = useUI();
  const { colors: C } = useBulsaLook();
  const { fontScale } = useResponsive();
  // One coin a day makes a long list, and the ipon card comes after it.
  const [all, setAll] = useState(false);
  const shown = all ? records : records.slice(0, FIRST);
  const iconButton = (label: string, icon: typeof Icons.edit, tint: string, onPress: () => void) => <Pressable accessibilityRole="button" accessibilityLabel={label}
    accessibilityState={{ disabled }} disabled={disabled} onPress={withInteractionSound(onPress)}
    style={({ pressed }) => ({ minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', opacity: pressed || disabled ? 0.65 : 1 })}>
    <BulsaSymbol name={icon} size={20} tintColor={tint} accessible={false} />
  </Pressable>;
  return <View style={{ gap: 12, marginTop: 8 }}>
    <View>
      <Text accessibilityRole="header" style={ui.heading}>History</Text>
      {!!title && <Text style={ui.caption}>{title}</Text>}
    </View>
    {!records.length ? <Text style={ui.caption}>No savings recorded yet.</Text> : <View style={[ui.card, { gap: 0, paddingVertical: 0, paddingRight: 6 }]}>
      {shown.map((record, at) => {
        const day = shortDate(record.date, today), amount = formatCentavos(record.amountCentavos), { week, note } = recordText(record, startedOn);
        const name = week ? `${week}, ${day}` : day;
        return <View key={record.id} style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', paddingVertical: 4, borderTopWidth: at ? 1 : 0, borderColor: C.track }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            {fontScale > 1.3 ? <>
              <Text style={[ui.body, { color: C.muted }]}>{week ? `${week} · ` : ''}{day}</Text>
              <Text numberOfLines={1} adjustsFontSizeToFit style={[ui.body, { fontWeight: '600' }]}>{amount}</Text>
            </> : <Text style={ui.body}><Text style={{ color: C.muted }}>{week ? `${week} · ` : ''}{day} · </Text><Text style={{ fontWeight: '600' }}>{amount}</Text></Text>}
            {!!note && <Text style={ui.caption}>{note}</Text>}
          </View>
          {!!onEdit && iconButton(`Edit ${name} savings, ${amount}`, Icons.edit, C.accent, () => onEdit(record))}
          {!!onDelete && iconButton(`Delete ${name} savings, ${amount}`, Icons.trash, C.warning, () => onDelete(record))}
        </View>;
      })}
    </View>}
    {records.length > shown.length && <SoftButton title={`Show All ${records.length} Records`} onPress={() => setAll(true)} />}
  </View>;
});
