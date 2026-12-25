import type { Href } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BackButton, useUI } from '../components/bulsa-form';
import { BulsaScreen } from '../components/bulsa-screen';
import { BulsaSymbol } from '../components/bulsa-symbol';
import { Icons } from '../components/bulsa-ui';
import { cardLook, DailyIcons, HueTile } from '../components/overview-parts';
import type { TileHue } from '../constants/bulsa';
import { paydayResource } from '../hooks/daily-store';
import { useSharedResource } from '../hooks/shared-data';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useSafeRouter } from '../hooks/use-safe-router';
import type { SymbolName } from '../lib/category-icons';
import { withInteractionSound } from '../services/feedback';

type News = { icon: SymbolName; hue: TileHue; title: string; text: string; route?: string };
const NEWS: News[] = [
  { icon: DailyIcons.look, hue: 'plum', title: 'Two looks', text: 'Stitched leather or Denim pocket, each in light and dark. Choose in Settings.', route: '/settings' },
  { icon: Icons.hide, hue: 'slate', title: 'Hide your money', text: 'Tap the pocket to hide the amounts on Overview and Wallets. Tap again to show them.' },
  { icon: DailyIcons.tap, hue: 'blue', title: 'Quick add', text: 'One tap saves an everyday expense, such as a jeep ride. Undo stays for 5 seconds.', route: '/quick-adds' },
  { icon: DailyIcons.note, hue: 'gold', title: 'Notes in the pocket', text: 'After a quick add, a small paper can tell you how often you did it this week.' },
  { icon: DailyIcons.thread, hue: 'red', title: 'Your thread', text: 'Every day with a record gets a stitch. You can also mark a day without spending.', route: '/thread' },
  { icon: DailyIcons.payday, hue: 'orange', title: 'Until sahod', text: 'See how much you can spend each day until your next payday.', route: '/payday' },
  { icon: DailyIcons.alkansya, hue: 'green', title: 'Alkansya and 52-week ipon', text: 'Drop coins into your savings goals, or save a little more every week.', route: '/savings' },
  { icon: DailyIcons.wrap, hue: 'gold', title: 'Month wrap', text: 'A receipt of your month, ready on the first day of the next one. You can share it as a picture.', route: '/month-wrap' },
  { icon: DailyIcons.patches, hue: 'plum', title: 'Patches and pocket fabrics', text: 'Earn patches as you record and save, and change the fabric of your pocket.', route: '/patches' },
];

/** Everything that is new in this version, in plain words. */
export default function WhatsNew() {
  const router = useSafeRouter(), ui = useUI();
  const { colors: C } = useBulsaTheme();
  const { data: payday } = useSharedResource(paydayResource);
  return <BulsaScreen header={<BackButton />}>
    <View>
      <Text accessibilityRole="header" style={ui.title}>What’s New</Text>
      <Text style={[styles.text, { color: C.muted }]}>Your records are the same as before.</Text>
    </View>
    <View style={[cardLook(C), styles.card]}>
      {NEWS.map(({ icon, hue, title, text, route }, index) => {
        const to = route === '/payday' && !payday ? '/payday-setup' : route;
        return <Pressable key={title} accessible accessibilityRole={to ? 'button' : 'text'} accessibilityLabel={`${title}. ${text}`} disabled={!to}
          onPress={to ? withInteractionSound(() => router.push(to as Href), 'open') : undefined} style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}>
          {index > 0 && <View style={[styles.line, { backgroundColor: C.track }]} />}
          <HueTile icon={icon} hue={hue} />
          <View style={styles.words}>
            <Text style={[styles.title, { color: C.text }]}>{title}</Text>
            <Text style={[styles.text, { color: C.muted }]}>{text}</Text>
          </View>
          {to ? <BulsaSymbol name={Icons.chevron} size={20} tintColor={C.muted} accessible={false} style={styles.chevron} /> : null}
        </Pressable>;
      })}
    </View>
  </BulsaScreen>;
}

const styles = StyleSheet.create({
  card: { paddingHorizontal: 16 },
  row: { minHeight: 64, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  line: { position: 'absolute', top: 0, left: 52, right: 0, height: 1 },
  words: { flex: 1, minWidth: 0 },
  title: { fontSize: 16, lineHeight: 24, fontWeight: '600' },
  text: { fontSize: 14, lineHeight: 20 },
  chevron: { marginRight: -7 },
});
