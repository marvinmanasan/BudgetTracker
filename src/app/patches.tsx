import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ReadState, useUI } from '@/components/bulsa-form';
import { BulsaScreen } from '@/components/bulsa-screen';
import { ChosenPocket } from '@/components/chosen-pocket';
import { BanigCard, FabricPicker } from '@/components/fabric-picker';
import { FirstPatch, PatchCollection } from '@/components/patch-collection';
import { ScreenTop } from '@/components/screen-top';
import { pocketLook } from '@/constants/fabrics';
import { useBulsaTheme } from '@/hooks/use-bulsa-theme';
import { useEarnedPatches, usePatchFacts } from '@/hooks/use-patches';
import { useResponsive } from '@/hooks/use-responsive';
import { banigText, patchesToBanig } from '@/lib/patches';
import type { PocketFabric } from '@/types/daily';

// The pocket's fabric and the patch collection.
export default function Patches() {
  const ui = useUI();
  const { dark, preferences, save, saving } = useBulsaTheme();
  const { contentWidth } = useResponsive();
  const { earned, error, reload, sew, sewing, sewError } = useEarnedPatches();
  const { facts, today } = usePatchFacts();
  const style = preferences.themeStyle, saved = preferences.pocketFabrics?.[style] ?? 'theme';
  // The pocket changes with the tap; the setting is saved next.
  const [wanted, setWanted] = useState<PocketFabric | null>(null);
  const [asked, setAsked] = useState(false), [saveError, setSaveError] = useState('');
  const fabric = wanted ?? saved, look = pocketLook(fabric, style, dark);
  const left = earned ? patchesToBanig(earned) : null;
  // Open from the start: the card has nothing more to say.
  const [wasOpen, setWasOpen] = useState<boolean | null>(null);
  if (wasOpen === null && left !== null) setWasOpen(left === 0);

  const choose = async (next: PocketFabric) => {
    if (wanted) return;
    setWanted(next); setAsked(false); setSaveError('');
    const done = await save({ pocketFabrics: { ...preferences.pocketFabrics, [style]: next } });
    setWanted(null);
    if (!done) setSaveError('Could not change the fabric. Try again.');
  };
  const onSew = useCallback((id: Parameters<typeof sew>[0]) => { void sew(id); }, [sew]);

  return <BulsaScreen header={<ScreenTop title="Patches and fabrics" />}>
    <View accessible accessibilityRole="image" accessibilityLabel={`Your pocket, ${look.name}`}><ChosenPocket look={look} width={contentWidth} height={120} /></View>
    <View style={styles.part}>
      <Text accessibilityRole="header" style={ui.heading}>Fabric</Text>
      <View style={[ui.card, styles.fabrics]}>
        <FabricPicker value={fabric} banigLeft={left ?? 0} disabled={(saving && !wanted) || left === null} onChoose={next => void choose(next)} onLocked={() => { setAsked(true); setSaveError(''); }} />
        <Text accessibilityLiveRegion="polite" style={saveError ? ui.error : ui.caption}>{saveError || (asked && left && earned ? `${banigText(earned)}.` : `${look.name} is on your pocket.`)}</Text>
      </View>
    </View>
    {!earned ? <ReadState loading={!error} error={error} retry={() => void reload()} /> : <>
      {!wasOpen && <BanigCard left={left ?? 0} />}
      {earned.length ? <View style={styles.part}>
        <Text accessibilityRole="header" style={ui.heading}>Patches</Text>
        <PatchCollection earned={earned} facts={facts} today={today} sewing={sewing} onSew={onSew} />
        {!!sewError && <Text accessibilityLiveRegion="polite" style={ui.error}>{sewError}</Text>}
        <Text style={ui.caption}>A sewn patch stays, even if a record is removed later.</Text>
      </View> : <FirstPatch facts={facts} />}
    </>}
  </BulsaScreen>;
}
const styles = StyleSheet.create({ fabrics: { gap: 12 }, part: { gap: 10 } });
