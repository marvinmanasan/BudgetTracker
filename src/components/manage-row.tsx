import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { interactionSound } from '../services/feedback';
import { useUI } from './bulsa-form';

// One tappable row in the Budgets "Manage" list.
// Pass `expanded` for rows that open in place; leave it out for rows that open another screen.
// Callers render children only while expanded, so collapsed rows stay short.
export function ManageRow({ title, summary, expanded, onPress, disabled = false, children }: {
  title: string; summary?: string; expanded?: boolean; onPress: () => void; disabled?: boolean; children?: ReactNode;
}) {
  const ui = useUI();
  const { colors } = useBulsaTheme();
  const opens = expanded === undefined;
  return <View style={[ui.card, { padding: 0, gap: 0, overflow: 'hidden' }]}>
    <Pressable accessibilityRole="button" accessibilityLabel={summary ? `${title}, ${summary}` : title}
      accessibilityState={opens ? { disabled } : { expanded, disabled }} disabled={disabled} onPress={() => { interactionSound(expanded ? 'close' : 'open'); onPress(); }}
      style={({ pressed }) => [{ minHeight: 56, paddingHorizontal: 18, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
        (pressed || disabled) && { opacity: 0.65 }]}>
      <Text style={[ui.body, { flex: 1, fontWeight: '600' }]}>{title}</Text>
      {!!summary && <Text numberOfLines={1} style={[ui.caption, { flexShrink: 1, textAlign: 'right' }]}>{summary}</Text>}
      <Text accessible={false} style={[ui.heading, { color: colors.accent, minWidth: 16, textAlign: 'center' }]}>{opens ? '›' : expanded ? '▴' : '▾'}</Text>
    </Pressable>
    {!!expanded && !!children && <View style={{ paddingHorizontal: 18, paddingBottom: 18, gap: 12 }}>{children}</View>}
  </View>;
}
