import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { CARD_PADDING } from '../constants/shape';
import { useCurrentDate } from '../hooks/use-current-date';
import { useEarnedPatches } from '../hooks/use-patches';
import { useResponsive } from '../hooks/use-responsive';
import { useSafeRouter } from '../hooks/use-safe-router';
import { nextSeasons, PATCHES, seasonText, shownPatches } from '../lib/patches';
import type { EarnedPatch, PatchId } from '../types/daily';
import { useUI } from './bulsa-form';
import { DoorRow, ManageCard } from './manage-row';
import { DailyIcons, EndLink, SectionTop } from './overview-parts';
import { PatchCell } from './patch-cell';
import { patchState, sewnText, useMovingPatches } from './patch-collection';
import { PatchPanel, usePanelLook } from './patch-panel';

const SHOWN = 3;

/** Three: loose ones first (also when sewn during this visit), then the newest sewn ones, in the order of the collection. Seasonal ones that can be earned next fill the rest. */
export function budgetPatches(earned: readonly EarnedPatch[], keep: readonly PatchId[], today: string): PatchId[] {
  const newest = [...earned].sort((a, b) => (b.sewnOn ?? '').localeCompare(a.sewnOn ?? ''));
  const loose = newest.filter(patch => !patch.sewnOn || keep.includes(patch.patchId));
  const chosen = new Set([...new Set([...loose, ...newest].map(patch => patch.patchId))].slice(0, SHOWN));
  const next = nextSeasons(today).filter(id => !earned.some(patch => patch.patchId === id)).slice(0, SHOWN - chosen.size);
  return [...PATCHES.filter(patch => chosen.has(patch.id)).map(patch => patch.id), ...next];
}

/** The patches on the Budgets tab, where a new one lies loose until it is sewn. Before the first one, how to earn it. Pocket fabrics open from here too. */
export function BudgetPatches() {
  const { earned, sew, sewing, sewError } = useEarnedPatches();
  // Each visit starts again, so a patch sewn on an earlier one gives its place to a loose one.
  const [visit, setVisit] = useState(0);
  useFocusEffect(useCallback(() => () => setVisit(now => now + 1), []));
  if (!earned) return null;
  if (!earned.length) return <FirstPatchDoor />;
  return <Patches key={visit} earned={earned} sewing={sewing} error={sewError} onSew={sew} />;
}

function FirstPatchDoor() {
  const router = useSafeRouter(), rule = shownPatches([])[0].rule.replace(/\.$/, ''), open = () => router.push('/patches');
  return <View style={styles.part}>
    <SectionTop title="Patches and fabrics"><EndLink title="See all" accessibilityLabel="See all patches and fabrics" onPress={open} /></SectionTop>
    <ManageCard><DoorRow icon={{ ...DailyIcons.patches, hue: 'plum' }} title="Earn your first patch" text={rule} spoken={`Earn your first patch. ${rule}`} onPress={open} /></ManageCard>
  </View>;
}

function Patches({ earned, sewing, error, onSew }: { earned: EarnedPatch[]; sewing: PatchId | null; error: string; onSew: (id: PatchId) => void }) {
  const ui = useUI(), router = useSafeRouter(), look = usePanelLook(), today = useCurrentDate();
  const { contentWidth, fontScale } = useResponsive();
  const moving = useMovingPatches(earned);
  const shown = budgetPatches(earned, moving, today);
  const openAll = useCallback(() => router.push('/patches'), [router]);
  const size = Math.min(88, Math.floor((contentWidth - 2 * CARD_PADDING - 16) / 3));
  return <View style={styles.part}>
    <SectionTop title="Patches and fabrics"><EndLink title="See all" accessibilityLabel="See all patches and fabrics" onPress={openAll} /></SectionTop>
    <PatchPanel style={[styles.row, fontScale > 1.3 && styles.stacked]}>
      {shown.map(id => {
        const patch = PATCHES.find(item => item.id === id)!, state = patchState(id, earned, sewing);
        return <View key={id} style={fontScale > 1.3 ? null : styles.item}>
          <PatchCell patch={patch} state={state} moving={moving.includes(id)} size={size} look={look} onSew={onSew} onPress={openAll} text={state === 'place' ? seasonText(id, today) : sewnText(id, earned, today)} />
        </View>;
      })}
    </PatchPanel>
    {!!error && <Text accessibilityLiveRegion="polite" style={ui.error}>{error}</Text>}
  </View>;
}

const styles = StyleSheet.create({
  part: { gap: 10 },
  row: { flexDirection: 'row', gap: 8, paddingVertical: CARD_PADDING },
  stacked: { flexDirection: 'column', gap: 20 },
  item: { flex: 1, minWidth: 0 },
});
