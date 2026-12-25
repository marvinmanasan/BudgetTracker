import { memo, useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useBulsaLook } from '../hooks/use-bulsa-theme';
import { useResponsive } from '../hooks/use-responsive';
import { displayDate } from '../lib/display-date';
import { patchProgress, seasonText, shownPatches, type Patch, type PatchFacts } from '../lib/patches';
import { estimateTextWidth, fitColumns } from '../lib/responsive';
import type { EarnedPatch, PatchId } from '../types/daily';
import { friendlyDate } from './bulsa-ui';
import { useUI } from './bulsa-form';
import { PatchPlace } from './patch-art';
import { PatchCell, type PatchState } from './patch-cell';
import { PatchPanel, usePanelLook } from './patch-panel';

export const patchState = (id: PatchId, earned: readonly EarnedPatch[], sewing: PatchId | null): PatchState => {
  const patch = earned.find(item => item.patchId === id);
  return !patch ? 'place' : patch.sewnOn || sewing === id ? 'sewn' : 'loose';
};
/** "Dec 8". The day itself, also when it is today: a sewn patch keeps its date. */
export const sewnText = (id: PatchId, earned: readonly EarnedPatch[], today: string) => {
  const sewnOn = earned.find(item => item.patchId === id)?.sewnOn ?? today;
  // Another day of the same year as "today" keeps the short form.
  return friendlyDate(displayDate(sewnOn), `${today.slice(0, 4)}-00-00`);
};

/** Patches that were loose while the screen was open: only these can move. */
export function useMovingPatches(earned: readonly EarnedPatch[]) {
  const [moving, setMoving] = useState<readonly PatchId[]>([]);
  const loose = earned.filter(patch => !patch.sewnOn && !moving.includes(patch.patchId)).map(patch => patch.patchId);
  if (loose.length) setMoving([...moving, ...loose]);
  return moving;
}

const inRows = (patches: readonly Patch[], columns: number) => Array.from({ length: Math.ceil(patches.length / columns) }, (_, at) => patches.slice(at * columns, (at + 1) * columns));
function rowsOf(patches: readonly Patch[], columns: number): Patch[][] {
  // Three across: the all-year patches, as drawn, and the seasons on their own row.
  if (columns === 3) return [...inRows(patches.filter(patch => !patch.months), 3), patches.filter(patch => patch.months)];
  return inRows(patches, columns);
}

/** Every patch on one cloth. */
export const PatchCollection = memo(function PatchCollection({ earned, facts, today, sewing, onSew }: {
  earned: readonly EarnedPatch[]; facts: PatchFacts | null; today: string; sewing: PatchId | null; onSew: (id: PatchId) => void;
}) {
  const look = usePanelLook(), moving = useMovingPatches(earned);
  const { contentWidth, fontScale } = useResponsive();
  const [asked, setAsked] = useState<PatchId | null>(null);
  const ask = useCallback((id: PatchId) => setAsked(now => now === id ? null : id), []);
  const available = contentWidth - 32;
  const columns = fitColumns({ available, gap: 8, max: 3, minItemWidth: estimateTextWidth('Saranggola', 14, fontScale) });
  const size = Math.min(88, Math.floor((available - 16) / 3));
  return <PatchPanel style={styles.rows}>
    {rowsOf(shownPatches(earned), columns).map(row => <View key={row[0].id} style={[styles.row, row.length === 2 && styles.pair]}>
      {row.map(patch => {
        const state = patchState(patch.id, earned, sewing), place = state === 'place', telling = place && asked === patch.id;
        const progress = place && facts ? patchProgress(patch.id, facts, today) : '';
        const whole = `${patch.rule} ${progress}`.trim();
        return <View key={patch.id} style={styles.item}>
          <PatchCell patch={patch} state={state} moving={moving.includes(patch.id)} size={size} look={look} expanded={place ? telling : undefined} onSew={onSew} onPress={place ? ask : undefined}
            label={whole} text={state === 'sewn' ? sewnText(patch.id, earned, today) : telling ? whole : seasonText(patch.id, today) || progress} />
        </View>;
      })}
    </View>)}
  </PatchPanel>;
});

