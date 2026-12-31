import { type ComponentRef, useCallback, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { BackButton, ReadState, useUI } from '../components/bulsa-form';
import { ScreenTop } from '../components/screen-top';
import { BulsaScreen } from '../components/bulsa-screen';
import { BulsaSymbol } from '../components/bulsa-symbol';
import { IconTile, walletIdIcon, type SymbolName } from '../components/bulsa-ui';
import type { BulsaColors } from '../constants/bulsa';
import { useBulsaStyles, useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useFitScale } from '@/hooks/use-fit';
import { useLedger } from '../hooks/use-ledger';
import { useFocusEffect } from 'expo-router';
import { feedback } from '../services/feedback';
import { cashWalletId } from '../lib/wallet-order';
import { floatShadow } from '../constants/raised';
import { SHAPE } from '../constants/shape';

// Six-dot drag handle (local until the shared Icons set has one).
const TILE = 44;
const gripIcon: SymbolName = { ios: 'line.3.horizontal', android: 'drag_indicator', web: 'drag_indicator' };

// Arrange Wallets: Back, title and Done on top, one white list card,
// each row = position, wallet icon tile, name and a drag handle. The lifted row uses the selected style.
export default function ArrangeWallets() {
  const ui = useUI();
  const { balances, loading, error, reload } = useLedger();
  const { colors: C, save, saving, error: saveError } = useBulsaTheme();
  const styles = useBulsaStyles(createStyles);
  const wallets = balances?.wallets ?? [];
  const visible = useMemo(() => balances?.wallets.filter(w => !w.hidden) ?? [], [balances]);
  const { fontScale } = useWindowDimensions(), scale = useFitScale();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const viewport = useRef<ComponentRef<typeof View>>(null);
  const bounds = useRef(new Map<string, { y: number; height: number }>());
  const offset = useRef(0);
  const contentHeight = useRef(0);
  const frame = useRef<number | null>(null);
  type Drag = { id: string; start: number; pointer: number; scrollStart: number; top?: number; height?: number };
  const active = useRef<Drag | null>(null);
  const [preview, setPreview] = useState<{ id: string; from: number; to: number; dy: number; height: number } | null>(null);
  const cancel = useCallback(() => {
    active.current = null;
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
    setPreview(null);
  }, []);
  useFocusEffect(useCallback(() => cancel, [cancel]));
  async function move(from: number, to: number) {
    const wallet = visible[from];
    if (saving || from === to || !wallet || !visible[to] || wallet.id === cashWalletId || visible[to].id === cashWalletId) return;
    const reordered = visible.map(w => w.id);
    reordered.splice(from, 1);
    reordered.splice(to, 0, wallet.id);
    let next = 0;
    const order = wallets.map(w => w.hidden ? w.id : reordered[next++]);
    if (await save({ walletOrder: order })) {
      feedback('success');
      AccessibilityInfo.announceForAccessibility(`${wallet.name} is now ${to + 1} of ${visible.length}.`);
    }
  }
  function placement(drag: Drag) {
    const from = visible.findIndex(w => w.id === drag.id);
    const row = bounds.current.get(drag.id);
    if (!row || from < 0) return null;
    const dy = drag.pointer - drag.start + offset.current - drag.scrollStart;
    const center = row.y + row.height / 2 + dy;
    let to = 0;
    for (const w of visible) {
      const other = bounds.current.get(w.id);
      if (w.id !== drag.id && (w.id === cashWalletId || (other && center > other.y + other.height / 2))) to++;
    }
    return { id: drag.id, from, to, dy, height: row.height };
  }
  function startDrag(id: string, pageY: number) {
    if (saving || active.current) return;
    const drag: Drag = { id, start: pageY, pointer: pageY, scrollStart: offset.current };
    active.current = drag;
    setPreview(placement(drag));
    viewport.current?.measureInWindow((_x, y, _w, h) => { drag.top = y / scale; drag.height = h / scale; });
    function trackEdge() {
      if (active.current !== drag) return;
      if (drag.top !== undefined && drag.height) {
        const y = drag.pointer - drag.top;
        const delta = y < 40 ? -7 : y > drag.height - 40 ? 7 : 0;
        const limit = Math.max(0, contentHeight.current - drag.height);
        const next = Math.min(limit, Math.max(0, offset.current + delta));
        if (next !== offset.current) {
          offset.current = next;
          scroll.current?.scrollTo({ y: next, animated: false });
          setPreview(placement(drag));
        }
      }
      frame.current = requestAnimationFrame(trackEdge);
    }
    frame.current = requestAnimationFrame(trackEdge);
  }
  return <BulsaScreen scrollable={false} header={<ScreenTop title="Arrange Wallets" disabled={saving}>
    <BackButton title="Done" disabled={saving} />
  </ScreenTop>}>
    <Text style={ui.body}>Drag the handle beside a wallet up or down. Lift your finger to save its place.</Text>
    {loading || error ? <ReadState loading={loading} error={error} retry={() => void reload()} /> :
      <View ref={viewport} collapsable={false} style={styles.viewport}>
      <ScrollView ref={scroll} scrollEnabled={!preview} scrollEventThrottle={16}
        onScroll={event => { if (!active.current) offset.current = event.nativeEvent.contentOffset.y; }}
        onContentSizeChange={(_width, height) => { contentHeight.current = height; }} style={styles.scroller} contentContainerStyle={styles.room}>
      <View style={[ui.card, styles.list]}>{visible.map((wallet, index) => {
        const dragging = preview?.id === wallet.id;
        let translateY = 0;
        if (preview) {
          if (dragging) translateY = preview.dy;
          else if (index > preview.from && index <= preview.to) translateY = -preview.height;
          else if (index < preview.from && index >= preview.to) translateY = preview.height;
        }
        return <View key={wallet.id} onLayout={({ nativeEvent: { layout } }) => bounds.current.set(wallet.id, layout)}
          style={[styles.row, { transform: [{ translateY }] }, dragging && styles.dragging]}>
        {index > 0 && !dragging && <View pointerEvents="none" style={[styles.divider, { left: 54 + Math.ceil(TILE * Math.min(1.5, fontScale)) }]} />}
        <View style={styles.identity}>
          <Text style={styles.position}>{index + 1}</Text>
          <IconTile icon={walletIdIcon(wallet.id)} size={TILE} />
          <View style={styles.name}>
            <Text style={styles.walletName}>{wallet.name}</Text>
            {wallet.id === cashWalletId && <Text style={ui.caption}>Always First</Text>}
          </View>
        </View>
        {wallet.id !== cashWalletId && <View accessible accessibilityRole="adjustable"
          accessibilityLabel={`Reorder ${wallet.name}`} accessibilityValue={{ text: `${index + 1} of ${visible.length}` }}
          accessibilityState={{ disabled: saving }}
          accessibilityActions={[
            ...(index > 0 && visible[index - 1].id !== cashWalletId ? [{ name: 'decrement', label: 'Move Up' }] : []),
            ...(index < visible.length - 1 ? [{ name: 'increment', label: 'Move Down' }] : []),
          ]}
          onAccessibilityAction={({ nativeEvent }) => {
            if (nativeEvent.actionName === 'increment') void move(index, index + 1);
            if (nativeEvent.actionName === 'decrement') void move(index, index - 1);
          }}
          onStartShouldSetResponder={() => !saving}
          onResponderGrant={event => startDrag(wallet.id, event.nativeEvent.pageY / scale)}
          onResponderMove={event => {
            if (!active.current) return;
            active.current.pointer = event.nativeEvent.pageY / scale;
            setPreview(placement(active.current));
          }}
          onResponderRelease={event => {
            const drag = active.current;
            if (drag) drag.pointer = event.nativeEvent.pageY / scale;
            const drop = drag && placement(drag);
            cancel();
            if (drop) void move(drop.from, drop.to);
          }}
          onResponderTerminationRequest={() => false} onResponderTerminate={cancel} style={styles.handle}>
          <BulsaSymbol name={gripIcon} size={24} tintColor={C.muted} accessible={false} pointerEvents="none" />
        </View>}
      </View>;
      })}</View></ScrollView></View>}
    {!!saveError && <Text accessibilityLiveRegion="polite" style={ui.error}>{saveError}</Text>}
  </BulsaScreen>;
}

const createStyles = (c: BulsaColors) => StyleSheet.create({
  // Room for the card's edge, which the scrolling area would cut.
  scroller: { marginHorizontal: -8 },
  room: { paddingHorizontal: 8, paddingTop: 2, paddingBottom: 32 },
  // Reaches over the screen's bottom space, so a long list is not cut above it.
  viewport: { flex: 1, marginBottom: -32 },
  list: { padding: 0, paddingVertical: 4, gap: 0 },
  // Every row keeps a 2px border (transparent until lifted) so lifting never changes its measured size.
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', paddingVertical: 8, paddingLeft: 14, paddingRight: 6, columnGap: 8, rowGap: 4, minHeight: 68, borderWidth: 2, borderColor: 'transparent', borderRadius: SHAPE.card },
  // Inset divider: starts under the wallet name, past the position number and icon tile.
  divider: { position: 'absolute', top: -2, left: 98, right: 14, height: 1, backgroundColor: c.track },
  identity: { flexDirection: 'row', flexGrow: 1, flexShrink: 1, flexBasis: 150, minWidth: 0, alignItems: 'center', gap: 12 },
  position: { color: c.muted, fontSize: 14, lineHeight: 20, minWidth: 20, textAlign: 'center', fontVariant: ['tabular-nums'] },
  name: { flex: 1, minWidth: 0 },
  walletName: { color: c.text, fontSize: 16, lineHeight: 24, fontWeight: '600' },
  dragging: { backgroundColor: c.selected, borderColor: c.accent, zIndex: 1, boxShadow: floatShadow(c) },
  handle: { minWidth: 48, minHeight: 48, marginLeft: 'auto', alignItems: 'center', justifyContent: 'center', borderRadius: 24 },
});
