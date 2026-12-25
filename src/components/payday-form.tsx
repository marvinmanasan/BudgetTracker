import { useCanGoBack, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { BackHandler, Platform, Pressable, Text, TextInput, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { displayText } from '../constants/type';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useCurrentDate } from '../hooks/use-current-date';
import { useDiscardGuard } from '../hooks/use-discard-guard';
import { useSaveAction } from '../hooks/use-ledger';
import { CADENCE_NAMES, clearPayday, paydayPreview, savePayday } from '../hooks/use-payday';
import { useResponsive } from '../hooks/use-responsive';
import { useSafeRouter } from '../hooks/use-safe-router';
import { shortPesos } from '../lib/alkansya';
import { longDay, shortDay } from '../lib/day-names';
import { displayDate, parseDisplayDate } from '../lib/display-date';
import { centavosInput } from '../lib/editing';
import { parseBalance } from '../lib/form-money';
import { DEFAULT_LOW_PER_DAY_CENTAVOS, nextPayday } from '../lib/payday';
import { feedback, typingSound, withInteractionSound } from '../services/feedback';
import { PAYDAY_CADENCES, type PaydayCadence, type PaydayPlan } from '../types/daily';
import { BudgetCalendar } from './budget-calendar';
import { BulsaButton } from './bulsa-button';
import { BackButton, useUI } from './bulsa-form';
import { BulsaScreen } from './bulsa-screen';
import { BulsaSymbol } from './bulsa-symbol';
import { Icons } from './bulsa-ui';
import { ConfirmPopup } from './confirm-popup';
import { HeaderDeleteButton } from './header-delete-button';
import { PaydayCard, PaydayDivider, PaydayIcons, PaydayRowText, PaydaySwitch, PaydayTile } from './payday-rows';
import { showSavedMessage } from './saved-toast';

type Draft = { cadence: PaydayCadence; date: string; low: string; showLowFirst: boolean };
/** date is typed and shown as MM-DD-YYYY, like every date field. */
export function paydayDraft(plan: PaydayPlan | null, today: string): Draft {
  return {
    cadence: plan?.cadence ?? 'semimonthly',
    date: displayDate(plan?.anchorDate ?? nextPayday({ cadence: 'semimonthly', anchorDate: today }, today)!),
    low: centavosInput(plan?.lowPerDayCentavos ?? DEFAULT_LOW_PER_DAY_CENTAVOS).replace(/\.00$/, ''), showLowFirst: plan?.showLowFirst ?? true,
  };
}
export function draftPlan(draft: Draft, today: string): PaydayPlan {
  // The 15th and the last day need no known date.
  const anchorDate = draft.cadence === 'semimonthly' ? nextPayday({ cadence: 'semimonthly', anchorDate: today }, today)! : parseDisplayDate(draft.date);
  if (draft.cadence === 'once' && anchorDate < today) throw new Error('Choose today or a later date for your payday.');
  const lowPerDayCentavos = parseBalance(draft.low);
  if (lowPerDayCentavos === null || lowPerDayCentavos < 0) throw new Error('Enter a low amount of zero or more, with up to two decimal places.');
  return { cadence: draft.cadence, anchorDate, lowPerDayCentavos, showLowFirst: draft.showLowFirst };
}

const EASE = Easing.bezier(0.25, 0.1, 0.25, 1), RING = { duration: 160, easing: EASE }, DOT = { duration: 120, easing: EASE }, GROW = { duration: 200, easing: Easing.bezier(0.16, 1, 0.3, 1) };
/** The ring takes its color while the dot grows in. */
function RadioDot({ on }: { on: boolean }) {
  const { colors: C } = useBulsaTheme(), start = on ? 1 : 0;
  const ring = useSharedValue(start), dot = useSharedValue(start), size = useSharedValue(on ? 1 : 0.4);
  useEffect(() => { ring.set(withTiming(on ? 1 : 0, RING)); dot.set(withTiming(on ? 1 : 0, DOT)); size.set(withTiming(on ? 1 : 0.4, GROW)); }, [dot, on, ring, size]);
  const ringLook = useAnimatedStyle(() => ({ opacity: ring.get() })), dotLook = useAnimatedStyle(() => ({ opacity: dot.get(), transform: [{ scale: size.get() }] }));
  const circle = { width: 24, height: 24, borderRadius: 12, borderWidth: 2 } as const;
  return <View pointerEvents="none" accessible={false} style={[circle, { borderColor: C.outline }]}>
    <Animated.View style={[circle, { position: 'absolute', left: -2, top: -2, borderColor: C.accent }, ringLook]} />
    <Animated.View style={[{ position: 'absolute', left: 4, top: 4, width: 12, height: 12, borderRadius: 6, backgroundColor: C.accent }, dotLook]} />
  </View>;
}

export function PaydayForm({ initial }: { initial: PaydayPlan | null }) {
  const router = useSafeRouter(), canGoBack = useCanGoBack(), ui = useUI(), today = useCurrentDate();
  const { colors: C } = useBulsaTheme(), { fontScale } = useResponsive();
  const { busy, error, run, clearError } = useSaveAction();
  // What the form started from. A quiet refresh may change initial, never what was typed.
  const [start] = useState(() => paydayDraft(initial, today)), [draft, setDraft] = useState(start), [isNew] = useState(!initial);
  const [clearing, setClearing] = useState(false);
  const change = (patch: Partial<Draft>) => { setDraft(before => ({ ...before, ...patch })); clearError(); };
  const dirty = draft.cadence !== start.cadence || draft.low !== start.low || draft.showLowFirst !== start.showLowFirst || (draft.cadence !== 'semimonthly' && draft.date !== start.date);
  const { discardPopup, allowLeave } = useDiscardGuard(dirty, { busy });
  useFocusEffect(useCallback(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => busy);
    return () => back.remove();
  }, [busy]));

  const fixed = draft.cadence === 'semimonthly', heading = fixed ? 'Next payday' : draft.cadence === 'once' ? 'Your payday' : 'A payday you know';
  let date: string | null = null, preview = '';
  try {
    date = fixed ? nextPayday({ cadence: 'semimonthly', anchorDate: today }, today) : parseDisplayDate(draft.date);
    preview = paydayPreview({ cadence: draft.cadence, anchorDate: date! }, today).text;
  } catch (cause) { preview = cause instanceof Error ? cause.message : 'Choose a date.'; }
  const low = parseBalance(draft.low), typing = Platform.OS !== 'android';

  // The box grows with the number, which would otherwise scroll out of sight.
  const lowWidth = Math.max(88, 46 + 13 * draft.low.length) * Math.max(1, fontScale);

  function leave(message: string, first: boolean) {
    allowLeave();
    showSavedMessage(message);
    // A new payday shows what it gives per day. A changed one goes back to where it was opened.
    if (first) router.replace('/payday');
    else if (canGoBack) router.back();
    else router.replace('/');
  }
  async function save() {
    if (await run(async () => savePayday(draftPlan(draft, today)))) leave('Payday saved.', isNew || !canGoBack);
  }
  async function clear() {
    if (await run(clearPayday)) { setClearing(false); leave('Payday cleared.', false); }
  }
  const dateRow = (open?: () => void) => <Pressable accessibilityRole={open ? 'button' : undefined} accessibilityLabel={`${heading}, ${date ? `${longDay(date)}, ${date.slice(0, 4)}` : 'not chosen'}. ${preview}`} accessibilityHint={open && 'Opens the calendar'}
    disabled={!open || busy} onPress={open && withInteractionSound(open, 'open')} style={({ pressed }) => ({ minHeight: 72, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 12, opacity: pressed ? 0.65 : 1 })}>
    <PaydayTile icon={PaydayIcons.date} hue="orange" />
    <PaydayRowText title={date ? shortDay(date, '') : 'Choose a date'} text={preview} />
    {open && <BulsaSymbol name={Icons.chevron} size={20} tintColor={C.muted} accessible={false} />}
  </Pressable>;

  return <BulsaScreen header={<View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
    <BackButton disabled={busy} />
    {!isNew && <HeaderDeleteButton accessibilityLabel="Clear payday" accessibilityHint="Opens a confirmation" disabled={busy} onPress={() => { clearError(); setClearing(true); }} />}
  </View>} footer={<View style={{ gap: 12, paddingBottom: 8 }}>
    {!!error && !clearing && <Text accessibilityLiveRegion="polite" style={ui.error}>{error}</Text>}
    <BulsaButton title={busy ? 'Saving…' : 'Save Payday'} disabled={busy} onPress={() => void save()} />
  </View>}>
    <Text accessibilityRole="header" style={ui.title}>Payday</Text>
    <Text accessibilityRole="header" style={ui.heading}>How often</Text>
    <View accessibilityRole="radiogroup" accessibilityLabel="How often" style={[ui.card, { paddingVertical: 4, paddingHorizontal: 16, gap: 0 }]}>
      {PAYDAY_CADENCES.map((cadence, at) => {
        const on = draft.cadence === cadence;
        return <View key={cadence}>
          {at > 0 && <View style={{ height: 1, marginBottom: -1, marginLeft: 36, backgroundColor: C.track }} />}
          <Pressable accessibilityRole="radio" accessibilityLabel={CADENCE_NAMES[cadence]} accessibilityState={{ checked: on, disabled: busy }} disabled={busy}
            onPress={() => { if (!on) { feedback('selection'); change({ cadence }); } }} style={({ pressed }) => ({ minHeight: 52, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12, opacity: pressed ? 0.75 : 1 })}>
            <RadioDot on={on} />
            <Text style={[ui.body, { flex: 1, fontWeight: '500' }]}>{CADENCE_NAMES[cadence]}</Text>
          </Pressable>
        </View>;
      })}
    </View>

    <Text accessibilityRole="header" style={[ui.heading, { marginTop: 8 }]}>{heading}</Text>
    <PaydayCard>
      {fixed ? dateRow() : <BudgetCalendar label={heading} value={draft.date} onChange={value => change({ date: value })} disabled={busy} renderTrigger={open => dateRow(typing ? undefined : open)} />}
      {/* Phones without the calendar type the date, as in every other form. */}
      {typing && !fixed && <TextInput accessibilityLabel={`${heading} (MM-DD-YYYY)`} value={draft.date} onChangeText={text => { typingSound(draft.date, text); change({ date: text }); }} editable={!busy} placeholder="MM-DD-YYYY" placeholderTextColor={C.muted}
        keyboardType="numbers-and-punctuation" style={[ui.input, { marginBottom: 12 }]} />}
    </PaydayCard>

    <Text accessibilityRole="header" style={[ui.heading, { marginTop: 8 }]}>Petsa de peligro</Text>
    <PaydayCard>
      <View style={{ minHeight: 72, paddingVertical: 12, flexDirection: fontScale > 1.3 ? 'column' : 'row', alignItems: fontScale > 1.3 ? 'flex-start' : 'center', gap: 12 }}>
        <View style={{ flexGrow: 1, flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <PaydayTile icon={PaydayIcons.cash} hue="green" />
          <PaydayRowText title="Low amount" text="For one day" />
        </View>
        <View style={{ width: lowWidth, maxWidth: '100%', minHeight: 48, paddingHorizontal: 11, borderRadius: 12, borderWidth: 1, borderColor: C.outline, backgroundColor: C.background, flexDirection: 'row', alignItems: 'center', gap: 2 }}>
          <Text accessible={false} style={{ ...displayText(C, 20), color: C.text }}>₱</Text>
          <TextInput accessibilityLabel="Low amount for one day, in pesos" value={draft.low} onChangeText={text => { typingSound(draft.low, text); change({ low: text }); }} editable={!busy} maxLength={10} keyboardType="decimal-pad" selectTextOnFocus
            style={{ flex: 1, minWidth: 0, minHeight: 46, padding: 0, ...displayText(C, 20), letterSpacing: 0, color: C.text, fontVariant: ['tabular-nums', 'lining-nums'] }} />
        </View>
      </View>
      <PaydayDivider />
      <PaydaySwitch title="Show it first" text={`Put Until sahod on top when I have less than ${shortPesos(low !== null && low >= 0 ? low : 0)} a day`} value={draft.showLowFirst} disabled={busy} onChange={showLowFirst => change({ showLowFirst })} />
    </PaydayCard>

    {clearing && <ConfirmPopup title="Clear payday?" message="Your schedule and low amount are removed. Your records stay as they are." confirmLabel={busy ? 'Clearing…' : 'Clear Payday'} keepLabel="Keep Payday" busy={busy} error={error}
      onConfirm={() => void clear()} onKeep={() => setClearing(false)} />}
    {discardPopup}
  </BulsaScreen>;
}
