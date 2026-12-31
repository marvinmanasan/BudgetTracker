import type { Href } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useUI } from '../components/bulsa-form';
import { BulsaScreen } from '../components/bulsa-screen';
import { BulsaSymbol } from '../components/bulsa-symbol';
import { Icons } from '../components/bulsa-ui';
import { RowLine } from '../components/flow-parts';
import { ManageIcons } from '../components/manage-row';
import { ScreenTop } from '../components/screen-top';
import { cardLook, DailyIcons, HueTile } from '../components/overview-parts';
import type { TileHue } from '../constants/bulsa';
import { CARD_PADDING } from '../constants/shape';
import { paydayResource } from '../hooks/daily-store';
import { useSharedResource } from '../hooks/shared-data';
import { useBulsaLook } from '../hooks/use-bulsa-theme';
import { useSafeRouter } from '../hooks/use-safe-router';
import type { SymbolName } from '../lib/category-icons';
import { withInteractionSound } from '../services/feedback';

type News = { icon: SymbolName; hue: TileHue; title: string; text: string; route?: string };
// The newest version comes first, without its number. The ones before it stand under "From …".
const NEWEST: News[] = [
  { icon: Icons.calendar, hue: 'green', title: 'Expenses and income on Overview', text: 'See both by day, week, month or year. Expenses are on the left and income on the right.' },
  { icon: Icons.check, hue: 'slate', title: 'Changing Size works right away', text: 'The tab bar, Save Settings and the tiles in Budgets stay in place after you change Size.', route: '/settings' },
  { icon: { ios: 'iphone', android: 'smartphone', web: 'smartphone' }, hue: 'blue', title: 'Fits your phone', text: 'Bulsa sizes itself to your screen, so small and large phones show the same layout. Change it under Size in Settings.', route: '/settings' },
  { icon: DailyIcons.tap, hue: 'orange', title: 'Quick add on your home screen', text: 'Hold an empty place on your home screen, choose Widgets, then Bulsa. One tap saves, and Undo is right there.' },
  { icon: Icons.edit, hue: 'gold', title: 'Another price, just once', text: 'Hold a quick add to save it with a different price. Its usual price stays.' },
  { icon: Icons.plus, hue: 'green', title: 'Sums in the amount', text: 'Type an amount, tap +, and type the next one. Bulsa adds them up.' },
  { icon: ManageIcons.warnings, hue: 'red', title: 'Phone reminders for bills', text: 'Get a notification the day before a bill is due and on the day. Turn it on in Bills.', route: '/bills' },
  { icon: { ios: 'tablecells', android: 'table_view', web: 'table_view' }, hue: 'teal', title: 'Export to a spreadsheet', text: 'Save all records as a file for Excel or Google Sheets.', route: '/backup' },
  { icon: DailyIcons.look, hue: 'teal', title: 'Capiz, a third theme', text: 'Pale shell and deep sea green, in light and dark. Your theme stays as it is until you choose another in Settings.', route: '/settings' },
  { icon: Icons.wallet, hue: 'gold', title: 'Pocket or card', text: 'Keep Total Budget in a pocket, or on a card that shows how much each wallet holds. Choose in Settings.', route: '/settings' },
  { icon: Icons.category, hue: 'plum', title: 'A softer layout', text: 'Rounder cards, lighter shadows and calmer screens, the same in every theme.' },
  { icon: Icons.select, hue: 'blue', title: 'Floating tab bar', text: 'Overview, Wallets, Budgets and Activity now float above the page.' },
  { icon: ManageIcons.categories, hue: 'orange', title: 'New category in Quick add', text: 'Make a category while you add or change a quick add.', route: '/quick-adds' },
  { icon: Icons.calendar, hue: 'blue', title: 'Smoother Activity', text: 'List, Summary and Calendar switch faster. Calendar also says the income of the chosen day.', route: '/activity' },
  { icon: Icons.show, hue: 'slate', title: 'Better with large text', text: 'Amounts in a review always show their cents, and headings are no longer cut off.' },
];
const NEW_IN_3_1: News[] = [
  { icon: ManageIcons.bills, hue: 'gold', title: 'Bills', text: 'List your monthly bills and see what is still to pay before sahod. Money moves only when you record the payment.', route: '/bills' },
  { icon: ManageIcons.warnings, hue: 'red', title: 'Early warnings', text: 'Hear from Bulsa at 80% and 90% of a limit. Turn it on in Budgets.', route: '/limit-warnings' },
  { icon: Icons.low, hue: 'orange', title: 'Low wallet amount', text: 'Set a low amount in a wallet, and Bulsa tells you when it drops below it.', route: '/wallets' },
  { icon: Icons.calendar, hue: 'blue', title: 'Summary and Calendar', text: 'In Activity, see your totals and categories by day, week, month or year, or each day of a month.', route: '/activity' },
  { icon: Icons.transfer, hue: 'blue', title: 'Compare months', text: 'See this month beside an earlier one. It is also in Activity, Summary.', route: '/compare-months' },
  { icon: Icons.copy, hue: 'teal', title: 'Duplicate', text: 'Open a record and copy it. The copy is dated today, and you review it first.' },
  { icon: DailyIcons.thread, hue: 'plum', title: 'Stars in your thread', text: 'A day within budget gets a star. One missed day in seven no longer breaks your streak.', route: '/thread' },
  { icon: DailyIcons.alkansya, hue: 'green', title: 'Your own 52-week ipon', text: 'Save any amount and keep a weekly streak, or set an amount for each week. A missed week never takes your money or saved weeks.', route: '/savings' },
  { icon: Icons.filter, hue: 'green', title: 'Simpler Overview', text: 'Bills, Alkansya, Until sahod and category limits are tiles in Budgets. Totals and month wrap are in Activity, Summary.', route: '/budgets' },
  { icon: DailyIcons.tap, hue: 'slate', title: 'Shortcuts on the app icon', text: 'Hold the Bulsa icon to add an expense or income right away.' },
];
const NEW_IN_3_0: News[] = [
  { icon: DailyIcons.look, hue: 'plum', title: 'Two looks', text: 'Stitched leather or Denim pocket, each in light and dark. Choose in Settings.', route: '/settings' },
  { icon: Icons.hide, hue: 'slate', title: 'Hide your money', text: 'Tap the pocket to hide Total Budget and your wallet balances. Tap again to show them.' },
  { icon: DailyIcons.tap, hue: 'blue', title: 'Quick add', text: 'One tap saves an everyday expense, such as a jeep ride. Undo stays for 5 seconds.', route: '/quick-adds' },
  { icon: DailyIcons.note, hue: 'gold', title: 'Notes in the pocket', text: 'After a quick add, a small paper can tell you how often you did it this week.' },
  { icon: DailyIcons.thread, hue: 'red', title: 'Your thread', text: 'Every day with a record gets a stitch. On a day without spending, tap Spent nothing today.', route: '/thread' },
  { icon: DailyIcons.payday, hue: 'orange', title: 'Until sahod', text: 'See how much you can spend each day until your next payday.', route: '/payday' },
  { icon: DailyIcons.alkansya, hue: 'green', title: 'Alkansya and 52-week ipon', text: 'Drop coins into your savings goals, or save a little more every week.', route: '/savings' },
  { icon: DailyIcons.wrap, hue: 'gold', title: 'Month wrap', text: 'A receipt of your month, ready on the first day of the next one. You can share it as a picture.', route: '/month-wrap' },
  { icon: DailyIcons.patches, hue: 'plum', title: 'Patches and pocket fabrics', text: 'Earn patches as you record and save, and change the fabric of your pocket. Find them in Budgets.', route: '/patches' },
];

