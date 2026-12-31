import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { BulsaButton } from '@/components/bulsa-button';
import { ReadState, useUI } from '@/components/bulsa-form';
import { BulsaScreen, UNDER_BACK } from '@/components/bulsa-screen';
import { BulsaSymbol } from '@/components/bulsa-symbol';
import { Icons } from '@/components/bulsa-ui';
import { ScreenTop } from '@/components/screen-top';
import { SharePictureButton } from '@/components/share-picture-button';
import { EmptyWrapPocket, WrapPocket } from '@/components/wrap-pocket';
import { WrapReceipt } from '@/components/wrap-receipt';
import { buttonShadow } from '@/constants/raised';
import { noSpendResource, patchesResource } from '@/hooks/daily-store';
import { ledgerResource } from '@/hooks/ledger-store';
import { useSharedResource } from '@/hooks/shared-data';
import { useBulsaTheme } from '@/hooks/use-bulsa-theme';
import { useCurrentDate } from '@/hooks/use-current-date';
import { useResponsive } from '@/hooks/use-responsive';
import { savingsResource } from '@/hooks/use-savings';
import { useThreadIndex } from '@/hooks/use-thread';
import { monthWrap, openedWrap, wrapLines, wrapMonths, wrapShortcutText, type MonthWrap } from '@/lib/month-wrap';
import { PATCHES } from '@/lib/patches';
import { monthThread } from '@/lib/thread';
import { feedback, interactionSound } from '@/services/feedback';
import { clearSharedPictures, sharePicture } from '@/services/share-picture';

// Last month's receipt, pulled out of the pocket. Its amounts always start hidden.
export default function MonthWrapScreen() {
  const ui = useUI();
  const today = useCurrentDate(), { contentWidth } = useResponsive();
  const { month: asked } = useLocalSearchParams<{ month?: string }>();
  const { preferences, save } = useBulsaTheme();
  const ledger = useSharedResource(ledgerResource), savings = useSharedResource(savingsResource);
  const noSpend = useSharedResource(noSpendResource), patches = useSharedResource(patchesResource);
  const data = ledger.data, saved = savings.data, days = noSpend.data, earned = patches.data;
  const months = useMemo(() => data && saved && days ? wrapMonths({ data, contributions: saved.contributions, noSpendDays: days, today }) : null, [data, saved, days, today]);
  const thread = useThreadIndex();
  const [chosen, setChosen] = useState(asked);
  const month = months ? chosen && months.includes(chosen) ? chosen : months[0] : undefined;
  const wrap = useMemo(() => {
    if (!month || !data || !saved || !thread || !earned) return null;
    const { sewn, stars } = monthThread(thread, month, today);
    try {
      return monthWrap({
        month, data, contributions: saved.contributions, daysSewn: sewn, starDays: stars,
        newPatches: PATCHES.filter(patch => earned.some(item => item.patchId === patch.id && item.earnedOn.startsWith(month + '-'))).map(patch => patch.name),
      });
    } catch { return 'error' as const; }
  }, [month, data, saved, thread, earned, today]);

  // Opened once: the shortcut stops announcing it. Saved when the slide is over, because every saved setting redraws the app.
  const opened = month && wrap && wrap !== 'error' ? openedWrap(preferences.lastWrapOpened ?? null, month) : null;
  const latest = useRef(save);
  useEffect(() => { latest.current = save; });
  const isNew = !!opened && opened !== preferences.lastWrapOpened;
  useEffect(() => {
    if (!opened || !isNew) return;
    const keep = () => { void latest.current({ lastWrapOpened: opened }); };
    let left = true;
    const timer = setTimeout(() => { left = false; keep(); }, 900);
    // Closed before that: it was opened all the same.
    return () => { clearTimeout(timer); if (left) keep(); };
  }, [opened, isNew]);
  useEffect(clearSharedPictures, []);

  const failed = [ledger, savings, noSpend, patches].find(part => part.error);
  if (!months || !earned || !thread || wrap === 'error') return <BulsaScreen header={<ScreenTop title="Month wrap" />}>
    <ReadState loading={!failed && wrap !== 'error'} error={failed?.error ?? 'Could not add up this month.'} retry={() => { void ledger.reload(); void savings.reload(); void noSpend.reload(); void patches.reload(); }} />
  </BulsaScreen>;
  if (!wrap) return <BulsaScreen header={<ScreenTop title="Month wrap" />}>
    <EmptyWrapPocket width={contentWidth} word={wrapShortcutText([], today, null)} />
    <Text style={ui.body}>On the first day of each month, last month’s receipt waits in this pocket.</Text>
  </BulsaScreen>;
  const at = months.indexOf(wrap.month);
  return <Wrap key={wrap.month} wrap={wrap} withYear={wrap.month.slice(0, 4) !== months[0].slice(0, 4)}
    earlier={months[at + 1]} later={months[at - 1]} onMonth={setChosen} />;
}