const STREAK = 7;
/** Before the first patch: the nearest one large, the others as a list with their rules. */
export function FirstPatch({ facts }: { facts: PatchFacts | null }) {
  const { colors: C } = useBulsaLook();
  const ui = useUI(), look = usePanelLook(), { fontScale } = useResponsive();
  const [first, ...others] = shownPatches([]);
  const sewn = Math.min(facts?.streaks.current ?? 0, STREAK - 1), left = STREAK - sewn;
  const rule = first.rule.replace(/\.$/, '');
  return <>
    <View style={styles.part}>
      <Text accessibilityRole="header" style={ui.heading}>Your First Patch</Text>
      <PatchPanel>
        <View accessible accessibilityLabel={`${first.name}. ${rule}, ${left} to go`} style={[styles.first, fontScale > 1.3 && styles.stacked]}>
          <PatchPlace id={first.id} size={88} color={look.muted} />
          <View style={[styles.firstWords, fontScale > 1.3 && styles.wide]}>
            <View>
              <Text style={[styles.big, { color: look.text }]}>{first.name}</Text>
              <Text style={[styles.small, { color: look.muted }]}>{`${rule}, ${left} to go`}</Text>
            </View>
            <View style={styles.stitches}>{Array.from({ length: STREAK }, (_, at) => at < sewn
              ? <View key={at} style={[styles.stitch, styles.sewn, { backgroundColor: look.thread }]}><View style={styles.light} /></View>
              : <View key={at} style={[styles.stitch, { backgroundColor: look.muted, opacity: 0.32 }]} />)}</View>
          </View>
        </View>
      </PatchPanel>
    </View>
    <View style={styles.part}>
      <Text accessibilityRole="header" style={ui.heading}>More to Earn</Text>
      <View style={[ui.card, styles.list]}>
        {others.map((patch, at) => <View key={patch.id} accessible accessibilityLabel={`${patch.name}. ${patch.rule}`} style={styles.line}>
          <PatchPlace id={patch.id} size={48} color={look.muted} face={look.face} />
          <View style={styles.lineWords}>
            {at > 0 && <View style={[styles.between, { backgroundColor: C.track }]} />}
            <Text style={[styles.big, { color: C.text }]}>{patch.name}</Text>
            <Text style={[styles.small, { color: C.muted }]}>{patch.rule.replace(/\.$/, '')}</Text>
          </View>
        </View>)}
      </View>
    </View>
  </>;
}

const styles = StyleSheet.create({
  rows: { gap: 20 },
  row: { flexDirection: 'row', gap: 8 },
  pair: { gap: 10 },
  item: { flex: 1, minWidth: 0 },
  part: { gap: 16, marginTop: 8 },
  first: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  stacked: { flexDirection: 'column' },
  firstWords: { flex: 1, minWidth: 0, gap: 12 },
  wide: { flex: 0, alignSelf: 'stretch' },
  big: { fontSize: 16, lineHeight: 24, fontWeight: '600' },
  small: { fontSize: 14, lineHeight: 20 },
  stitches: { flexDirection: 'row', gap: 6, paddingVertical: 2 },
  stitch: { flex: 1, height: 6, borderRadius: 3 },
  light: { position: 'absolute', left: 3, right: 3, top: 1, height: 1.5, borderRadius: 0.75, backgroundColor: 'rgba(255,255,255,0.4)' },
  sewn: { boxShadow: '0px 1.5px 0px rgba(0,0,0,0.38)' },
  list: { gap: 0, paddingVertical: 0, paddingHorizontal: 16 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  between: { position: 'absolute', left: 0, right: 0, top: 0, height: 1 },
  lineWords: { flex: 1, minHeight: 72, paddingVertical: 12, justifyContent: 'center' },
});
