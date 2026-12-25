import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { PocketLook } from '../constants/fabrics';
import type { Patch } from '../lib/patches';
import { interactionSound } from '../services/feedback';
import type { PatchId } from '../types/daily';
import { PatchPlace } from './patch-art';
import { PatchBadge } from './patch-badge';

export type PatchState = 'place' | 'loose' | 'sewn';

/**
 * One place in the collection. A loose patch is sewn with a tap. onPress: what a tap on the others
 * does; without it a sewn patch is only a picture.
 */
export const PatchCell = memo(function PatchCell({ patch, state, moving = false, text, label, size, look, expanded, onSew, onPress }: {
  patch: Patch; state: PatchState;
  /** It was loose while this screen shows it, so it can move. */
  moving?: boolean;
  /** The date it was sewn, or how to earn it. */
  text: string;
  /** Said for an empty place instead of its text. */
  label?: string;
  size: number; look: PocketLook; expanded?: boolean; onSew: (id: PatchId) => void; onPress?: (id: PatchId) => void;
}) {
  const place = state === 'place', loose = state === 'loose', under = loose ? 'Tap to sew' : text;
  const drawing = <>
    {place ? <PatchPlace id={patch.id} size={size} color={look.muted} /> : <PatchBadge id={patch.id} sewn={state === 'sewn'} moving={moving} size={size} />}
    <View style={styles.words}>
      <Text style={[styles.name, { color: look.text }]}>{patch.name}</Text>
      {!!under && <Text style={[styles.under, { color: look.muted }]}>{under}</Text>}
    </View>
  </>;
  const spoken = loose ? `${patch.name}, new patch. Sew it on` : place ? `${patch.name}, not earned yet. ${label ?? text}` : `${patch.name} patch, sewn on ${text}`;
  const still = !loose && !onPress;
  // The same elements for a loose and a sewn patch: another one would start the drawing again, without its motion.
  return <View accessible={still} accessibilityRole={still ? 'image' : undefined} accessibilityLabel={still ? spoken : undefined}>
    <Pressable accessible={!still} accessibilityRole={still ? undefined : 'button'} accessibilityLabel={still ? undefined : spoken} accessibilityState={expanded === undefined ? undefined : { expanded }}
      disabled={still} onPress={() => { interactionSound('tap'); if (loose) onSew(patch.id); else onPress?.(patch.id); }}
      style={({ pressed }) => [styles.cell, pressed && styles.pressed]}>{drawing}</Pressable>
  </View>;
});

const styles = StyleSheet.create({
  cell: { alignItems: 'center', gap: 8 },
  pressed: { transform: [{ scale: 0.97 }] },
  words: { alignSelf: 'stretch', alignItems: 'center' },
  name: { fontSize: 14, lineHeight: 20, fontWeight: '600', textAlign: 'center' },
  under: { fontSize: 12, lineHeight: 16, textAlign: 'center' },
});
