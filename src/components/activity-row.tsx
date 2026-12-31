import { memo } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useBulsaLook } from '../hooks/use-bulsa-theme';
import { useResponsive } from '../hooks/use-responsive';
import type { ActivityRow } from '../lib/activity';
import { formatCentavos } from '../lib/money';
import { stackRecordRow } from '../lib/responsive';
import { ActivityAmount, activityAmountText } from './activity-amount';
import { ADJUSTMENT_ICON } from './activity-filters';
import { BulsaSymbol } from './bulsa-symbol';
import { Icons, IconTile, type SymbolName } from './bulsa-ui';

// Expense and income rows show the wallet (the icon and colour already say the type); others keep their detail.
function rowDetail(item: ActivityRow) {
  return item.type === 'expense' || item.type === 'income' ? item.fields.find(field => field.label === 'Wallet')?.value ?? item.detail : item.detail;
}

// One record. Memoized, with props that stay the same while others are selected or searched for,
// so a tap redraws the tapped row and not every row on the screen.
export const RecordRow = memo(function RecordRow({ item, first, last, selecting, selected, blocked, bare = false, symbolFor, onOpen, onToggle }: {
  item: ActivityRow; first: boolean; last: boolean; selecting: boolean; selected: boolean; blocked: boolean;
  /** Inside a card that is already drawn: no frame, and the wallet alone under the name. */ bare?: boolean;
  symbolFor: (name: string) => SymbolName; onOpen: (key: string) => void; onToggle?: (key: string) => void;
}) {
  const { colors: C } = useBulsaLook();
  const eligible = item.type === 'expense' || item.type === 'income';
  const icon = eligible ? symbolFor(item.title) : item.type === 'transfer' ? Icons.transfer : item.type === 'opening' ? Icons.wallet : ADJUSTMENT_ICON;
  // Normal: one card per day with dividers. Select mode: separate cards, selected = 2px accent.
  // The edge is drawn with borders on each row: a shadow per row would slow long lists down.
  const frame = bare ? undefined : selecting
    ? { borderRadius: 16, borderWidth: selected ? 2 : 1, borderColor: selected ? C.accent : C.ring, backgroundColor: selected ? C.selected : C.surface, paddingHorizontal: selected ? 11 : 12 }
    : { backgroundColor: C.surface, borderColor: C.ring, borderLeftWidth: 1, borderRightWidth: 1, borderTopWidth: first ? 1 : 0, borderBottomWidth: last ? 1 : 0, paddingHorizontal: 15, paddingTop: first ? 4 : 0, paddingBottom: last ? 4 : 0, borderTopLeftRadius: first ? 20 : 0, borderTopRightRadius: first ? 20 : 0, borderBottomLeftRadius: last ? 20 : 0, borderBottomRightRadius: last ? 20 : 0 };
  const { width, fontScale } = useResponsive();
  const stack = stackRecordRow(width, fontScale, selecting, activityAmountText(item).length);
  const lead = <>
    {selecting && (eligible
      ? <View style={{ width: 24, height: 24, borderRadius: 12, borderWidth: selected ? 0 : 2, borderColor: C.muted, backgroundColor: selected ? C.accent : 'transparent', alignItems: 'center', justifyContent: 'center' }}>{selected && <BulsaSymbol name={Icons.check} size={16} tintColor={C.onAccent} accessible={false} />}</View>
      : <View style={{ width: 24 }} />)}
    <IconTile icon={icon} flat />
  </>;
  // The line between two records starts under the text, past the icon tile and its gap.
  const edge = bare ? 0 : 15, inset = edge + (stack ? 0 : Math.ceil(40 * Math.min(1.5, fontScale)) + 12);
  return <View style={frame}>{!selecting && !first && <View style={{ position: 'absolute', top: 0, left: inset, right: edge, height: 1, backgroundColor: C.track }} />}<Pressable
    accessibilityRole={selecting && eligible ? 'checkbox' : 'button'}
    accessibilityLabel={`${item.title}, ${item.detail}, ${item.timeLabel}, ${formatCentavos(item.amount)}`}
    accessibilityState={{ checked: selecting && eligible ? selected : undefined, disabled: blocked || (selecting && !eligible) }}
    accessibilityHint={selecting ? (eligible ? 'Select or deselect this record' : 'Only expenses and income can be selected') : bare ? 'Opens record details.' : 'Opens record details. Touch and hold expenses or income to select.'}
    disabled={blocked || (selecting && !eligible)}
    onLongPress={eligible && onToggle ? () => onToggle(item.key) : undefined}
    onPress={() => { if (selecting) onToggle?.(item.key); else onOpen(item.key); }}
    style={({ pressed }) => ({ minHeight: 64, paddingVertical: selecting && selected ? 9 : 10, flexDirection: stack ? 'column' : 'row', alignItems: stack ? 'stretch' : 'center', gap: stack ? 4 : 12, opacity: pressed || (selecting && !eligible) ? 0.65 : 1 })}
  >
    {stack ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      {lead}
      <View style={{ flex: 1, minWidth: 0, alignItems: 'flex-end' }}><ActivityAmount item={item} plain={selected} wide /></View>
    </View> : lead}
    <View style={stack ? undefined : { flex: 1, minWidth: 0 }}>
      <Text style={{ fontSize: 16, lineHeight: 24, fontWeight: '600', color: C.text }}>{item.title}</Text>
      <Text style={{ fontSize: 14, lineHeight: 20, color: selected ? C.text : C.muted }}>{rowDetail(item)}{!bare && <> · <Text>{item.timeLabel.replace(/^Saved at /, '')}</Text></>}</Text>
    </View>
    {!stack && <ActivityAmount item={item} plain={selected} />}
  </Pressable></View>;
});
