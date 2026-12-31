import type { BulsaColors } from '@/constants/bulsa';
import { useBulsaStyles, useBulsaTheme } from '@/hooks/use-bulsa-theme';
import { memo, type ComponentRef, type PropsWithChildren, type ReactNode, type Ref } from "react";
import { Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useResponsive } from '@/hooks/use-responsive';
import { useKeyboardOpen, useTabBarSpace } from '@/hooks/use-tab-bar-space';

// One piece of paper grain, 600 x 400 dp, made of the pocket's grain. One piece is enough across a phone.
const GRAIN = {
  stitched: { image: require('../../assets/images/page-leather.png'), light: 0.1, dark: 0.42 },
  denim: { image: require('../../assets/images/page-denim.png'), light: 0.14, dark: 0.22 },
  // Shell is smooth.
  capiz: null,
} as const;
/** Room above a page: at the top of a tab, and under the row with Back. A title brings 4 dp of its own. */
export const PAGE_TOP = 12, UNDER_BACK = 2;
/** Room under a page. */
const PAGE_BOTTOM = 32;
const GRAIN_WIDTH = 600, GRAIN_HEIGHT = 400;

/**
 * The faint grain of the page. It never moves and is only drawn again after a new look or window size.
 * The two or three pieces share one decoded picture on every screen; a repeating Image would keep a
 * picture as large as the window for each screen.
 */
export const PageGrain = memo(function PageGrain() {
  const { width, height } = useWindowDimensions();
  const { dark, preferences } = useBulsaTheme();
  const grain = GRAIN[preferences.themeStyle];
  if (!grain) return null;
  const across = Math.max(1, Math.ceil(width / GRAIN_WIDTH)), down = Math.max(1, Math.ceil(height / GRAIN_HEIGHT));
  return <View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
    {Array.from({ length: across * down }, (_, at) => <Image key={at} source={grain.image} fadeDuration={0} accessible={false}
      style={{ position: 'absolute', left: (at % across) * GRAIN_WIDTH, top: Math.floor(at / across) * GRAIN_HEIGHT, width: GRAIN_WIDTH, height: GRAIN_HEIGHT, opacity: dark ? grain.dark : grain.light }} />)}
  </View>;
});

// In a tab the buttons stand above the floating tab bar, which is gone while the keyboard is open.
function PinnedFooter({ children }: PropsWithChildren) {
  const styles = useBulsaStyles(createStyles), { screenPadding } = useResponsive();
  const space = useTabBarSpace(), keyboard = useKeyboardOpen();
  return <View style={styles.footer}><View style={[styles.footerContent, { paddingHorizontal: screenPadding }, space > 0 && !keyboard && { paddingBottom: space }]}>{children}</View></View>;
}

// footer: the screen's one primary action, pinned below the scrolling content (redesign rule).
export function BulsaScreen({ children, scrollable = true, header, scrollRef, footer, steadyFrom }: PropsWithChildren<{ /** When a part above this child grows, the screen scrolls along, so this child and those under it stay under the finger. */ steadyFrom?: number; scrollable?: boolean; header?: ReactNode; scrollRef?: Ref<ComponentRef<typeof ScrollView>>; footer?: ReactNode }>) {
  const styles = useBulsaStyles(createStyles);
  // Side padding shrinks to 16 dp on narrow phones so content keeps its room; wider phones keep 20 dp.
  const { screenPadding } = useResponsive();
  const sides = { paddingHorizontal: screenPadding };
  // The last item of a tab scrolls above the floating bar. A page that does not scroll here (Activity) keeps that room itself.
  const space = useTabBarSpace(), end = !footer && space > PAGE_BOTTOM && { paddingBottom: space };
  return (
    <SafeAreaView style={styles.screen} edges={header ? ["top", "bottom", "left", "right"] : ["top", "left", "right"]}>
      <PageGrain />
      {header && <View style={[styles.header, sides]}>{header}</View>}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        {scrollable ? <ScrollView ref={scrollRef} maintainVisibleContentPosition={steadyFrom === undefined ? undefined : { minIndexForVisible: steadyFrom }} showsVerticalScrollIndicator={false} showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, sides, !!header && styles.withHeader, end]}>{children}</ScrollView> : <View style={[styles.content, sides, !!header && styles.withHeader, { flex: 1 }]}>{children}</View>}
        {!!footer && <PinnedFooter>{footer}</PinnedFooter>}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const createStyles = (LightColors: BulsaColors) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: LightColors.background },
  header: { paddingTop: 4, width: '100%', maxWidth: 600, alignSelf: 'center' },
  withHeader: { paddingTop: UNDER_BACK },
  // The line shows where the scrolling content ends.
  footer: { borderTopWidth: 1, borderColor: LightColors.ring, backgroundColor: LightColors.background },
  footerContent: { paddingTop: 12, paddingBottom: 16, gap: 12, width: '100%', maxWidth: 600, alignSelf: 'center' },
  content: { paddingTop: PAGE_TOP, paddingBottom: PAGE_BOTTOM, gap: 16, width: "100%", maxWidth: 600, alignSelf: "center" },
});
