import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { PocketLook } from '../constants/fabrics';
import type { Patch } from '../lib/patches';
import { interactionSound } from '../services/feedback';
import type { PatchId } from '../types/daily';
import { PatchPlace } from './patch-art';
import { PatchBadge } from './patch-badge';

export type PatchState = 'place' | 'loose' | 'sewn';
const isSame = (text: string, next: string) => text.replace(/\.$/, '') === next.replace(/\.$/, '');

/** One place in the collection. A loose patch is sewn with a tap; an empty place tells its rule. */
export const PatchCell = memo(function PatchCell({ patch, state, moving = false, text, size, look, telling = false, onSew, onAsk }: {
  patch: Patch; state: PatchState;
  /** It was loose while this screen shows it, so it can move. */
  moving?: boolean;
  /** The date it was sewn, or how far it is. */
  text: string; size: number; look: PocketLook; telling?: boolean; onSew: (id: PatchId) => void; onAsk?: (id: PatchId) => void;
}) {
  const place = state === 'place', under = state === 'loose' ? 'Tap to sew' : telling ? patch.rule : text;
  const drawing = <>
    {place ? <PatchPlace id={patch.id} size={size} color={look.muted} /> : <PatchBadge id={patch.id} sewn={state === 'sewn'} moving={moving} size={size} />}
    <View style={styles.words}>
      <Text style={[styles.name, { color: look.text }]}>{patch.name}</Text>
      {!!under && <Text style={[styles.under, { color: look.muted }]}>{under}</Text>}
    </View>
  </>;
  if (state === 'sewn' || (place && !onAsk)) {
    return <View accessible accessibilityRole="image" accessibilityLabel={place ? [patch.name, 'not earned yet', text].filter(Boolean).join(', ') : `${patch.name} patch, sewn on ${text}`} style={styles.cell}>{drawing}</View>;
  }
  return <Pressable accessibilityRole="button"
    accessibilityLabel={place ? `${patch.name}, not earned yet. ${patch.rule}${text && !isSame(text, patch.rule) ? ` ${text}.` : ''}` : `${patch.name}, new patch. Sew it on`}
    accessibilityState={place ? { expanded: telling } : undefined}
    onPress={() => { interactionSound('tap'); if (place) onAsk?.(patch.id); else onSew(patch.id); }}
    style={({ pressed }) => [styles.cell, pressed && styles.pressed]}>{drawing}</Pressable>;
});

const styles = StyleSheet.create({
  cell: { alignItems: 'center', gap: 8 },
  pressed: { transform: [{ scale: 0.97 }] },
  words: { alignSelf: 'stretch', alignItems: 'center' },
  name: { fontSize: 14, lineHeight: 20, fontWeight: '600', textAlign: 'center' },
  under: { fontSize: 12, lineHeight: 16, textAlign: 'center' },
});