const EARLIER = { ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' } as const;
const LATER = { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' } as const;

function Wrap({ wrap, withYear, earlier, later, onMonth }: { wrap: MonthWrap; withYear: boolean; earlier?: string; later?: string; onMonth: (month: string) => void }) {
  const ui = useUI();
  const { colors: C, preferences } = useBulsaTheme();
  const { contentWidth, fontScale, screenPadding } = useResponsive();
  const [open, setOpen] = useState(true), [hidden, setHidden] = useState(true);
  // The picture is taken from this very receipt. While that happens, nothing on it can change.
  const receipt = useRef<ComponentRef<typeof View>>(null);
  const [sharing, setSharing] = useState(false), [error, setError] = useState('');
  const lines = useMemo(() => wrapLines(wrap, hidden), [wrap, hidden]);
  const name = wrap.title.split(' ')[0];

  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const busy = useRef(false);
  async function share() {
    if (busy.current) return;
    busy.current = true;
    setSharing(true); setError('');
    // Two frames, so the backdrop and the last change of the amounts are drawn.
    await new Promise<void>(done => requestAnimationFrame(() => requestAnimationFrame(() => done())));
    try { if (alive.current) await sharePicture(receipt, `Bulsa-${wrap.title.replace(' ', '-')}`); }
    catch (cause) { feedback('error'); if (alive.current) setError(cause instanceof Error ? cause.message : 'Could not share the picture.'); }
    finally { busy.current = false; if (alive.current) setSharing(false); }
  }
  const arrow = (to: string | undefined, label: string, icon: typeof EARLIER | typeof LATER) => <Pressable accessibilityRole="button" accessibilityLabel={label}
    accessibilityState={{ disabled: !to || sharing }} disabled={!to || sharing} onPress={() => { interactionSound('selection'); if (to) onMonth(to); }}
    style={({ pressed }) => [styles.arrow, { backgroundColor: C.button, boxShadow: buttonShadow(C) }, !to && styles.off, pressed && styles.pressed]}><BulsaSymbol name={icon} size={24} tintColor={C.text} accessible={false} /></Pressable>;

  // Side by side while both labels fit on one line.
  const stack = fontScale > 1.15 || contentWidth < 300, half = stack ? null : styles.half;
  // On a small phone the words need the room of the icon.
  const eye = !stack && contentWidth < 340 ? undefined : hidden ? Icons.show : Icons.hide;
  // Nothing divides the buttons from the page here, so they stand below their own scrolling part.
  return <BulsaScreen scrollable={false} header={<ScreenTop title="Month wrap" />}>
    <ScrollView showsVerticalScrollIndicator={false} style={[styles.scroll, { marginHorizontal: -screenPadding }]} contentContainerStyle={[styles.content, { paddingHorizontal: screenPadding }]}>
      <View style={styles.head}>
        <Text accessibilityRole="header" style={[ui.heading, styles.title]}>Your {withYear ? wrap.title : name}</Text>
        {(!!earlier || !!later) && <View style={styles.arrows}>{arrow(earlier, 'Earlier month', EARLIER)}{arrow(later, 'Later month', LATER)}</View>}
      </View>
      <WrapPocket width={contentWidth} open={open} word={open ? 'Tuck It Back' : `Open ${name}`} label={open ? `Tuck ${name} back` : `Open ${name}`} disabled={sharing} onPress={() => setOpen(!open)}>
        <WrapReceipt ref={receipt} title={wrap.title} lines={lines} width={contentWidth} style={preferences.themeStyle} font={C.font} backdrop={sharing ? C.background : undefined} />
      </WrapPocket>
      <Text style={ui.caption}>Share Picture shares exactly what is on this screen.</Text>
    </ScrollView>
    <View style={styles.footer}>
      {!!error && <Text accessibilityLiveRegion="polite" style={ui.error}>{error}</Text>}
      <View style={[styles.buttons, stack && styles.stacked]}>
        <View style={half}><BulsaButton secondary title={hidden ? 'Show Amounts' : 'Hide Amounts'} icon={eye} disabled={sharing || !open} onPress={() => setHidden(!hidden)} /></View>
        <View style={half}><SharePictureButton disabled={sharing || !open} onPress={() => void share()} /></View>
      </View>
    </View>
  </BulsaScreen>;
}

const styles = StyleSheet.create({
  scroll: { flex: 1, marginTop: -UNDER_BACK },
  content: { paddingTop: UNDER_BACK, paddingBottom: 32, gap: 16 },
  footer: { paddingTop: 8, marginBottom: -8, gap: 12 },
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  title: { flexShrink: 1 },
  arrows: { flexDirection: 'row', gap: 10, marginLeft: 'auto' },
  arrow: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  off: { opacity: 0.35 },
  pressed: { opacity: 0.65 },
  buttons: { flexDirection: 'row', gap: 10 },
  stacked: { flexDirection: 'column' },
  half: { flex: 1 },
});
