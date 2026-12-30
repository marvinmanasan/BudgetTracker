import { memo } from 'react';
import { Pressable, Text, View } from 'react-native';
import { shortPesos } from '../lib/alkansya';
import { interactionSound } from '../services/feedback';

const THOUSAND = 100000;
/** "₱500", "₱5k". An amount that is no round coin shows in full, so the last one is exact. */
export function coinLabel(centavos: number): string {
  return centavos >= THOUSAND && centavos % THOUSAND === 0 ? `₱${centavos / THOUSAND}k` : shortPesos(centavos);
}

/** The coins to tap. left is what the goal still needs: a coin of exactly that much fills it. */
export const AlkansyaCoins = memo(function AlkansyaCoins({ coins, left, width, row = 3, onDrop }: { coins: readonly number[]; left: number; width: number; row?: number; onDrop: (centavos: number) => void }) {
  const gap = 8;
  // The coins of a row share the room, but a coin never gets smaller than a finger needs.
  const size = Math.max(48, Math.min(56, Math.floor((width - (row - 1) * gap) / row)));
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: Math.min(16, Math.max(6, Math.floor((width - row * size) / (row - 1)))), rowGap: gap }}>
    {coins.map(coin => {
      const label = coinLabel(coin), long = label.length > 5;
      return <Pressable key={coin} accessibilityRole="button" accessibilityLabel={`Drop ${shortPesos(coin)}`} accessibilityHint={coin === left ? 'Fills this alkansya' : undefined}
        onPress={() => { interactionSound('tap'); onDrop(coin); }}
        style={({ pressed }) => ({ minWidth: size, height: size, borderRadius: size / 2, borderWidth: 2, borderColor: '#A67C22', backgroundColor: '#E9C25C', alignItems: 'center', justifyContent: 'center', paddingHorizontal: long ? 10 : 0,
          boxShadow: 'inset 0px 0px 0px 3px #F3D885, inset 0px 0px 0px 4px #A67C22, 0px 2px 3px rgba(0,0,0,0.3)', transform: [{ scale: pressed ? 0.94 : 1 }] })}>
        {/* The coin keeps its size, so its number grows only as far as it fits. */}
        <Text numberOfLines={1} maxFontSizeMultiplier={size > 52 ? 1.2 : 1} style={{ fontSize: 14, fontWeight: '700', color: '#3F2C07', fontVariant: ['tabular-nums', 'lining-nums'] }}>{label}</Text>
      </Pressable>;
    })}
  </View>;
});