/** Everything that is new in this version, in plain words. */
export default function WhatsNew() {
  const ui = useUI();
  const { colors: C } = useBulsaLook();
  const { data: payday } = useSharedResource(paydayResource);
  return <BulsaScreen header={<ScreenTop title="What’s New" />}>
    <Text style={[styles.text, { color: C.muted }]}>Your records are the same as before.</Text>
    <NewsList news={NEWEST} payday={!!payday} />
    <View style={styles.part}>
      <Text accessibilityRole="header" style={ui.heading}>From 3.1</Text>
      <NewsList news={NEW_IN_3_1} payday={!!payday} />
    </View>
    <View style={styles.part}>
      <Text accessibilityRole="header" style={ui.heading}>From 3.0</Text>
      <NewsList news={NEW_IN_3_0} payday={!!payday} />
    </View>
  </BulsaScreen>;
}

// These may be open under this screen. A second Settings would hold older choices, and saving there would bring them back.
const OPEN_ALREADY = new Set(['/settings', '/wallets', '/budgets', '/activity']);

function NewsList({ news, payday }: { news: readonly News[]; payday: boolean }) {
  const router = useSafeRouter();
  const { colors: C } = useBulsaLook();
  return <View style={[cardLook(C), styles.card]}>
    {news.map(({ icon, hue, title, text, route }, index) => {
      const to = route === '/payday' && !payday ? '/payday-setup' : route;
      return <Pressable key={title} accessible accessibilityRole={to ? 'button' : 'text'} accessibilityLabel={`${title}. ${text}`} disabled={!to}
        onPress={to ? withInteractionSound(() => OPEN_ALREADY.has(to) ? router.goToTab(to as Href) : router.push(to as Href), 'open') : undefined} style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}>
        {index > 0 && <RowLine />}
        <HueTile icon={icon} hue={hue} />
        <View style={styles.words}>
          <Text style={[styles.title, { color: C.text }]}>{title}</Text>
          <Text style={[styles.text, { color: C.muted }]}>{text}</Text>
        </View>
        {to ? <BulsaSymbol name={Icons.chevron} size={20} tintColor={C.muted} accessible={false} style={styles.chevron} /> : null}
      </Pressable>;
    })}
  </View>;
}

const styles = StyleSheet.create({
  part: { gap: 10 },
  card: { paddingHorizontal: CARD_PADDING, paddingVertical: 4 },
  row: { minHeight: 64, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  words: { flex: 1, minWidth: 0 },
  title: { fontSize: 16, lineHeight: 24, fontWeight: '600' },
  text: { fontSize: 14, lineHeight: 20 },
  chevron: { marginRight: -7 },
});
