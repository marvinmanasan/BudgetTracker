import { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { lowAmountsResource, showSaved } from '../hooks/daily-store';
import { useSharedResource } from '../hooks/shared-data';
import { useBulsaLook } from '../hooks/use-bulsa-theme';
import { centavosInput } from '../lib/editing';
import { parseBalance } from '../lib/form-money';
import { lowNow } from '../lib/limit-warnings';
import { formatCentavos } from '../lib/money';
import { feedback } from '../services/feedback';
import { saveLowAmount } from '../storage/bills';
import type { LowAmount } from '../types/bill';
import { useUI } from './bulsa-form';
import { BulsaSymbol } from './bulsa-symbol';
import { Icons } from './bulsa-ui';
import { AmountInputRow, PaydayCard, PaydayDivider, PaydaySwitch } from './payday-rows';

// After the last number typed. Leaving the screen saves at once.
const SAVE_MS = 500;

/** "₱397.50 below your low amount", in the balance card. */
export function BelowLowAmount({ wallet }: { wallet: { id: string; balanceCentavos: number; configured: boolean } }) {
  const { colors: C } = useBulsaLook(), { data } = useSharedResource(lowAmountsResource), low = lowNow(data, wallet);
  return low === null ? null : <View accessible style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
    <BulsaSymbol filled name={Icons.low} size={20} tintColor={C.warning} accessible={false} />
    <Text style={{ flexShrink: 1, color: C.warning, fontSize: 14, lineHeight: 20, fontWeight: '600' }}>{formatCentavos(low - wallet.balanceCentavos)} below your low amount</Text>
  </View>;
}

/** A wallet's own low amount and its switch. Both save by themselves. */
export function LowBalance({ walletId }: { walletId: string }) {
  const ui = useUI(), { data, error: readError, reload } = useSharedResource(lowAmountsResource);
  const saved = data?.find(item => item.walletId === walletId);
  // What was changed here, until the saved copy says the same.
  const [warn, setWarn] = useState<boolean | null>(null), [typed, setTyped] = useState<string | null>(null), [error, setError] = useState('');
  const on = warn ?? saved?.warn ?? false, text = typed ?? (saved ? centavosInput(saved.amountCentavos).replace(/\.00$/, '') : '');
  const waiting = useRef<{ timer: ReturnType<typeof setTimeout>; save: () => void } | null>(null);
  async function keep(low: LowAmount) {
    setError('');
    try { showSaved(lowAmountsResource, await saveLowAmount(low)); }
    catch (cause) { feedback('error'); setWarn(null); setError(cause instanceof Error ? cause.message : 'Could not save. Please try again.'); }
  }
  function type(value: string) {
    setTyped(value);
    if (waiting.current) clearTimeout(waiting.current.timer);
    const amountCentavos = parseBalance(value);
    if (amountCentavos === null || amountCentavos < 0) { waiting.current = null; setError(value.trim() ? 'Enter an amount in pesos, such as 2,500.' : ''); return; }
    setError('');
    const save = () => { waiting.current = null; void keep({ walletId, amountCentavos, warn: on }); };
    waiting.current = { save, timer: setTimeout(save, SAVE_MS) };
  }
  useEffect(() => () => { if (waiting.current) { clearTimeout(waiting.current.timer); waiting.current.save(); } }, []);
  function flip(next: boolean) {
    setWarn(next);
    if (waiting.current) { clearTimeout(waiting.current.timer); waiting.current = null; }
    const amountCentavos = parseBalance(text);
    // Without an amount there is nothing to keep yet: it is saved with the first one.
    if (amountCentavos !== null && amountCentavos >= 0) void keep({ walletId, amountCentavos, warn: next });
  }
  return <View style={{ gap: 16, marginTop: 8 }}>
    <Text accessibilityRole="header" style={ui.heading}>Low balance</Text>
    {readError ? <Text onPress={() => void reload()} style={ui.error}>{readError} Tap to try again.</Text> : <PaydayCard>
      <PaydaySwitch title="Warn me" text="In Bulsa, when this wallet drops below the amount" value={on} onChange={flip} />
      {on && <><PaydayDivider />
        <AmountInputRow title="Low amount" label="Low amount in pesos" value={text} minWidth={112} onChange={type} autoFocus={!saved && warn === true} /></>}
    </PaydayCard>}
    {!!error && <Text accessibilityLiveRegion="polite" style={ui.error}>{error}</Text>}
  </View>;
}
